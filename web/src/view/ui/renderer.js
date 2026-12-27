let connection, chatController, session;
function bindRenderer(actions) { ({ connection, chatController, session } = actions); }
const getElement = elementId => document.getElementById(elementId);
const createElement = (tagName, text, className) => {
    const element = document.createElement(tagName);
    if (text != null)
        element.textContent = text;
    if (className)
        element.className = className;
    return element;
};
/* Screen rendering and visibility. */
const SCREENS = ["homeScreen", "matchmakingScreen", "connectionScreen", "gameScreen", "resultsScreen"];
const getPlayerSeats = () => document.querySelectorAll("#gameScreen .seat");
function showScreen(elementId, screen = elementId) {
    const isConnected = !!connection.channel;
    const isMatchScreen = screen === "gameScreen" || screen === "resultsScreen";
    getElement("matchScoreboard").hidden = !(isMatchScreen && session.gameState?.playerNames.length > 1 && session.gameState?.wins?.length);
    getElement("hearPreference").hidden = getElement("talkPreference").hidden = elementId !== "matchmakingScreen";
    getElement("hearButton").hidden = getElement("talkButton").hidden = !isConnected || (elementId !== "gameScreen" && elementId !== "resultsScreen");
    getElement("restartSoloButton").hidden = screen !== "gameScreen" || session.roomState?.mode !== "solo" || !session.gameState;
    chatController.setVisible(isConnected && (elementId === "gameScreen" || elementId === "resultsScreen"));
    if (!getElement(elementId).hidden && document.body.dataset.screen === screen)
        return;
    SCREENS.forEach(screenId => getElement(screenId).hidden = screenId !== elementId);
    document.body.dataset.screen = screen;
    getElement("feedbackLink").hidden = getElement("microphoneTestButton").hidden = elementId !== "homeScreen";
    getElement("coffeeLink").hidden = elementId !== "homeScreen";
    getElement("quitButton").hidden = elementId === "homeScreen" || elementId === "connectionScreen";
    if (screen !== "gameScreen")
        delete document.body.dataset.activePlayerIndex;
    if (elementId !== "resultsScreen")
        delete document.body.dataset.winningPlayerIndex;
    scrollTo(0, 0);
}
const screenState = { renderedQuestionId: -1, renderedPhase: "", renderedCountdown: 0, renderedCategory: null, selectedDirection: "de", selectedCategories: null };
function renderMatchScoreboard(wins = [], winningPlayerIndex = null, playerCount = 0) {
    if (playerCount < 2 || !wins.length)
        return;
    for (const [playerIndex, elementId] of [[0, "firstPlayerWins"], [1, "secondPlayerWins"]]) {
        const score = getElement(elementId);
        score.textContent = wins[playerIndex] ?? 0;
        score.classList.toggle("winner-score", winningPlayerIndex === playerIndex);
    }
}
export { getElement, createElement, getPlayerSeats, showScreen, screenState, bindRenderer, renderMatchScoreboard };
