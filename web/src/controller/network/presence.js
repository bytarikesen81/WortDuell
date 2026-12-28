import { activeLanguageMode } from '../../localization/language-modes.js';
import { translate } from '../../localization/translate.js';
import { connectBrokers } from "./mqtt.js";
import { isValidCategorySelection, isQuestionSelection } from "../../model/vocab/categories.js";
import { sanitizePlayerName } from "../../model/session/player.js";
import { matchmaking } from "./matchmaking.js";
import { getElement, createElement } from "../../view/ui/renderer.js";
import { renderIconButton } from "../../view/ui/components/buttons.js";
import { renderMatchmakingScreen } from "../../view/ui/screens/selection.js";
import { serializePresence, deserializePresence, isCompatiblePacket } from './protocol.js';
/* Presence uses two public MQTT brokers without a project backend. Messages contain a random tab identifier and, while searching, the player name, category, direction, and peer identifier. */
const createRandomId = length => Array.from(crypto.getRandomValues(new Uint8Array(length)), randomByte => (randomByte % 36).toString(36)).join("");
const getPresenceTopic = () => `wortduell-${activeLanguageMode.toLowerCase()}/v1/canli`;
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
    switchLanguage() {
        this.playersById.clear();
        this.clients.forEach(client => client.switchPresenceTopic());
        this.updateControls();
    },
    get isConnected() { return this.clients.some(client => client.connected); },
    publishPresence(player) {
        const packet = serializePresence({ id: this.id, searchCriteria: this.searchCriteria, ...player, languagePair: activeLanguageMode });
        if (!packet) return;
        const message = JSON.stringify(packet);
        this.clients.forEach(client => { if (client.connected)
            client.publish(getPresenceTopic(), message); });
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
        if (!isCompatiblePacket(message) || typeof message.id !== "string" || !/^[a-z0-9]{12}$/.test(message.id) || message.id === this.id)
            return;
        if (message.isLeaving)
            this.playersById.delete(message.id);
        else {
            if (this.playersById.size > 3000 && !this.playersById.has(message.id))
                return;
            const searchCriteria = message.searchCriteria, isValidSearch = searchCriteria && (searchCriteria.category === "*" || isValidCategorySelection(searchCriteria.category)) && ["de", "tr", "mix"].includes(searchCriteria.direction) && typeof searchCriteria.startedAt === "number" && /^wortduell-q-[a-z0-9]{16}$/.test(searchCriteria.peerId);
            this.playersById.set(message.id, { at: Date.now(), languagePair: activeLanguageMode, searchCriteria: isValidSearch ? { languagePair: activeLanguageMode, category: searchCriteria.category, direction: isQuestionSelection(searchCriteria.category) ? "tr" : searchCriteria.direction, startedAt: searchCriteria.startedAt, peerId: searchCriteria.peerId, name: sanitizePlayerName(searchCriteria.name, translate('player')) } : null });
            if (message.isHello)
                setTimeout(() => this.publishPresence(), Math.random() * 700);
        }
        this.updateControls();
        matchmaking.tryMatch();
    },
    getWaitingPlayers() { return [...this.playersById].filter(([, entry]) => entry.searchCriteria && isCompatiblePacket(entry)).map(([playerId, entry]) => ({ id: playerId, ...entry.searchCriteria })); },
    updateControls() {
        getElement("onlineStatus").hidden = !this.isConnected;
        const statusLabel = getElement("onlineStatus").lastElementChild;
        statusLabel.textContent = translate('onlineCount', undefined, { count: [...this.playersById.values()].filter(isCompatiblePacket).length + 1 });
        statusLabel.append(createElement("span", translate('online'), "desktop-label"));
        const waitingCount = this.getWaitingPlayers().length, waitingLabel = waitingCount ? translate('waitingCount', undefined, { count: waitingCount }) : "";
        getElement("quickPlayLabel").textContent = translate('quickPlay') + waitingLabel;
        renderIconButton("anyOpponentButton", "shuffle", translate('anyCategory') + waitingLabel);
        if (!getElement("matchmakingScreen").hidden)
            renderMatchmakingScreen();
    }
};
export { createRandomId, getPresenceTopic, presence };
