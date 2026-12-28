import { translate } from '../../../localization/translate.js';
import { getElement } from "../renderer.js";
import { getSelectionDescription } from "../screens/selection.js";
import { showNotification } from "./notifications.js";
let matchmaking, presence;
function bindDialogs(actions) { ({ matchmaking, presence } = actions); }
// Keep the opponent-disconnected dialog open until the user dismisses it.
function showOpponentDisconnectedDialog(opponentName, description) {
    getElement("disconnectedTitle").textContent = translate('left', undefined, { name: opponentName });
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
        getElement("cancelJoinButton").textContent = preferredSelection ? translate('searchElsewhere') : translate('cancel');
        getElement("joinDialogTitle").firstChild.textContent = opponent.name;
        getElement("joinDialogTitle").lastChild.textContent = translate('joinPrompt', undefined, {
            selection: opponent.category === "*" ? translate('anyLevel') : getSelectionDescription(opponent.category, opponent.direction)
        });
        if (!getElement("joinDialog").open)
            getElement("joinDialog").showModal();
    },
    yes() {
        const opponent = this.options;
        if (!opponent)
            return;
        if (!presence.getWaitingPlayers().some(entry => entry.id === opponent.id))
            showNotification(translate('opponentGone', undefined, { name: opponent.name }));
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
