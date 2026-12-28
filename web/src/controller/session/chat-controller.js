import { translate } from '../../localization/translate.js';
import { chatView } from "../../view/ui/chat.js";
import { getElement, createElement } from "../../view/ui/renderer.js";
import { connection } from "../network/peer.js";
import { sanitizePlayerName } from "../../model/session/player.js";
import { session } from "./runtime.js";
/* Chat shares the game connection and stores no persistent history. Render messages as plain text. The legacy capability message enables chat only when the opponent supports it. */
const chatController = {
    hasChatSupport: false,
    isMuted: false,
    unreadCount: 0,
    lastSentAt: 0,
    receivedAt: [],
    timerId: 0,
    ...chatView,
    sendMessage() {
        const input = getElement("chatInput"), message = input.value.trim().slice(0, 200), currentTime = Date.now();
        if (!message || !connection.channel || currentTime - this.lastSentAt < 500)
            return;
        this.lastSentAt = currentTime;
        connection.send({ type: "chat", text: message });
        this.appendMessage(message, "own-message");
        input.value = "";
    },
    receiveMessage(data) {
        if (data.type === "chatCapability") {
            if (!this.hasChatSupport) {
                this.hasChatSupport = true;
                connection.send({ type: "chatCapability" });
                this.setVisible(["gameScreen", "resultsScreen"].some(receivedAt => !getElement(receivedAt).hidden));
            }
            return;
        }
        if (data.type !== "chat" || this.isMuted)
            return;
        const message = sanitizePlayerName(typeof data.text === "string" ? data.text.slice(0, 200) : "", "", 200), currentTime = Date.now();
        if (!message)
            return;
        // Limit incoming traffic to twelve messages per five seconds.
        this.receivedAt = this.receivedAt.filter(receivedAt => currentTime - receivedAt < 5000);
        if (this.receivedAt.length >= 12)
            return;
        this.receivedAt.push(currentTime);
        this.appendMessage(message);
        if (!getElement("chatPanel").hidden)
            return;
        this.unreadCount++;
        this.updateControls();
        const preview = getElement("chatPreview");
        preview.textContent = "";
        const name = session.roomState?.playerNames[1 - session.localPlayerIndex] || translate('yourOpponent');
        preview.append(createElement("b", name + ": "), message);
        preview.hidden = getElement("chatButton").hidden;
        clearTimeout(this.timerId);
        this.timerId = setTimeout(() => preview.hidden = true, 4500);
    }
};
export { chatController };
