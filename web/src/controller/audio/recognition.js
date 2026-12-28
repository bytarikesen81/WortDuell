import { DIRECTION, LANGUAGE_MODES, activeLanguageMode, getAnswerLanguage } from "../../localization/language-modes.js";
import { translate } from '../../localization/translate.js';
import { voiceChat, microphoneMonitor } from "./voice.js";
import { canSubmitAnswer, session } from "../session/runtime.js";
import { normalizeText } from "../../model/validation/normalizer.js";
import { showRecognitionFeedback } from "../../view/ui/screens/game.js";
import { submitPlayerAnswer } from "../game/answer-controller.js";
import { isPassCommand } from "../../model/validation/validator.js";
import { showNotification } from "../../view/ui/components/notifications.js";
/* Reuse the recognition session across questions. Restart after language changes, browser termination, or completed German utterances. Chrome may keep a German session open without producing further results. Non-German sessions are restarted only when stalled because restarting can lose the first word. skippedResults prevents previous utterances from answering a new question. On mobile devices without outgoing audio, listen only during the local turn. */
const IS_MOBILE_DEVICE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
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
        let recognizer;
        try {
            recognizer = this.recognizer = new this.RecognitionConstructor();
        } catch {
            return this.handleFailure(translate('speechUnavailable'));
        }
        const startedAt = Date.now();
        const isCurrent = () => this.isEnabled && this.recognizer === recognizer && !recognizer.isAborted;
        let hasResult = false, errorReason = "";
        recognizer.lang = this.language;
        recognizer.continuous = !IS_MOBILE_DEVICE || voiceChat.canListenContinuously();
        recognizer.interimResults = true;
        recognizer.maxAlternatives = 5;
        this.processedResults = { resultIndex: 0, words: [] };
        this.skippedResults = { resultIndex: 0, words: [] };
        recognizer.onstart = () => {
            if (!isCurrent()) return;
            recognizer.hasStarted = true;
            this.ensureReady();
            if (this.testCallback)
                this.testCallback("on");
            else if (IS_MOBILE_DEVICE && this.questionId !== null && canSubmitAnswer())
                showRecognitionFeedback(this.getInputHint(), true);
        };
        recognizer.onsoundstart = recognizer.onspeechstart = () => {
            if (!isCurrent()) return;
            this.hasDetectedSound = true;
            recognizer.lastSoundAt = Date.now();
            if (this.testCallback)
                this.testCallback("sound");
        };
        recognizer.onresult = event => {
            if (!isCurrent() || !event.results.length) return;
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
            if (!isCurrent()) return;
            errorReason = event.error;
            // Mobile capture can conflict during warm-up, before either player can answer.
            const needsRecognition = voiceChat.isStartingMatch || session.gameState?.phase === "countdown" || canSubmitAnswer();
            if (voiceChat.hasSharedMicrophone() && needsRecognition && (errorReason === "audio-capture" || (errorReason === "aborted" && microphoneMonitor.hasRepeatedFailures())))
                return voiceChat.useExclusiveMicrophone();
            if (errorReason === "not-allowed")
                this.handleFailure(translate('permissionDenied'));
            else if (errorReason === "audio-capture")
                this.handleFailure(translate('microphoneMissing'));
            else if (errorReason === "service-not-allowed" || errorReason === "language-not-supported")
                this.handleFailure(translate('speechUnavailable'));
            // Another tab may interrupt recognition; yield when it is not the local turn.
            else if (errorReason === "aborted" && !needsRecognition && !this.testCallback) {
                this.language = null;
                this.ensureReady();
            }
        };
        recognizer.onend = () => {
            if (this.recognizer !== recognizer) return;
            this.recognizer = null;
            if (!this.isEnabled || !this.language) return;
            // Report repeated recognition failures rather than stopping after a single interruption.
            if (!recognizer.isAborted && !hasResult && (errorReason === "network" || (errorReason !== "no-speech" && errorReason !== "aborted" && Date.now() - startedAt < 1000)) && ++this.failureCount >= 4)
                return this.handleFailure(errorReason === "network" ? translate('speechServiceError') : translate('speechUnavailable'));
            setTimeout(() => this.start(), 150 + this.failureCount * 300);
        };
        try {
            recognizer.start();
        }
        catch (event) {
            this.recognizer = null;
            this.handleFailure(translate(event.name === 'NotAllowedError' ? 'permissionDenied' : 'microphoneError'));
        }
    },
    // Mobile recognizers may reject a second session until the first has ended.
    restartSession() {
        const recognizer = this.recognizer;
        if (!recognizer || !this.isEnabled || !this.language)
            return;
        if (IS_MOBILE_DEVICE)
            return this.abortCurrentSession();
        recognizer.isAborted = true;
        this.recognizer = null;
        this.start();
        recognizer.abort();
    },
    abortCurrentSession() {
        const recognizer = this.recognizer;
        if (!recognizer || recognizer.isAborted) return;
        recognizer.isAborted = true;
        // Some mobile implementations omit the end event after an interruption.
        if (IS_MOBILE_DEVICE)
            setTimeout(() => {
                if (this.recognizer !== recognizer) return;
                this.recognizer = null;
                this.start();
            }, 1000);
        try {
            recognizer.abort();
        } catch {
            recognizer.onend();
        }
    },
    retryForQuestion() {
        if (!IS_MOBILE_DEVICE || !this.isSupported || !canSubmitAnswer()) return;
        const isListening = this.isEnabled && this.recognizer?.hasStarted;
        this.enableForMatch();
        this.failureCount = 0;
        this.hasDetectedSound = false;
        if (voiceChat.hasSharedMicrophone())
            voiceChat.useExclusiveMicrophone();
        else if (IS_MOBILE_DEVICE && voiceChat.usesExclusiveMicrophone)
            voiceChat.synchronize();
        // Wait for live capture to end. Failed starts need a fresh request within the tap.
        this.abortCurrentSession();
        if (!isListening) this.recognizer = null;
        showRecognitionFeedback(this.getInputHint(), true);
        this.listenForQuestion(getRecognitionLanguage(session.gameState.question.direction), session.gameState.questionId);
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
        const language = this.language.split("-")[0];
        const getPrimaryWords = parts => parts.flatMap(alternative => alternative[0] || []);
        const normalizeWords = words => words.map(value => normalizeText(value, language));
        const primaryWords = getPrimaryWords(resultParts);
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
        if (session.allowSpokenPass && !isFinal && isPassCommand(answerTexts, language))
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
            showRecognitionFeedback(this.getInputHint());
    },
    getInputHint() {
        if (!this.isEnabled && IS_MOBILE_DEVICE && this.isSupported)
            return translate('retrySpeechHint');
        if (!this.isEnabled)
            return translate(this.errorMessage ? 'speechDisabled' : 'microphoneOff');
        if (!session.allowSpokenPass)
            return translate('listeningPrompt');
        const isGermanAnswer = session.gameState?.question && getAnswerLanguage(session.gameState.question.direction) === "de";
        return translate(isGermanAnswer ? 'listeningWithGermanPass' : 'listeningWithPass');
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
                if (!this.isEnabled || this.questionId !== questionId || !canSubmitAnswer()) return;
                if (IS_MOBILE_DEVICE && !this.recognizer?.hasStarted)
                    return showRecognitionFeedback(translate('retrySpeechHint'));
                showRecognitionFeedback(this.hasDetectedSound ? translate('trySpeakingAgain') : translate('noSound'), this.hasDetectedSound);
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
        clearTimeout(this.silenceTimerId);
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
            this.setLanguage(getRecognitionLanguage(direction));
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
function getRecognitionLanguage(direction) {
    // Prewarm the translation locale until the first mixed question is drawn.
    const language = getAnswerLanguage(direction === DIRECTION.MIXED ? DIRECTION.FROM_GERMAN : direction);
    return language === "de" ? "de-DE" : LANGUAGE_MODES[activeLanguageMode].recognitionLocale;
}
export { IS_MOBILE_DEVICE, speechRecognition, getRecognitionLanguage };
