import { getTranslationLanguage, getAnswerLanguage, getQuestionLanguage } from "../../../localization/language-modes.js";
import { CATEGORY } from '../../../model/vocab/category-ids.js';
import { translate } from '../../../localization/translate.js';
import { getElement, screenState, showScreen, getPlayerSeats, createElement, renderMatchScoreboard } from "../renderer.js";
import { renderResultsScreen } from "./results.js";
import { splitCategories } from "../../../model/vocab/categories.js";
import { applyCategoryColors, getCategoryLabel } from "../components/cards.js";
let session, speechRecognition, audioEffects, IS_MOBILE_DEVICE, voiceChat, getRecognitionLanguage, canSubmitAnswer, chatController;
function bindGameScreen(actions) {
    ({ session, speechRecognition, audioEffects, IS_MOBILE_DEVICE, voiceChat, getRecognitionLanguage, canSubmitAnswer, chatController } = actions);
}
const formatRemainingTime = remainingTimeMs => (Math.ceil(remainingTimeMs / 100) / 10).toFixed(1).replace(".", ",");
function showRecognitionFeedback(remainingTimeMs, isLive) {
    getElement("retryRecognition").disabled = !(IS_MOBILE_DEVICE && speechRecognition.isSupported && canSubmitAnswer());
    getElement("recognitionFeedback").textContent = remainingTimeMs;
    getElement("recognitionFeedback").className = "heard" + (isLive ? " live" : "");
}
function renderGameScreen() {
    if (!session.gameState)
        return;
    renderMatchScoreboard(session.gameState.wins, session.gameState.winningPlayerIndex, session.gameState.playerNames.length);
    if (session.gameState.phase === "ended") {
        if (screenState.renderedPhase !== "ended") {
            screenState.renderedPhase = "ended";
            speechRecognition.stop();
            audioEffects.playEndTone();
            renderResultsScreen();
            if (IS_MOBILE_DEVICE)
                voiceChat.synchronize();
        }
        return;
    }
    showScreen("gameScreen");
    if (session.gameState.phase === "countdown" && screenState.renderedPhase !== "countdown" && IS_MOBILE_DEVICE)
        voiceChat.synchronize();
    if (session.gameState.phase === "countdown" && !speechRecognition.language)
        speechRecognition.setLanguage(getRecognitionLanguage(session.gameState.direction));
    getElement("gameScreen").className = "game-layout" + (session.gameState.playerNames.length < 2 ? " solo" : "");
    document.body.dataset.activePlayerIndex = session.gameState.activePlayerIndex;
    getPlayerSeats().forEach((seat, playerIndex) => {
        seat.hidden = playerIndex >= session.gameState.playerNames.length;
        if (seat.hidden)
            return;
        const remainingTimeMs = Math.max(0, session.gameState.remainingTimeMs[playerIndex]), isLowTime = remainingTimeMs < 10000;
        seat.querySelector(".avatar span").textContent = session.gameState.playerNames[playerIndex][0].toLocaleUpperCase(getTranslationLanguage());
        seat.querySelector(".player-details b").textContent = session.gameState.playerNames[playerIndex];
        seat.querySelector(".player-details small").textContent = translate('correctCount', undefined, { count: session.gameState.scores[playerIndex] });
        const clock = seat.querySelector(".clock");
        clock.firstChild.textContent = formatRemainingTime(remainingTimeMs);
        clock.style.setProperty("--remaining-time-ratio", remainingTimeMs / 1000 / session.gameState.durationSeconds);
        seat.classList.toggle("active", session.gameState.activePlayerIndex === playerIndex);
        seat.classList.toggle("low-time", isLowTime);
    });
    // For mixed selections, label the current question category.
    const questionCard = getElement("questionCard"), displayCategory = session.gameState.phase !== "countdown" && session.gameState.question && splitCategories(session.gameState.category).length > 1 ? session.gameState.question.sourceCategory : session.gameState.category;
    if (questionCard.dataset.category !== displayCategory) {
        questionCard.dataset.category = displayCategory;
        questionCard.dataset.k = getCategoryLabel(displayCategory);
        applyCategoryColors(questionCard, displayCategory);
    }
    if (session.gameState.phase === "countdown") {
        const countdown = Math.max(1, Math.ceil(session.gameState.countdownMs / 1000));
        if (screenState.renderedPhase !== "countdown" || screenState.renderedCountdown !== countdown)
            audioEffects.playCountdownTone();
        screenState.renderedCountdown = countdown;
        screenState.renderedPhase = "countdown";
        screenState.renderedQuestionId = -1;
        questionCard.className = "question-card countdown";
        getElement("questionText").className = "question-text";
        getElement("questionText").textContent = countdown;
        getElement("questionInstruction").textContent = session.gameState.playerNames.length > 1 ? translate('starting', undefined, { name: session.gameState.playerNames[session.gameState.activePlayerIndex] }) : translate('ready');
        getElement("lastAnswer").textContent = "";
        showRecognitionFeedback("");
        getElement("answerForm").inert = true;
        return;
    }
    screenState.renderedPhase = "playing";
    const renderKey = session.gameState.questionId + (session.gameState.answerReveal ? .5 : 0);
    if (screenState.renderedQuestionId === renderKey)
        return;
    screenState.renderedQuestionId = renderKey;
    if (session.gameState.answerReveal)
        audioEffects.playPassTone();
    else if (session.gameState.questionId > 1 && session.gameState.lastAnswer && session.gameState.lastAnswer.isCorrect)
        audioEffects.playCorrectTone();
    if (session.gameState.answerReveal) {
        speechRecognition.pauseRecognition();
        questionCard.className = "question-card answer-reveal";
        getElement("questionInstruction").textContent = translate('answer') + (session.gameState.answerReveal.description ? "\n" + session.gameState.answerReveal.description : "");
        getElement("questionText").textContent = session.gameState.answerReveal.text;
        getElement("questionText").lang = getAnswerLanguage(session.gameState.question.direction);
        getElement("questionText").className = "question-text" + (session.gameState.answerReveal.text.length > 13 ? " long-text" : "");
        getElement("lastAnswer").textContent = "";
        showRecognitionFeedback(translate('nextWord'));
        getElement("answerInput").value = "";
        getElement("answerForm").inert = true;
        getElement("answerForm").style.opacity = .4;
        return;
    }
    const question = session.gameState.question;
    const canAnswer = canSubmitAnswer();
    const isSharedScreen = session.localPlayerIndex === "both" && session.gameState.playerNames.length > 1;
    getElement("turnLabel").textContent = isSharedScreen || !canAnswer
        ? translate('answering', undefined, { name: session.gameState.playerNames[session.gameState.activePlayerIndex] })
        : translate('yourTurn');
    const answerLanguage = getAnswerLanguage(question.direction);
    getElement("questionText").textContent = session.gameState.question.text.replace("___", "\u00a0___\u00a0");
    getElement("questionText").lang = getQuestionLanguage(question.direction, !!question.category);
    getElement("questionText").className = "question-text" + (session.gameState.question.text.length > 13 ? " long-text" : "");
    let instruction;
    if (question.category === CATEGORY.ANTONYMS)
        instruction = translate('askAntonym');
    else if (question.category === CATEGORY.SYNONYMS)
        instruction = translate('askSynonym');
    else if (question.category)
        instruction = question.translationAnswers + "\n" + translate('askGap');
    else if (answerLanguage !== "de")
        instruction = translate('askTranslation');
    else
        instruction = translate(session.gameState.requireArticle && question.isNoun ? 'askArticle' : 'askGerman');
    getElement("questionInstruction").textContent = instruction;
    questionCard.className = "question-card";
    const lastAnswer = getElement("lastAnswer");
    lastAnswer.textContent = "";
    if (session.gameState.lastAnswer && session.gameState.lastAnswer.isCorrect)
        lastAnswer.append(translate('correct'), createElement("b", session.gameState.lastAnswer.germanAnswers), session.gameState.lastAnswer.translationAnswers);
    getElement("answerInput").value = "";
    getElement("answerForm").classList.remove("invalid-answer");
    getElement("specialCharacters").hidden = answerLanguage !== "de";
    getElement("answerInput").lang = answerLanguage;
    getElement("answerForm").inert = !canAnswer;
    getElement("answerForm").style.opacity = canAnswer ? 1 : .4;
    if (canAnswer) {
        showRecognitionFeedback(speechRecognition.getInputHint(), speechRecognition.isEnabled);
        chatController.handleTurnChange();
        if (matchMedia("(pointer:fine)").matches && !chatController.isComposing())
            getElement("answerInput").focus({ preventScroll: true });
        if (IS_MOBILE_DEVICE && voiceChat.usesExclusiveMicrophone)
            voiceChat.synchronize();
        speechRecognition.listenForQuestion(getRecognitionLanguage(question.direction), session.gameState.questionId);
    }
    else {
        showRecognitionFeedback("");
        speechRecognition.pauseRecognition();
        if (IS_MOBILE_DEVICE)
            voiceChat.handleTurnChange();
    }
}
export { showRecognitionFeedback, renderGameScreen, bindGameScreen };
