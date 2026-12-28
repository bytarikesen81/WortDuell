import { DIRECTION, getAnswerLanguage, getQuestionLanguage } from "../../localization/language-modes.js";
import { createInitialGameState } from "./state.js";
import { advanceClock } from "./timer.js";
import { getCategoryPool, getGermanDisplayText } from "../vocab/categories.js";
import { isGap } from "../vocab/questions.js";
import { validateAnswer, isPassCommand } from "../validation/validator.js";
import { scoreAnswer } from "./scoring.js";
const shuffleDeck = items => {
    for (let index = items.length - 1; index > 0; index--) {
        const randomIndex = Math.random() * (index + 1) | 0;
        [items[index], items[randomIndex]] = [items[randomIndex], items[index]];
    }
    return items;
};
function createEngine(playerNames, mode, gameConfig) {
    const gameState = createInitialGameState(playerNames, mode, gameConfig);
    let deck = [], currentRecord;
    function advance(elapsedMs) {
        const action = advanceClock(gameState, elapsedMs);
        if (action === 'next')
            advanceQuestion();
        if (action === 'finish')
            finishGame(!!gameState.answerReveal);
    }
    function advanceQuestion() {
        if (!deck.length)
            deck = shuffleDeck([...getCategoryPool(gameConfig.category)]);
        currentRecord = deck.pop();
        if (currentRecord.question) {
            gameState.question = {
                direction: DIRECTION.TO_GERMAN, text: currentRecord.question,
                category: currentRecord.category, sourceCategory: currentRecord.category,
                translationAnswers: isGap(currentRecord.category) ? currentRecord.translationAnswers[0] : ""
            };
            gameState.questionId++;
            return;
        }
        const direction = gameConfig.direction === DIRECTION.MIXED ? (Math.random() < .5 ? DIRECTION.FROM_GERMAN : DIRECTION.TO_GERMAN) : gameConfig.direction;
        gameState.question = {
            direction, sourceCategory: currentRecord.category,
            text: getQuestionLanguage(direction) === "de" ? currentRecord.germanAnswers[0] : currentRecord.translationAnswers[0],
            isNoun: /^(der|die|das) /.test(currentRecord.germanAnswers[0])
        };
        gameState.questionId++;
    }
    function recordAnswer(isCorrect) {
        gameState.lastAnswer = {
            germanAnswers: getGermanDisplayText(currentRecord),
            translationAnswers: currentRecord.translationAnswers.join(", ") + (currentRecord.note ? ` (${currentRecord.note})` : ""),
            isCorrect, playerIndex: gameState.activePlayerIndex
        };
    }
    // Answer displayed during a pass reveal or in the final answer summary.
    function getCorrectAnswer() {
        if (getAnswerLanguage(gameState.question.direction) !== "de")
            return currentRecord.translationAnswers.slice(0, 2).join(", ");
        return (currentRecord.question ? currentRecord.germanAnswers.slice(0, 3) : currentRecord.germanAnswers).join(" / ");
    }
    // Allow a pass command for typed input, or for speech only when enabled.
    // Indicate whether the answer originated from speech recognition.
    function submitAnswer(playerIndex, questionId, answerTexts, isFinal, allowPass, isSpeechInput) {
        if (!gameState || gameState.answerReveal || gameState.phase !== "playing" || playerIndex !== gameState.activePlayerIndex || questionId !== gameState.questionId)
            return;
        if (answerTexts.some(text => validateAnswer(text, currentRecord, gameState.question.direction, gameConfig.requireArticle, isSpeechInput))) {
            recordAnswer(true);
            scoreAnswer(gameState);
            advanceQuestion();
        }
        else if (allowPass !== false && isFinal && isPassCommand(answerTexts, getAnswerLanguage(gameState.question.direction)))
            passQuestion(playerIndex, questionId);
    }
    // Reveal the answer for three seconds while the active clock continues; do not charge an additional penalty.
    function passQuestion(playerIndex, questionId) {
        if (!gameState || gameState.answerReveal || gameState.phase !== "playing" || playerIndex !== gameState.activePlayerIndex || questionId !== gameState.questionId)
            return;
        recordAnswer(false);
        gameState.answerReveal = { remainingMs: 3000, text: getCorrectAnswer(), description: currentRecord.question ? currentRecord.note || currentRecord.translationAnswers[0] : "" };
    }
    function finishGame(hasLoggedAnswer) {
        gameState.remainingTimeMs[gameState.activePlayerIndex] = 0;
        gameState.finalAnswer = getCorrectAnswer();
        if (!hasLoggedAnswer)
            recordAnswer(false);
        gameState.phase = "ended";
    }
    return { state: gameState, advance, submitAnswer, passQuestion };
}
export { createEngine };
