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
    getElement("hearPreference").hidden = getElement("talkPreference").hidden = elementId !== "matchmakingScreen";
    getElement("hearButton").hidden = getElement("talkButton").hidden = !isConnected || (elementId !== "gameScreen" && elementId !== "resultsScreen");
    chatController.setVisible(isConnected && (elementId === "gameScreen" || elementId === "resultsScreen"));
    if (!getElement(elementId).hidden && document.body.dataset.screen === screen)
        return;
    SCREENS.forEach(screenId => getElement(screenId).hidden = screenId !== elementId);
    document.body.dataset.screen = screen;
    getElement("feedbackLink").hidden = getElement("microphoneTestButton").hidden = elementId !== "homeScreen";
    getElement("quitButton").hidden = elementId === "homeScreen" || elementId === "connectionScreen";
    getElement("inviteButton").hidden = screen !== "room" || !session.roomState || !session.roomState.code;
    if (screen !== "gameScreen")
        delete document.body.dataset.activePlayerIndex;
    if (elementId !== "resultsScreen")
        delete document.body.dataset.winningPlayerIndex;
    scrollTo(0, 0);
}
const screenState = { renderedQuestionId: -1, renderedPhase: "", renderedCountdown: 0, renderedCategory: null, selectedDirection: "de", selectedCategories: null };
export { getElement, createElement, getPlayerSeats, showScreen, screenState, bindRenderer };
