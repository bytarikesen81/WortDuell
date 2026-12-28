import { translate } from '../../localization/translate.js';
import { renderIconButton } from "../../view/ui/components/buttons.js";
import { getElement } from "../../view/ui/renderer.js";
import { connection } from "../network/peer.js";
import { IS_MOBILE_DEVICE, speechRecognition } from "./recognition.js";
import { session, canSubmitAnswer } from "../session/runtime.js";
import { showNotification } from "../../view/ui/components/notifications.js";
import { audioRelay } from "./relay.js";
import { captureAudio } from "./microphone.js";
/* Opponent playback and outgoing voice are independent of answer recognition. */
const voiceChat = {
    canHearOpponent: true,
    shouldTransmitAudio: true,
    updateControls() {
        renderIconButton("hearButton", this.canHearOpponent ? "speaker" : "mutedSpeaker", this.canHearOpponent ? translate('muteOpponent') : translate('hearOpponent'), !this.canHearOpponent, true);
        renderIconButton("talkButton", this.shouldTransmitAudio ? "microphone" : "mutedMicrophone", this.shouldTransmitAudio ? translate('muteSelf') : translate('unmuteSelf'), !this.shouldTransmitAudio, true);
        getElement("opponentAudio").muted = !this.canHearOpponent;
        if (connection.microphoneStream)
            connection.microphoneStream.getAudioTracks().forEach(track => track.enabled = this.shouldTransmitAudio);
    },
    /* The microphone normally serves recognition and outgoing voice together. If a mobile device cannot share it, reserve recognition for the local turn and transmit voice during the opponent turn. Recheck after reopening the page. */
    usesExclusiveMicrophone: false,
    isSynchronizing: false,
    shouldResynchronize: false,
    hasSharedMicrophone() {
        return IS_MOBILE_DEVICE && !this.usesExclusiveMicrophone && (!!connection.microphoneStream || this.isSynchronizing);
    },
    canListenContinuously() { return IS_MOBILE_DEVICE && !this.usesExclusiveMicrophone && this.shouldTransmitAudio && !!connection.channel; }, // Keep recognition running throughout the match when microphone sharing is available.
    shouldReserveMicrophone() {
        return IS_MOBILE_DEVICE && speechRecognition.isEnabled && this.usesExclusiveMicrophone && (this.isStartingMatch || (!!session.gameState && (session.gameState.phase === "countdown" || canSubmitAnswer())));
    },
    useExclusiveMicrophone() {
        if (this.usesExclusiveMicrophone)
            return;
        this.usesExclusiveMicrophone = true;
        try {
            sessionStorage.setItem("wd-tek", "1");
        }
        catch (error) { }
        this.synchronize();
        speechRecognition.abortCurrentSession();
        showNotification(translate('exclusiveMicrophone'));
    },
    // Reopen a muted mobile voice channel after the turn passes to the opponent.
    handleTurnChange() {
        if (this.usesExclusiveMicrophone)
            return void setTimeout(() => { if (!canSubmitAnswer())
                this.synchronize(); }, 250);
        setTimeout(() => {
            const track = connection.microphoneStream && connection.microphoneStream.getAudioTracks()[0];
            if (track && !canSubmitAnswer() && (track.muted || track.readyState === "ended")) {
                this.releaseMicrophone();
                this.synchronize();
            }
        }, 700);
    },
    releaseMicrophone() {
        microphoneMonitor.stopMonitoring();
        audioRelay.stopSending();
        if (connection.microphoneStream) {
            connection.microphoneStream.getTracks().forEach(track => track.stop());
            connection.microphoneStream = null;
        }
        if (connection.microphoneCall) {
            connection.microphoneCall.close();
            connection.mediaCalls = connection.mediaCalls.filter(call => call !== connection.microphoneCall);
            connection.microphoneCall = null;
        }
    },
    async synchronize() {
        this.updateControls();
        const channel = connection.channel;
        if (this.shouldReserveMicrophone() || (IS_MOBILE_DEVICE && !this.shouldTransmitAudio))
            return this.releaseMicrophone();
        if (this.isSynchronizing) {
            this.shouldResynchronize = true;
            return;
        }
        if (!channel || !this.shouldTransmitAudio || connection.microphoneStream)
            return;
        if (channel.isRelayed && !audioRelay.isSupported())
            return;
        this.isSynchronizing = true;
        let stream;
        try {
            stream = await captureAudio();
            if (connection.channel !== channel || this.shouldReserveMicrophone() || !this.shouldTransmitAudio)
                stream.getTracks().forEach(track => track.stop());
            else if (channel.isRelayed) {
                connection.microphoneStream = stream;
                await audioRelay.sendAudio(stream, channel);
            }
            else {
                const call = connection.peer.call(channel.peer, stream, { metadata: { k: "mic" } });
                if (call) {
                    connection.microphoneStream = stream;
                    connection.mediaCalls.push(connection.microphoneCall = call);
                }
                else
                    throw new Error("Unable to start the microphone call");
            }
        }
        catch (error) {
            if (stream && connection.microphoneStream === stream)
                this.releaseMicrophone();
            else if (stream)
                stream.getTracks().forEach(track => track.stop());
            if (connection.channel === channel && this.shouldTransmitAudio && !this.shouldReserveMicrophone()) {
                this.shouldTransmitAudio = false;
                showNotification(translate(error.name === 'NotAllowedError' ? 'permissionDenied' : 'voiceUnavailable'));
            }
        }
        finally {
            this.isSynchronizing = false;
        }
        if (IS_MOBILE_DEVICE && connection.microphoneStream && !this.usesExclusiveMicrophone)
            microphoneMonitor.startMonitoring(connection.microphoneStream);
        this.updateControls();
        if (this.shouldResynchronize) {
            this.shouldResynchronize = false;
            this.synchronize();
        }
    }
};
/* If the microphone detects speech but recognition receives no words during the local turn, the mobile device may have suppressed recognition. */
const microphoneMonitor = {
    timerId: 0,
    monitorSource: null,
    failureCount: 0,
    hasRecognizedSpeech: false,
    hasRepeatedFailures() { return ++this.failureCount >= (this.hasRecognizedSpeech ? 4 : 2); },
    startMonitoring(stream) {
        this.stopMonitoring();
        try {
            const audioContext = audioRelay.getAudioContext(), call = this.monitorSource = audioContext.createMediaStreamSource(stream), analyser = audioContext.createAnalyser(), samples = new Float32Array(analyser.fftSize = 2048);
            call.connect(analyser);
            let soundCount = 0, lastSoundAt = 0, startedAt = Date.now();
            this.timerId = setInterval(() => {
                const currentTime = Date.now();
                if (!canSubmitAnswer() || !speechRecognition.isEnabled || !voiceChat.hasSharedMicrophone()) {
                    soundCount = 0;
                    startedAt = currentTime;
                    return;
                }
                if (speechRecognition.lastResultAt > startedAt) {
                    soundCount = 0;
                    startedAt = currentTime;
                    this.failureCount = 0;
                    this.hasRecognizedSpeech = true;
                    return;
                }
                analyser.getFloatTimeDomainData(samples);
                let energy = 0;
                for (const sample of samples)
                    energy += sample * sample;
                if (Math.sqrt(energy / samples.length) > .015) {
                    soundCount++;
                    lastSoundAt = currentTime;
                }
                if ((soundCount >= 3 && currentTime - lastSoundAt > 1500) || soundCount >= 25) {
                    soundCount = 0;
                    startedAt = currentTime;
                    if (this.hasRepeatedFailures())
                        voiceChat.useExclusiveMicrophone();
                }
            }, 100);
        }
        catch (error) { }
    },
    stopMonitoring() {
        clearInterval(this.timerId);
        if (this.monitorSource) {
            this.monitorSource.disconnect();
            this.monitorSource = null;
        }
    }
};
export { voiceChat, microphoneMonitor };
