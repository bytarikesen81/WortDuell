import { getElement } from "../renderer.js";
import { getSelectionDescription } from "../screens/selection.js";
import { showNotification } from "./notifications.js";
let matchmaking, presence;
function bindDialogs(actions) { ({ matchmaking, presence } = actions); }
// Keep the opponent-disconnected dialog open until the user dismisses it.
function showOpponentDisconnectedDialog(opponentName, description) {
    getElement("disconnectedTitle").textContent = opponentName + " ayrıldı";
    getElement("disconnectedDescription").textContent = description;
    if (!getElement("disconnectedDialog").open)
        getElement("disconnectedDialog").showModal();
}
/* Confirm joining a waiting player. The waiting player does not need to approve separately. */
const joinDialog = {
    options: null,
    // The opponent comes from the current presence list.
    // Use the preferred selection to resume searching after declining a different selection.
    join(opponent, preferredSelection) {
        if (!matchmaking.ensureReady(() => this.join(opponent, preferredSelection)))
            return;
        this.options = opponent;
        this.preferredSelection = preferredSelection || null;
        getElement("cancelJoinButton").textContent = preferredSelection ? "Başkasını ara" : "Vazgeç";
        getElement("joinDialogTitle").firstChild.textContent = opponent.name;
        getElement("joinDialogTitle").lastChild.textContent = `${opponent.category === "*" ? "Seviyesi fark etmiyor" : getSelectionDescription(opponent.category, opponent.direction)}. Oyuna katılmak istiyor musun?`;
        if (!getElement("joinDialog").open)
            getElement("joinDialog").showModal();
    },
    yes() {
        const opponent = this.options;
        if (!opponent)
            return;
        if (!presence.getWaitingPlayers().some(entry => entry.id === opponent.id))
            showNotification(opponent.name + " artık beklemiyor, sana başka rakip aranıyor.");
        matchmaking.start(opponent.category, opponent.direction);
    },
    no() {
        const opponent = this.options, preferredSelection = this.preferredSelection;
        if (!opponent || !preferredSelection)
            return;
        matchmaking.skippedResults.set(opponent.id, Date.now() + 6e5);
        matchmaking.start(preferredSelection.category, preferredSelection.direction);
    },
    close() {
        this.options = null;
        if (getElement("joinDialog").open)
            getElement("joinDialog").close();
    }
};
export { showOpponentDisconnectedDialog, joinDialog, bindDialogs };
