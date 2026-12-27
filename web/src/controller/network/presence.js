import { connectBrokers } from "./mqtt.js";
import { isValidCategorySelection, isQuestionSelection } from "../../model/vocab/categories.js";
import { sanitizePlayerName } from "../../model/session/player.js";
import { matchmaking } from "./matchmaking.js";
import { getElement, createElement } from "../../view/ui/renderer.js";
import { renderIconButton } from "../../view/ui/components/buttons.js";
import { renderMatchmakingScreen } from "../../view/ui/screens/selection.js";
import { serializePresence, deserializePresence } from './protocol.js';
/* Presence uses two public MQTT brokers without a project backend. Messages contain a random tab identifier and, while searching, the player name, category, direction, and peer identifier. */
const createRandomId = length => Array.from(crypto.getRandomValues(new Uint8Array(length)), randomByte => (randomByte % 36).toString(36)).join("");
const PRESENCE_TOPIC = "wortduell-tr-de/v1/canli";
const presence = {
    id: createRandomId(12),
    searchCriteria: null,
    playersById: new Map(),
    clients: [],
    async start() {
        await connectBrokers.call(this);
        setInterval(() => {
            this.publishPresence();
            const currentTime = Date.now();
            for (const [playerId, entry] of this.playersById)
                if (currentTime - entry.at > 70000)
                    this.playersById.delete(playerId);
            this.updateControls();
        }, 8000);
    },
    get isConnected() { return this.clients.some(client => client.connected); },
    publishPresence(player) {
        const message = JSON.stringify(serializePresence({ id: this.id, searchCriteria: this.searchCriteria, ...player }));
        this.clients.forEach(client => { if (client.connected)
            client.publish(PRESENCE_TOPIC, message); });
    },
    handlePresenceMessage(payload) {
        let message;
        try {
            if (payload.length > 400)
                return;
            message = deserializePresence(JSON.parse(payload.toString()));
        }
        catch (event) {
            return;
        }
        if (!message || typeof message.id !== "string" || !/^[a-z0-9]{12}$/.test(message.id) || message.id === this.id)
            return;
        if (message.isLeaving)
            this.playersById.delete(message.id);
        else {
            if (this.playersById.size > 3000 && !this.playersById.has(message.id))
                return;
            const searchCriteria = message.searchCriteria, isValidSearch = searchCriteria && (searchCriteria.category === "*" || isValidCategorySelection(searchCriteria.category)) && ["de", "tr", "mix"].includes(searchCriteria.direction) && typeof searchCriteria.startedAt === "number" && /^wortduell-q-[a-z0-9]{16}$/.test(searchCriteria.peerId);
            this.playersById.set(message.id, { at: Date.now(), searchCriteria: isValidSearch ? { category: searchCriteria.category, direction: isQuestionSelection(searchCriteria.category) ? "tr" : searchCriteria.direction, startedAt: searchCriteria.startedAt, peerId: searchCriteria.peerId, name: sanitizePlayerName(searchCriteria.name, "Oyuncu") } : null });
            if (message.isHello)
                setTimeout(() => this.publishPresence(), Math.random() * 700);
        }
        this.updateControls();
        matchmaking.tryMatch();
    },
    getWaitingPlayers() { return [...this.playersById].filter(([, entry]) => entry.searchCriteria).map(([playerId, entry]) => ({ id: playerId, ...entry.searchCriteria })); },
    updateControls() {
        getElement("onlineStatus").hidden = !this.isConnected;
        const statusLabel = getElement("onlineStatus").lastElementChild;
        statusLabel.textContent = this.playersById.size + 1 + " kişi";
        statusLabel.append(createElement("span", " çevrimiçi", "desktop-label"));
        const waitingCount = this.getWaitingPlayers().length, waitingLabel = waitingCount ? ` (${waitingCount} kişi bekliyor)` : "";
        renderIconButton("findOpponentButton", "players", "Rastgele rakip bul" + waitingLabel);
        renderIconButton("anyOpponentButton", "shuffle", "Fark etmez" + waitingLabel);
        if (!getElement("matchmakingScreen").hidden)
            renderMatchmakingScreen();
    }
};
export { createRandomId, PRESENCE_TOPIC, presence };
