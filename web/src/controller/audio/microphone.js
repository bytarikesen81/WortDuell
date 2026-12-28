import { translate } from '../../localization/translate.js';
import { getElement } from "../../view/ui/renderer.js";
import { getRecognitionLanguage, speechRecognition } from "./recognition.js";
import { audioEffects } from "./effects.js";
/* Microphone test dialog. */
const microphoneTest = {
    generation: 0,
    stream: null,
    source: null,
    set(title, description) {
        getElement("microphoneTitle").textContent = title;
        getElement("microphoneDescription").textContent = description;
    },
    async open() {
        getElement("microphoneDialog").showModal();
        const generation = ++this.generation;
        getElement("testRecognition").hidden = true;
        this.set(translate('openingMicrophone'), translate('allowMicrophone'));
        // Resume Web Audio directly in the tap handler, before the permission prompt.
        audioEffects.resumeContext();
        try {
            const stream = await captureAudio();
            if (generation !== this.generation || !getElement("microphoneDialog").open) {
                stream.getTracks().forEach(track => track.stop());
                return;
            }
            this.stream = stream;
            this.measureLevel(audioEffects.audioContext);
        } catch (error) {
            if (generation !== this.generation) return;
            this.stopMeasurement();
            const reason = {
                NotAllowedError: 'microphoneBlocked', NotFoundError: 'microphoneMissing',
                NotReadableError: 'microphoneBusy', AbortError: 'microphoneBusy'
            }[error.name] || 'microphoneError';
            this.set(translate('microphoneNotStarted'), translate(reason));
        }
    },
    measureLevel(context) {
        const track = this.stream.getAudioTracks()[0];
        const analyser = context.createAnalyser();
        analyser.fftSize = 2048;
        const samples = new Float32Array(analyser.fftSize);
        this.source = context.createMediaStreamSource(this.stream);
        this.source.connect(analyser);
        const meter = getElement("microphoneLevel");
        meter.value = 0;
        meter.hidden = false;
        getElement("testRecognition").hidden = !speechRecognition.isSupported;
        this.set(translate('listening'), translate('speakExample'));
        let hasSignal = false;
        const startedAt = context.currentTime;
        this.levelTimerId = setInterval(() => {
            if (track.readyState === 'ended') {
                this.stopMeasurement();
                return this.set(translate('microphoneNotStarted'), translate('microphoneBusy'));
            }
            if (context.state !== 'running' || track.muted) {
                meter.value = 0;
                return;
            }
            analyser.getFloatTimeDomainData(samples);
            let energy = 0;
            for (const sample of samples) energy += sample * sample;
            const rms = Math.sqrt(energy / samples.length);
            meter.value = Math.min(1, rms * 10);
            if (!hasSignal && rms >= 0.005) {
                hasSignal = true;
                clearTimeout(this.timerId);
                this.set(translate('soundDetected'), translate(speechRecognition.isSupported ? 'microphoneSignal' : 'noVoiceAnswer'));
            }
        }, 50);
        this.timerId = setTimeout(() => {
            if (context.state !== 'running' || context.currentTime === startedAt || track.muted)
                this.set(translate('microphoneNotStarted'), translate('microphoneBusy'));
            else
                this.set(translate('noSoundDetected'), translate('microphoneSilent'));
        }, 8000);
    },
    stopMeasurement() {
        clearTimeout(this.timerId);
        clearInterval(this.levelTimerId);
        this.source?.disconnect();
        this.source = null;
        this.stream?.getTracks().forEach(track => track.stop());
        this.stream = null;
        getElement("microphoneLevel").hidden = true;
    },
    testRecognition() {
        // Android may only allow one microphone consumer at a time.
        this.stopMeasurement();
        getElement("testRecognition").hidden = true;
        speechRecognition.enableForMatch();
        speechRecognition.hasDetectedSound = false;
        speechRecognition.failureCount = 0;
        this.set(translate('listening'), translate('speakExample'));
        const finish = (title, description) => {
            clearTimeout(this.timerId);
            speechRecognition.testCallback = null;
            speechRecognition.stop();
            getElement("testRecognition").hidden = false;
            this.set(translate(title), description);
        };
        this.timerId = setTimeout(() => finish('noVoiceAnswer', translate('recognitionTimeout')), 10000);
        speechRecognition.testCallback = (eventType, message) => {
            if (eventType === "fail")
                return finish('noVoiceAnswer', message);
            if (eventType === "text")
                return finish('working', translate('heard', undefined, { text: message }));
            if (eventType === "sound")
                this.set(translate('soundDetected'), translate('transcribing'));
        };
        speechRecognition.setLanguage(getRecognitionLanguage("de"));
    },
    close() {
        this.generation++;
        this.stopMeasurement();
        speechRecognition.testCallback = null;
        speechRecognition.stop();
    }
};
function captureAudio() {
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
}
export { microphoneTest, captureAudio };
