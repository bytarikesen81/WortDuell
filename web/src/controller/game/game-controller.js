import { DIRECTION } from "../../localization/language-modes.js";
import { translate } from '../../localization/translate.js';
import { createEngine } from "../../model/game/engine.js";
import { session } from "../session/runtime.js";
import { startClock, elapsed, stopClock } from "./timer-controller.js";
import { getWinnerIndex } from "../../model/game/scoring.js";
import { connection } from "../network/peer.js";
import { renderGameScreen } from "../../view/ui/screens/game.js";
import { matchmaking } from "../network/matchmaking.js";
import { speechRecognition, IS_MOBILE_DEVICE } from "../audio/recognition.js";
import { screenState, showScreen, getElement } from "../../view/ui/renderer.js";
import { isQuestionSelection } from "../../model/vocab/categories.js";
import { lobby } from "../../view/ui/screens/lobby.js";
import { voiceChat } from "../audio/voice.js";
let engine;
function beginGame(playerNames, mode, gameConfig) {
    engine = createEngine(playerNames, mode, gameConfig);
    session.gameState = engine.state;
    session.gameState.wins = [...(session.roomState?.wins || playerNames.map(() => 0))];
    session.gameState.winningPlayerIndex = null;
    startClock(tickGame);
    publishGameState();
}
function updateTime() {
    engine.advance(elapsed());
    if (session.gameState.phase === "ended") {
        stopClock();
        const index = getWinnerIndex(session.gameState);
        if (session.roomState && index !== null) {
            session.roomState.wins[index]++;
            session.gameState.wins = [...session.roomState.wins];
            session.gameState.winningPlayerIndex = index;
        }
    }
}
function tickGame() {
    if (!session.gameState || session.gameState !== engine?.state || session.gameState.phase === "ended")
        return;
    updateTime();
    publishGameState();
}
function applyAction(method, playerIndex, questionId, ...args) {
    if (!session.gameState || session.gameState !== engine?.state || session.gameState.phase !== "playing" || session.gameState.answerReveal || session.gameState.activePlayerIndex !== playerIndex || session.gameState.questionId !== questionId)
        return;
    // Charge the outgoing player up to the exact input time.
    updateTime();
    if (session.gameState.phase === "playing")
        engine[method](playerIndex, questionId, ...args);
    publishGameState();
}
function submitAnswer(...args) { applyAction("submitAnswer", ...args); }
function passQuestion(...args) { applyAction("passQuestion", ...args); }
function publishGameState() {
    if (connection.role === "host")
        connection.send({ type: "state", gameState: session.gameState });
    renderGameScreen();
}
function restartSoloMatch() {
    if (session.roomState?.mode !== "solo" || !session.gameState || document.body.dataset.screen !== "gameScreen")
        return;
    session.startGeneration++;
    speechRecognition.pauseRecognition();
    screenState.renderedPhase = "";
    screenState.renderedQuestionId = -1;
    beginGame([...session.roomState.playerNames], "solo", { ...session.roomState.gameConfig });
}
function goHome(message) {
    session.startGeneration++;
    stopClock();
    matchmaking.stop();
    speechRecognition.stop();
    connection.close();
    session.gameState = null;
    session.roomState = null;
    screenState.renderedCategory = null;
    session.requestedConfig = { category: null, direction: "de" };
    screenState.renderedPhase = "";
    screenState.renderedQuestionId = -1;
    showScreen("homeScreen");
    getElement("statusMessage").textContent = message || "";
    if (message)
        getElement("statusMessage").scrollIntoView({ block: "center" });
}
async function startMatch() {
    const generation = ++session.startGeneration;
    const gameConfig = { ...session.roomState.gameConfig };
    if (isQuestionSelection(gameConfig.category)) {
        gameConfig.direction = DIRECTION.TO_GERMAN;
        gameConfig.requireArticle = false;
    }
    speechRecognition.enableForMatch();
    if (speechRecognition.isEnabled && !speechRecognition.recognizer)
        lobby(translate('openingMicrophone'), "", false);
    if (IS_MOBILE_DEVICE) {
        voiceChat.isStartingMatch = true;
        voiceChat.synchronize();
    }
    await speechRecognition.prepareRecognition(gameConfig.direction);
    voiceChat.isStartingMatch = false;
    if (generation === session.startGeneration && session.roomState) {
        screenState.renderedPhase = "";
        beginGame([...session.roomState.playerNames], session.roomState.mode, gameConfig);
    }
}
export { beginGame, submitAnswer, passQuestion, goHome, startMatch, restartSoloMatch };
