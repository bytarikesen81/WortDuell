import { connection } from "../network/peer.js";
import { encodeBase64, decodeBase64 } from "../network/relay.js";
import { getElement } from "../../view/ui/renderer.js";
import { voiceChat } from "./voice.js";
/* Fallback voice transport: encode 20 ms Opus frames and send five frames per packet. Suppress packets during silence. */
const audioRelay = {
    audioContext: null,
    workletReady: null,
    generation: 0,
    stopEncoder: null,
    decoder: null,
    outputDestination: null,
    nextPlaybackAt: 0,
    timestamp: 0,
    isSupported: () => typeof AudioEncoder === "function" && typeof AudioDecoder === "function" && typeof AudioWorkletNode === "function",
    getAudioContext() {
        if (!this.audioContext)
            this.audioContext = new AudioContext({ sampleRate: 48000, latencyHint: "interactive" });
        if (this.audioContext.state !== "running")
            this.audioContext.resume().catch(() => { });
        return this.audioContext;
    },
    async sendAudio(stream, channel) {
        this.stopSending();
        if (!this.isSupported())
            return;
        const generation = ++this.generation, audioContext = this.getAudioContext();
        if (!this.workletReady) {
            const workletUrl = new URL("./packet.worklet.js", import.meta.url);
            this.workletReady = audioContext.audioWorklet.addModule(workletUrl);
            this.workletReady.catch(() => { this.workletReady = null; });
        }
        await this.workletReady;
        if (generation !== this.generation || connection.channel !== channel)
            return;
        let packetFrames = [], previousPacket = null, silentFrameCount = 99, noiseFloor = .004, timestamp = 0;
        const encoder = new AudioEncoder({
            error: event => console.error(event),
            output: encodedChunk => {
                const dataBytes = new Uint8Array(encodedChunk.byteLength);
                encodedChunk.copyTo(dataBytes);
                packetFrames.push(encodeBase64(dataBytes));
                if (packetFrames.length < 5)
                    return;
                const packetFramesToSend = packetFrames;
                packetFrames = [];
                // Prepend the previous packet when speech starts to preserve the initial syllable.
                if (silentFrameCount < 45) {
                    if (previousPacket) {
                        channel.send({ type: "audio", frames: previousPacket });
                        previousPacket = null;
                    }
                    channel.send({ type: "audio", frames: packetFramesToSend });
                }
                else
                    previousPacket = packetFramesToSend;
            }
        });
        encoder.configure({ codec: "opus", sampleRate: 48000, numberOfChannels: 1, bitrate: 20000 });
        const microphoneSource = audioContext.createMediaStreamSource(stream), packetProcessor = new AudioWorkletNode(audioContext, "paket", { channelCount: 1, channelCountMode: "explicit" }), silentGain = audioContext.createGain();
        silentGain.gain.value = 0;
        microphoneSource.connect(packetProcessor).connect(silentGain).connect(audioContext.destination);
        packetProcessor.port.onmessage = event => {
            if (generation !== this.generation || encoder.state !== "configured")
                return;
            const samples = event.data;
            let rootMeanSquare = 0;
            for (const decodedPacket of samples)
                rootMeanSquare += decodedPacket * decodedPacket;
            rootMeanSquare = Math.sqrt(rootMeanSquare / samples.length);
            noiseFloor = rootMeanSquare < noiseFloor ? Math.max(.0008, noiseFloor * .9 + rootMeanSquare * .1) : Math.min(.01, noiseFloor * 1.002); // Adaptive ambient noise floor.
            if (rootMeanSquare > Math.max(.003, noiseFloor * 2.2))
                silentFrameCount = 0;
            else
                silentFrameCount++;
            const audioData = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: samples.length, numberOfChannels: 1, timestamp: timestamp, data: samples });
            timestamp += 20000;
            encoder.encode(audioData);
            audioData.close();
        };
        this.stopEncoder = () => {
            packetProcessor.port.onmessage = null;
            microphoneSource.disconnect();
            packetProcessor.disconnect();
            silentGain.disconnect();
            if (encoder.state !== "closed")
                encoder.close();
        };
    },
    // Initialize playback when enabling the speaker to preserve the first word.
    initializePlayback() {
        const audioContext = this.getAudioContext(), audioElement = getElement("opponentAudio");
        if (!this.outputDestination) {
            this.outputDestination = audioContext.createMediaStreamDestination();
            audioElement.srcObject = this.outputDestination.stream;
            audioElement.muted = !voiceChat.canHearOpponent;
        }
        if (audioElement.paused)
            audioElement.play().catch(() => { });
        return audioContext;
    },
    stopSending() {
        this.generation++;
        if (this.stopEncoder) {
            this.stopEncoder();
            this.stopEncoder = null;
        }
    },
    receiveAudioPacket(packet) {
        if (!Array.isArray(packet.frames) || !this.isSupported())
            return;
        const audioContext = this.initializePlayback();
        if (!this.decoder || this.decoder.state === "closed") {
            this.decoder = new AudioDecoder({
                error: event => console.error(event),
                output: audioData => {
                    const outputDestination = this.outputDestination, numberOfFrames = audioData.numberOfFrames, audioBuffer = audioContext.createBuffer(1, numberOfFrames, audioData.sampleRate);
                    audioData.copyTo(audioBuffer.getChannelData(0), { planeIndex: 0, format: "f32-planar" });
                    audioData.close();
                    if (!outputDestination)
                        return;
                    const currentTime = audioContext.currentTime;
                    if (this.nextPlaybackAt < currentTime + .01)
                        this.nextPlaybackAt = currentTime + .14; // Allow a small buffer for irregular packet arrival.
                    if (this.nextPlaybackAt > currentTime + .8)
                        return; // Drop excess buffered audio to limit latency.
                    const sourceNode = audioContext.createBufferSource();
                    sourceNode.buffer = audioBuffer;
                    sourceNode.connect(outputDestination);
                    sourceNode.start(this.nextPlaybackAt);
                    this.nextPlaybackAt += audioBuffer.duration;
                }
            });
            this.decoder.configure({ codec: "opus", sampleRate: 48000, numberOfChannels: 1 });
        }
        for (const encodedFrame of packet.frames.slice(0, 10))
            if (typeof encodedFrame === "string" && encodedFrame.length < 2000)
                try {
                    this.decoder.decode(new EncodedAudioChunk({ type: "key", timestamp: this.timestamp += 20000, data: decodeBase64(encodedFrame) }));
                }
                catch (event) { }
    },
    closeAudioRelay() {
        this.stopSending();
        if (this.decoder && this.decoder.state !== "closed")
            this.decoder.close();
        this.decoder = this.outputDestination = null;
        this.nextPlaybackAt = 0;
        if (this.audioContext)
            this.audioContext.suspend().catch(() => { });
    }
};
export { audioRelay };
