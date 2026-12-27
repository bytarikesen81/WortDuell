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
        getElement("resultsTitle").textContent = session.localPlayerIndex === "both" ? session.gameState.playerNames[winnerIndex] + " kazandı!" : session.localPlayerIndex === winnerIndex ? "Kazandın!" : session.gameState.playerNames[winnerIndex] + " kazandı";
        getElement("resultsSummary").textContent = `Doğrular: ${session.gameState.playerNames[0]} ${session.gameState.scores[0]}, ${session.gameState.playerNames[1]} ${session.gameState.scores[1]}. `;
    }
    else {
        getElement("resultsTitle").textContent = session.gameState.scores[0] + (isQuestionSelection(session.gameState.category) ? " soru bildin" : splitCategories(session.gameState.category).some(isQuestionSelection) ? " doğru bildin" : " kelime bildin");
        getElement("resultsSummary").textContent = "";
    }
    if (session.gameState.finalAnswer)
        getElement("resultsSummary").append("Son cevap: ", createElement("b", session.gameState.finalAnswer));
    getElement("resultsScreen").classList.toggle("solo", session.gameState.playerNames.length < 2);
    document.querySelectorAll("#resultsScreen .seat").forEach((seat, playerIndex) => {
        seat.hidden = playerIndex >= session.gameState.playerNames.length;
        if (seat.hidden)
            return;
        seat.querySelector(".avatar span").textContent = session.gameState.playerNames[playerIndex][0].toLocaleUpperCase("tr");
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
        getElement("disconnectionMessage").textContent = session.roomState.disconnectedPlayerName + " ayrıldı.";
}
export { renderResultsScreen, bindResultsScreen };
