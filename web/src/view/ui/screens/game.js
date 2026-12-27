import { getElement, screenState, showScreen, getPlayerSeats, createElement, renderMatchScoreboard } from "../renderer.js";
import { renderResultsScreen } from "./results.js";
import { splitCategories, getCategoryLabel } from "../../../model/vocab/categories.js";
import { applyCategoryColors } from "../components/cards.js";
let session, speechRecognition, audioEffects, IS_MOBILE_DEVICE, voiceChat, getRecognitionLanguage, canSubmitAnswer, chatController;
function bindGameScreen(actions) {
    ({ session, speechRecognition, audioEffects, IS_MOBILE_DEVICE, voiceChat, getRecognitionLanguage, canSubmitAnswer, chatController } = actions);
}
const formatRemainingTime = remainingTimeMs => (Math.ceil(remainingTimeMs / 100) / 10).toFixed(1).replace(".", ",");
function showRecognitionFeedback(remainingTimeMs, isLive) {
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
        speechRecognition.setLanguage(getRecognitionLanguage(session.gameState.direction === "mix" ? "de" : session.gameState.direction));
    getElement("gameScreen").className = "game-layout" + (session.gameState.playerNames.length < 2 ? " solo" : "");
    document.body.dataset.activePlayerIndex = session.gameState.activePlayerIndex;
    getPlayerSeats().forEach((seat, playerIndex) => {
        seat.hidden = playerIndex >= session.gameState.playerNames.length;
        if (seat.hidden)
            return;
        const remainingTimeMs = Math.max(0, session.gameState.remainingTimeMs[playerIndex]), isLowTime = remainingTimeMs < 10000;
        seat.querySelector(".avatar span").textContent = session.gameState.playerNames[playerIndex][0].toLocaleUpperCase("tr");
        seat.querySelector(".player-details b").textContent = session.gameState.playerNames[playerIndex];
        seat.querySelector(".player-details small").textContent = session.gameState.scores[playerIndex] + " doğru";
        const clock = seat.querySelector(".clock");
        clock.firstChild.textContent = formatRemainingTime(remainingTimeMs);
        clock.style.setProperty("--remaining-time-ratio", remainingTimeMs / 1000 / session.gameState.durationSeconds);
        seat.classList.toggle("active", session.gameState.activePlayerIndex === playerIndex);
        seat.classList.toggle("low-time", isLowTime);
    });
    // For mixed selections, label the current question category.
    const questionCard = getElement("questionCard"), displayCategory = session.gameState.phase !== "countdown" && session.gameState.question && splitCategories(session.gameState.category).length > 1 ? session.gameState.question.sourceCategory : session.gameState.category;
    if (questionCard.dataset.category !== getCategoryLabel(displayCategory)) {
        questionCard.dataset.category = getCategoryLabel(displayCategory);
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
        getElement("questionInstruction").textContent = session.gameState.playerNames.length > 1 ? session.gameState.playerNames[session.gameState.activePlayerIndex] + " başlıyor" : "Hazır ol";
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
        getElement("questionInstruction").textContent = "Cevap" + (session.gameState.answerReveal.description ? "\n" + session.gameState.answerReveal.description : "");
        getElement("questionText").textContent = session.gameState.answerReveal.text;
        getElement("questionText").language = session.gameState.question.direction === "de" ? "tr" : "de";
        getElement("questionText").className = "question-text" + (session.gameState.answerReveal.text.length > 13 ? " long-text" : "");
        getElement("lastAnswer").textContent = "";
        showRecognitionFeedback("Yeni kelime geliyor");
        getElement("answerInput").value = "";
        getElement("answerForm").inert = true;
        getElement("answerForm").style.opacity = .4;
        return;
    }
    const isGermanPrompt = session.gameState.question.direction === "de";
    getElement("questionText").textContent = session.gameState.question.text.replace("___", "\u00a0___\u00a0");
    getElement("questionText").language = isGermanPrompt || session.gameState.question.category ? "de" : "tr";
    getElement("questionText").className = "question-text" + (session.gameState.question.text.length > 13 ? " long-text" : "");
    getElement("questionInstruction").textContent = session.gameState.question.category ? ({ "Zıt anlam": "Zıt anlamlısı ne?", "Eş anlam": "Eş anlamlısı ne?" }[session.gameState.question.category] || session.gameState.question.turkishAnswers + "\nBoşluğa ne gelir?") : isGermanPrompt ? "Türkçesi ne?" : "Almancası ne?" + (session.gameState.requireArticle && session.gameState.question.isNoun ? " Artikeliyle söyle." : "");
    questionCard.className = "question-card";
    const lastAnswer = getElement("lastAnswer");
    lastAnswer.textContent = "";
    if (session.gameState.lastAnswer && session.gameState.lastAnswer.isCorrect)
        lastAnswer.append("Doğru", createElement("b", session.gameState.lastAnswer.germanAnswers), session.gameState.lastAnswer.turkishAnswers);
    getElement("answerInput").value = "";
    getElement("answerForm").classList.remove("invalid-answer");
    getElement("specialCharacters").hidden = isGermanPrompt;
    const canAnswer = canSubmitAnswer();
    getElement("answerForm").inert = !canAnswer;
    getElement("answerForm").style.opacity = canAnswer ? 1 : .4;
    if (canAnswer) {
        showRecognitionFeedback(speechRecognition.getInputHint(), speechRecognition.isEnabled);
        chatController.handleTurnChange();
        if (matchMedia("(pointer:fine)").matches && !chatController.isComposing())
            getElement("answerInput").focus({ preventScroll: true });
        if (IS_MOBILE_DEVICE && voiceChat.usesExclusiveMicrophone)
            voiceChat.synchronize();
        speechRecognition.listenForQuestion(getRecognitionLanguage(session.gameState.question.direction), session.gameState.questionId);
    }
    else {
        showRecognitionFeedback(session.gameState.playerNames[session.gameState.activePlayerIndex] + " cevaplıyor");
        speechRecognition.pauseRecognition();
        if (IS_MOBILE_DEVICE)
            voiceChat.handleTurnChange();
    }
}
export { showRecognitionFeedback, renderGameScreen, bindGameScreen };
