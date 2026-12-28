import { AVAILABLE_CATEGORY_IDS, isValidCategorySelection } from '../../model/vocab/categories.js';

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value, limit = 2048) => typeof value === 'string' && value.length <= limit && value.trim().length > 0;
const isName = value => isText(value, 18);
const isIndex = value => value === 0 || value === 1;
const isCount = value => Number.isSafeInteger(value) && value >= 0;
const isQuestionId = value => isCount(value) && value > 0;
const isPair = (values, check) => Array.isArray(values) && values.length === 2 && check(values[0]) && check(values[1]);
const isDirection = value => ['de', 'tr', 'mix'].includes(value);
const isDuration = value => [30, 45, 60, 90].includes(value);
const isOptionalBoolean = value => value === undefined || typeof value === 'boolean';
const isMode = value => value === 'online' || value === 'random';

function isValidConfig(config, isPatch = false) {
    if (!isRecord(config) || !isOptionalBoolean(config.requireArticle)) return false;
    const { category, direction, durationSeconds, toggleCategory } = config;
    if (isPatch && !['category', 'direction', 'durationSeconds', 'requireArticle', 'toggleCategory']
        .some(field => config[field] !== undefined)) return false;
    return (category === null || isValidCategorySelection(category) || (isPatch && category === undefined))
        && (isDirection(direction) || (isPatch && direction === undefined))
        && (isDuration(durationSeconds) || (isPatch && durationSeconds === undefined))
        && (toggleCategory === undefined || (isPatch && AVAILABLE_CATEGORY_IDS.includes(toggleCategory)));
}

function isValidRoom(room) {
    return isRecord(room) && isMode(room.mode) && isValidConfig(room.gameConfig)
        && (room.code === undefined || (room.mode === 'random' ? room.code === ''
            : typeof room.code === 'string' && /^[A-Z]{5}$/.test(room.code)))
        && Array.isArray(room.playerNames) && room.playerNames.length === 2
        && isName(room.playerNames[0]) && (room.playerNames[1] === null || isName(room.playerNames[1]))
        && isPair(room.wins, isCount)
        && [room.selectedBy, room.departedPlayerName, room.disconnectedPlayerName]
            .every(name => name == null || isName(name));
}

function isValidQuestion(question) {
    return isRecord(question) && isText(question.text) && ['de', 'tr'].includes(question.direction)
        && AVAILABLE_CATEGORY_IDS.includes(question.sourceCategory)
        && isOptionalBoolean(question.isNoun)
        && (question.category === undefined || AVAILABLE_CATEGORY_IDS.includes(question.category))
        && (question.category === undefined && question.translationAnswers === undefined
            || typeof question.translationAnswers === 'string' && question.translationAnswers.length <= 2048);
}

function isValidGameState(state) {
    if (!isRecord(state) || !isMode(state.mode) || !isPair(state.playerNames, isName)
        || !isPair(state.scores, isCount) || !isIndex(state.activePlayerIndex)
        || !isDuration(state.durationSeconds) || !isValidCategorySelection(state.category)
        || !isPair(state.remainingTimeMs, time => Number.isFinite(time) && time >= 0 && time <= state.durationSeconds * 1000)
        || !isOptionalBoolean(state.requireArticle)
        || (state.direction !== undefined && !isDirection(state.direction))
        || (state.wins !== undefined && !isPair(state.wins, isCount))
        || (state.winningPlayerIndex != null && !isIndex(state.winningPlayerIndex))) return false;

    const { lastAnswer, answerReveal, finalAnswer, countdownMs } = state;
    if (lastAnswer != null && !(isRecord(lastAnswer) && isText(lastAnswer.germanAnswers)
        && isText(lastAnswer.translationAnswers) && isIndex(lastAnswer.playerIndex)
        && typeof lastAnswer.isCorrect === 'boolean')) return false;
    if (answerReveal != null && !(isRecord(answerReveal) && isText(answerReveal.text)
        && typeof answerReveal.description === 'string' && answerReveal.description.length <= 2048
        && Number.isFinite(answerReveal.remainingMs) && answerReveal.remainingMs > 0 && answerReveal.remainingMs <= 3000)) return false;
    if (finalAnswer !== undefined && !isText(finalAnswer)) return false;

    if (state.phase !== 'ended' && state.winningPlayerIndex != null) return false;
    if (state.phase === 'countdown')
        return state.questionId === 0 && state.question === null && answerReveal == null && lastAnswer == null
            && finalAnswer === undefined && Number.isFinite(countdownMs) && countdownMs > 0 && countdownMs <= 3000;
    // The engine retains the elapsed countdown, including negative timer overshoot.
    return (state.phase === 'playing' || state.phase === 'ended')
        && (countdownMs === undefined || (Number.isFinite(countdownMs) && countdownMs <= 0))
        && isQuestionId(state.questionId) && isValidQuestion(state.question)
        && (state.phase !== 'ended' || (isText(finalAnswer) && lastAnswer != null));
}

function isValidList(values, limit, check) {
    if (!Array.isArray(values) || !values.length || values.length > limit) return false;
    for (const value of values) if (!check(value)) return false;
    return true;
}

export function isValidIncomingMessage(message) {
    const { searchCriteria, questionId } = message;
    switch (message.type) {
        case 'hello':
            return isName(message.name) && (searchCriteria === undefined || (isRecord(searchCriteria)
                && (searchCriteria.category === '*' || isValidCategorySelection(searchCriteria.category))
                && isDirection(searchCriteria.direction)));
        case 'randomMatch': return isPair(message.playerNames, isName);
        // A bare room message is the guest's post-game request.
        case 'room': return !Object.hasOwn(message, 'roomState') || isValidRoom(message.roomState);
        case 'state': return isValidGameState(message.gameState);
        case 'config': return isValidConfig(message.options, true);
        case 'answer':
            return isQuestionId(questionId) && typeof message.isFinal === 'boolean'
                && isOptionalBoolean(message.allowPass) && isOptionalBoolean(message.isSpeechInput)
                && isValidList(message.answerTexts, 5, text => isText(text, 300));
        case 'pass': return isQuestionId(questionId);
        case 'chat': return isText(message.text, 200);
        case 'notification': return isText(message.text, 80);
        case 'audio':
            return isValidList(message.frames, 10, frame => typeof frame === 'string' && frame.length > 0
                && frame.length < 2000 && frame.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(frame));
        case 'chatCapability':
        case 'rematch':
        case 'ping':
        case 'full':
        case 'close': return true;
        default: return false;
    }
}
