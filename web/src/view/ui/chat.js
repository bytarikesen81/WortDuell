import { getElement, createElement } from "./renderer.js";
const chatView = {
    resetChat() {
        this.isSupported = this.isMuted = false;
        this.unreadCount = 0;
        this.receivedAt = [];
        getElement("chatInput").value = "";
        getElement("chatMessages").textContent = "";
        getElement("chatMessages").append(createElement("p", "İlk mesajı sen yaz.", "not"));
        this.closeChat();
        this.updateControls();
    },
    setVisible(isVisible) {
        isVisible = isVisible && this.isSupported;
        if (getElement("chatButton").hidden === !isVisible)
            return;
        getElement("chatButton").hidden = !isVisible;
        if (!isVisible)
            this.closeChat();
    },
    updateControls() {
        getElement("chatButton").lastChild.textContent = this.unreadCount ? this.unreadCount > 9 ? "9+" : this.unreadCount : "";
        const label = "Sohbet" + (this.unreadCount ? ", " + this.unreadCount + " yeni mesaj" : "");
        getElement("chatButton").setAttribute("aria-label", label);
        getElement("chatButton").title = label;
        getElement("chatButton").setAttribute("aria-expanded", !getElement("chatPanel").hidden);
        getElement("muteChatButton").textContent = this.isMuted ? "Geri aç" : "Sustur";
    },
    openChat() {
        getElement("chatPanel").hidden = false;
        getElement("chatPreview").hidden = true;
        this.unreadCount = 0;
        this.updateControls();
        getElement("chatMessages").scrollTop = 1e6;
        getElement("chatInput").focus({ preventScroll: true });
    },
    closeChat() {
        getElement("chatPanel").hidden = getElement("chatPreview").hidden = true;
        getElement("chatButton").setAttribute("aria-expanded", false);
    },
    isComposing() {
        return !getElement("chatPanel").hidden && document.activeElement === getElement("chatInput") && !!getElement("chatInput").value;
    },
    // On narrow screens, close chat at the local turn unless the player is composing a message.
    handleTurnChange() {
        if (!getElement("chatPanel").hidden && !this.isComposing() && matchMedia("(max-width:860px)").matches)
            this.closeChat();
    },
    appendMessage(message, className) {
        const list = getElement("chatMessages"), placeholder = list.querySelector(".not");
        if (placeholder)
            placeholder.remove();
        list.append(createElement("p", message, className));
        while (list.children.length > 100)
            list.firstChild.remove();
        list.scrollTop = 1e6;
    },
};
export { chatView };
