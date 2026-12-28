import { translate } from '../../localization/translate.js';
import { getElement } from "../../view/ui/renderer.js";
import { getRecognitionLanguage, speechRecognition } from "./recognition.js";
/* Microphone test dialog. */
const microphoneTest = {
    set(title, description) {
        getElement("microphoneTitle").textContent = title;
        getElement("microphoneDescription").textContent = description;
    },
    open() {
        getElement("microphoneDialog").showModal();
        if (!speechRecognition.isSupported)
            return this.set(translate('noVoiceAnswer'), translate('speechUnavailable'));
        speechRecognition.isEnabled = true;
        speechRecognition.errorMessage = "";
        speechRecognition.failureCount = 0;
        speechRecognition.hasDetectedSound = false;
        this.set(translate('openingMicrophone'), translate('allowMicrophone'));
        speechRecognition.testCallback = (eventType, message) => {
            clearTimeout(this.timerId);
            if (eventType === "fail")
                return this.set(translate('notWorking'), message);
            if (eventType === "text") {
                this.isCorrect = true;
                return this.set(translate('working'), translate('heard', undefined, { text: message }));
            }
            if (this.isCorrect)
                return;
            if (eventType === "sound") {
                this.set(translate('soundDetected'), translate('transcribing'));
                this.timerId = setTimeout(() => this.set(translate('transcriptionFailed'), translate('speechUnavailable')), 9000);
            }
            else if (!speechRecognition.hasDetectedSound) {
                this.set(translate('listening'), translate('speakExample'));
                this.timerId = setTimeout(() => this.set(translate('noSoundDetected'), translate('checkMicrophone')), 8000);
            }
        };
        this.timerId = setTimeout(() => this.set(translate('microphoneNotStarted'), translate('checkPermission')), 9000);
        this.isCorrect = false;
        speechRecognition.language = null;
        speechRecognition.setLanguage(getRecognitionLanguage("de"));
    },
    close() {
        clearTimeout(this.timerId);
        speechRecognition.testCallback = null;
        speechRecognition.stop();
    }
};
function captureAudio() {
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
}
export { microphoneTest, captureAudio };
