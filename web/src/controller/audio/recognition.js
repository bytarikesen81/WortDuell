import { voiceChat, microphoneMonitor } from "./voice.js";
import { canSubmitAnswer, session } from "../session/runtime.js";
import { normalizeText } from "../../model/validation/normalizer.js";
import { showRecognitionFeedback } from "../../view/ui/screens/game.js";
import { submitPlayerAnswer } from "../game/answer-controller.js";
import { isPassCommand } from "../../model/validation/validator.js";
import { showNotification } from "../../view/ui/components/notifications.js";
/* Reuse the recognition session across questions. Restart after language changes, browser termination, or completed German utterances. Chrome may keep a German session open without producing further results. Turkish sessions are restarted only when stalled because restarting can lose the first word. skippedResults prevents previous utterances from answering a new question. On mobile devices without outgoing audio, listen only during the local turn. */
const IS_MOBILE_DEVICE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const SPEECH_UNAVAILABLE_MESSAGE = "Bu tarayıcıda sesli cevap çalışmıyor. Oyunu Chrome ya da Edge ile aç.";
const speechRecognition = {
    RecognitionConstructor: window.SpeechRecognition || window.webkitSpeechRecognition,
    isEnabled: false,
    isSupported: false,
    recognizer: null,
    language: null,
    questionId: null,
    processedResults: { resultIndex: 0, words: [] },
    skippedResults: { resultIndex: 0, words: [] },
    errorMessage: "",
    onReady: null,
    failureCount: 0,
    hasDetectedSound: false,
    testCallback: null,
    passTimerId: 0,
    silenceTimerId: 0,
    lastResultAt: 0,
    start() {
        if (!this.isEnabled || !this.language || this.recognizer)
            return;
        const recognizer = this.recognizer = new this.RecognitionConstructor(), startedAt = Date.now();
        let hasResult = false, errorReason = "";
        recognizer.lang = this.language;
        recognizer.continuous = !IS_MOBILE_DEVICE || voiceChat.canListenContinuously();
        recognizer.interimResults = true;
        recognizer.maxAlternatives = 5;
        this.processedResults = { resultIndex: 0, words: [] };
        this.skippedResults = { resultIndex: 0, words: [] };
        recognizer.onstart = () => {
            this.ensureReady();
            if (this.testCallback)
                this.testCallback("on");
        };
        recognizer.onsoundstart = recognizer.onspeechstart = () => {
            this.hasDetectedSound = true;
            recognizer.lastSoundAt = Date.now();
            if (this.testCallback)
                this.testCallback("sound");
        };
        recognizer.onresult = event => {
            hasResult = this.hasDetectedSound = true;
            this.failureCount = 0;
            this.lastResultAt = Date.now();
            if (this.recognizer === recognizer && recognizer.lang === this.language)
                this.result(event);
            recognizer.hasResult = true;
            this.hasEmptyResult = false;
            if (this.recognizer === recognizer && recognizer.continuous && !this.testCallback && recognizer.lang === "de-DE" && event.results[event.results.length - 1].isFinal)
                this.restartSession();
        };
        recognizer.onerror = event => {
            errorReason = event.error;
            // If the device cannot share the microphone, alternate capture and recognition instead of disabling recognition.
            if (voiceChat.hasSharedMicrophone() && !recognizer.isAborted && canSubmitAnswer() && (errorReason === "audio-capture" || (errorReason === "aborted" && microphoneMonitor.hasRepeatedFailures())))
                return voiceChat.useExclusiveMicrophone();
            if (errorReason === "not-allowed")
                this.handleFailure("Mikrofon izni kapalı. Adres çubuğunun solundaki simgeden mikrofona izin ver, sayfayı yenile.");
            else if (errorReason === "audio-capture")
                this.handleFailure("Mikrofon bulunamadı. Takılı ve açık mı diye bak.");
            else if (errorReason === "service-not-allowed" || errorReason === "language-not-supported")
                this.handleFailure(SPEECH_UNAVAILABLE_MESSAGE);
            // Another tab may interrupt recognition; yield when it is not the local turn.
            else if (errorReason === "aborted" && !recognizer.isAborted && !canSubmitAnswer() && !this.testCallback) {
                this.language = null;
                this.ensureReady();
            }
        };
        recognizer.onend = () => {
            if (this.recognizer === recognizer)
                this.recognizer = null;
            // Report repeated recognition failures rather than stopping after a single interruption.
            if (!recognizer.isAborted && !hasResult && (errorReason === "network" || (errorReason !== "no-speech" && errorReason !== "aborted" && Date.now() - startedAt < 1000)) && ++this.failureCount >= 4)
                return this.handleFailure(errorReason === "network" ? "Ses tanıma servisine ulaşılamadı. İnterneti kontrol et ya da Chrome veya Edge ile aç." : SPEECH_UNAVAILABLE_MESSAGE);
            setTimeout(() => this.start(), 150 + this.failureCount * 300);
        };
        try {
            recognizer.start();
        }
        catch (event) {
            this.recognizer = null;
            this.handleFailure("Mikrofon açılamadı. Sayfayı yenileyip tekrar dene.");
        }
    },
    // Start the replacement before aborting the previous session to avoid losing speech.
    restartSession() {
        const recognizer = this.recognizer;
        if (!recognizer || !this.isEnabled || !this.language)
            return;
        recognizer.isAborted = true;
        this.recognizer = null;
        this.start();
        recognizer.abort();
    },
    abortCurrentSession() {
        if (this.recognizer) {
            this.recognizer.isAborted = true;
            this.recognizer.abort();
        }
    },
    result(event) {
        // The browser can split and later merge unfinished speech; process interim parts as one utterance.
        const resultCount = event.results.length, startIndex = Math.min(this.processedResults.resultIndex, event.resultIndex), resultParts = [];
        let nextResultIndex = startIndex, isFinal = true;
        for (let index = startIndex; index < resultCount; index++) {
            const result = event.results[index];
            if (!result.isFinal)
                isFinal = false;
            else if (nextResultIndex === index)
                nextResultIndex++;
            resultParts.push([...result].map(value => value.transcript.trim().split(/\s+/).filter(Boolean)));
        }
        const getPrimaryWords = parts => parts.flatMap(alternative => alternative[0] || []), normalizeWords = words => words.map(value => normalizeText(value, "de")), primaryWords = getPrimaryWords(resultParts);
        if (!primaryWords.length)
            return;
        // The browser may revise previous words; skip only the unchanged prefix.
        const normalizedWords = normalizeWords(primaryWords), previousWords = this.skippedResults.resultIndex === startIndex ? this.skippedResults.words : [];
        let skippedWordCount = 0;
        while (skippedWordCount < previousWords.length && previousWords[skippedWordCount] === normalizedWords[skippedWordCount])
            skippedWordCount++;
        this.processedResults = { resultIndex: nextResultIndex, words: normalizeWords(getPrimaryWords(resultParts.slice(nextResultIndex - startIndex))) };
        if (this.testCallback)
            return this.testCallback("text", primaryWords.join(" "));
        if (this.questionId === null)
            return;
        const alternatives = [primaryWords];
        resultParts.forEach((alternative, resultIndex) => alternative.slice(1).forEach(value => alternatives.push([...getPrimaryWords(resultParts.slice(0, resultIndex)), ...value, ...getPrimaryWords(resultParts.slice(resultIndex + 1))])));
        // When the primary alternative has no new words, accept alternatives only if their retained prefix matches.
        const hasNewWords = alternative => normalizedWords.length > skippedWordCount || normalizeWords(alternative).slice(0, skippedWordCount).join(" ") === previousWords.slice(0, skippedWordCount).join(" ");
        const answerTexts = alternatives.filter(hasNewWords).map(words => words.slice(skippedWordCount).join(" ")).filter(Boolean);
        if (!answerTexts.length)
            return;
        const questionId = this.questionId;
        clearTimeout(this.silenceTimerId);
        showRecognitionFeedback("“" + answerTexts[0] + "”", true);
        clearTimeout(this.passTimerId);
        submitPlayerAnswer(questionId, answerTexts, isFinal, session.allowSpokenPass, true);
        // Do not wait for sentence completion after a spoken pass command.
        if (session.allowSpokenPass && !isFinal && isPassCommand(answerTexts))
            this.passTimerId = setTimeout(() => { if (this.questionId === questionId)
                submitPlayerAnswer(questionId, answerTexts, true, true, true); }, 700);
    },
    ensureReady() { if (this.onReady)
        this.onReady(); },
    handleFailure(message) {
        this.isEnabled = false;
        this.errorMessage = message;
        this.failureCount = 0;
        this.ensureReady();
        if (this.testCallback)
            return this.testCallback("fail", message);
        showNotification(message);
        if (canSubmitAnswer())
            showRecognitionFeedback("Sesli cevap kapalı, cevabını yaz.");
    },
    getInputHint() {
        return this.isEnabled ? "Dinliyorum, söyle" + (session.allowSpokenPass ? ". Geçmek için “weiter” ya da “pas” de" : "") : this.errorMessage ? "Sesli cevap kapalı, cevabını yaz." : "Mikrofon kapalı, cevabını yaz.";
    },
    setLanguage(language) {
        this.language = language;
        if (!this.recognizer)
            this.start();
        else if (this.recognizer.lang !== language)
            this.abortCurrentSession();
    },
    listenForQuestion(language, questionId) {
        this.questionId = questionId;
        this.skippedResults = { ...this.processedResults };
        this.setLanguage(language);
        // The browser may omit single-syllable words entirely.
        clearTimeout(this.silenceTimerId);
        if (this.isEnabled)
            this.silenceTimerId = setTimeout(() => {
                if (this.isEnabled && this.questionId === questionId && canSubmitAnswer())
                    showRecognitionFeedback(this.hasDetectedSound ? "Duyamadıysam bir daha söyle ya da yaz." : "Sesin gelmiyor, mikrofonunu kontrol et ya da yaz.", this.hasDetectedSound);
            }, this.hasDetectedSound ? 4000 : 6000);
    },
    pauseRecognition() {
        this.questionId = null;
        clearTimeout(this.passTimerId);
        clearTimeout(this.silenceTimerId);
        if (IS_MOBILE_DEVICE && !voiceChat.canListenContinuously()) {
            this.language = null;
            this.abortCurrentSession();
        }
        else if (this.recognizer && this.recognizer.hasResult && this.language === "de-DE")
            this.restartSession();
    },
    stop() {
        this.questionId = null;
        this.language = null;
        clearTimeout(this.passTimerId);
        this.abortCurrentSession();
    },
    // Request microphone permission before starting the game clock. Continue with typed answers if capture stalls.
    // Recognition can start later; use the longer timeout only for the initial permission prompt.
    prepareRecognition(direction) {
        this.ensureReady();
        if (!this.isEnabled || (this.recognizer && this.language))
            return Promise.resolve();
        return new Promise(resolve => {
            let timeoutId = 0;
            const complete = () => {
                clearTimeout(timeoutId);
                if (this.onReady === complete)
                    this.onReady = null;
                resolve();
            }, setTimeoutDuration = elapsedMs => {
                clearTimeout(timeoutId);
                timeoutId = setTimeout(complete, elapsedMs);
            };
            this.onReady = complete;
            setTimeoutDuration(this.hasRequestedPermission ? 2500 : 8000);
            this.hasRequestedPermission = true;
            try {
                navigator.permissions.query({ name: "microphone" }).then(permission => { if (this.onReady === complete && permission.state !== "prompt")
                    setTimeoutDuration(2500); }, () => { });
            }
            catch (event) { }
            this.setLanguage(getRecognitionLanguage(direction === "mix" ? "de" : direction));
        });
    },
    // Retry recognition in the next match if it failed during the previous match.
    enableForMatch() {
        if (this.isSupported && !this.isEnabled) {
            this.isEnabled = true;
            this.errorMessage = "";
            this.failureCount = 0;
        }
    }
};
const getRecognitionLanguage = direction => direction === "de" ? "tr-TR" : "de-DE";
export { IS_MOBILE_DEVICE, SPEECH_UNAVAILABLE_MESSAGE, speechRecognition, getRecognitionLanguage };
