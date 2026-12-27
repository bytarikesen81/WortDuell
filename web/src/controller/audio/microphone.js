import { getElement } from "../../view/ui/renderer.js";
import { speechRecognition, SPEECH_UNAVAILABLE_MESSAGE } from "./recognition.js";
/* Microphone test dialog. */
const microphoneTest = {
    set(title, description) {
        getElement("microphoneTitle").textContent = title;
        getElement("microphoneDescription").textContent = description;
    },
    open() {
        getElement("microphoneDialog").showModal();
        if (!speechRecognition.isSupported)
            return this.set("Sesli cevap yok", SPEECH_UNAVAILABLE_MESSAGE);
        speechRecognition.isEnabled = true;
        speechRecognition.errorMessage = "";
        speechRecognition.failureCount = 0;
        speechRecognition.hasDetectedSound = false;
        this.set("Mikrofon açılıyor", "Tarayıcı izin isterse “İzin ver”e bas.");
        speechRecognition.testCallback = (eventType, message) => {
            clearTimeout(this.timerId);
            if (eventType === "fail")
                return this.set("Çalışmıyor", message);
            if (eventType === "text") {
                this.isCorrect = true;
                return this.set("Çalışıyor", "Duydum: “" + message + "”");
            }
            if (this.isCorrect)
                return;
            if (eventType === "sound") {
                this.set("Ses geliyor", "Yazıya çevriliyor…");
                this.timerId = setTimeout(() => this.set("Ses geliyor ama yazıya çevrilmiyor", SPEECH_UNAVAILABLE_MESSAGE), 9000);
            }
            else if (!speechRecognition.hasDetectedSound) {
                this.set("Dinliyorum", "Bir şey söyle, mesela: merhaba.");
                this.timerId = setTimeout(() => this.set("Ses gelmiyor", "Mikrofonun açık mı, bilgisayarının ses ayarlarında doğru mikrofon seçili mi diye bak."), 8000);
            }
        };
        this.timerId = setTimeout(() => this.set("Mikrofon açılmadı", "Tarayıcının izin sorusunu onayla. Soru çıkmadıysa oyunu Chrome ya da Edge ile aç."), 9000);
        this.isCorrect = false;
        speechRecognition.language = null;
        speechRecognition.setLanguage("tr-TR");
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
