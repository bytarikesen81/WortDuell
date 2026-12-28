import { getTranslationLanguage } from '../../../localization/language-modes.js';
import { translate } from '../../../localization/translate.js';
import { showScreen, getElement, createElement, renderMatchScoreboard } from "../renderer.js";
import { getWinnerIndex } from "../../../model/game/scoring.js";
import { isQuestionSelection, splitCategories } from "../../../model/vocab/categories.js";
let session;
function bindResultsScreen(actions) { ({ session } = actions); }
function renderResultsScreen() {
    showScreen("resultsScreen");
    renderMatchScoreboard(session.gameState.wins, session.gameState.winningPlayerIndex, session.gameState.playerNames.length);
    if (session.gameState.playerNames.length > 1) {
        const winnerIndex = getWinnerIndex(session.gameState);
        document.body.dataset.winningPlayerIndex = winnerIndex;
        const name = session.gameState.playerNames[winnerIndex];
        getElement("resultsTitle").textContent = session.localPlayerIndex === "both"
            ? translate('winner', undefined, { name })
            : session.localPlayerIndex === winnerIndex ? translate('youWon') : translate('opponentWon', undefined, { name });
        getElement("resultsSummary").textContent = translate('scores', undefined, {
            first: session.gameState.playerNames[0], firstScore: session.gameState.scores[0],
            second: session.gameState.playerNames[1], secondScore: session.gameState.scores[1]
        });
    }
    else {
        const key = isQuestionSelection(session.gameState.category) ? 'soloQuestions' :
            splitCategories(session.gameState.category).some(isQuestionSelection) ? 'soloCorrect' : 'soloWords';
        getElement("resultsTitle").textContent = translate(key, undefined, { count: session.gameState.scores[0] });
        getElement("resultsSummary").textContent = "";
    }
    if (session.gameState.finalAnswer)
        getElement("resultsSummary").append(translate('finalAnswer'), createElement("b", session.gameState.finalAnswer));
    getElement("resultsScreen").classList.toggle("solo", session.gameState.playerNames.length < 2);
    document.querySelectorAll("#resultsScreen .seat").forEach((seat, playerIndex) => {
        seat.hidden = playerIndex >= session.gameState.playerNames.length;
        if (seat.hidden)
            return;
        seat.querySelector(".avatar span").textContent = session.gameState.playerNames[playerIndex][0].toLocaleUpperCase(getTranslationLanguage());
        seat.querySelector(".player-details b").textContent = session.gameState.playerNames[playerIndex];
        seat.querySelector(".player-details small").textContent = "";
        seat.classList.toggle("active", session.gameState.playerNames.length > 1 && playerIndex !== session.gameState.activePlayerIndex);
    });
    const isRandomMatch = !!session.roomState && session.roomState.mode === "random";
    // Either player can request a rematch or return to category selection.
    getElement("rematchButton").hidden = getElement("categorySelectionButton").hidden = !!session.roomState && !!session.roomState.disconnectedPlayerName;
    getElement("newOpponentButton").hidden = !isRandomMatch;
    getElement("disconnectionMessage").hidden = !(session.roomState && session.roomState.disconnectedPlayerName);
    if (session.roomState && session.roomState.disconnectedPlayerName)
        getElement("disconnectionMessage").textContent = translate('leftNotice', undefined, { name: session.roomState.disconnectedPlayerName });
}
export { renderResultsScreen, bindResultsScreen };
