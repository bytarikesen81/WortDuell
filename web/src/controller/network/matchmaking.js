import { activeLanguageMode } from '../../localization/language-modes.js';
import { translate } from '../../localization/translate.js';
import { voiceChat } from "../audio/voice.js";
import { getElement, screenState } from "../../view/ui/renderer.js";
import { showNotification } from "../../view/ui/components/notifications.js";
import { presence, createRandomId } from "./presence.js";
import { isQuestionSelection, getCommonCategories, isValidCategorySelection, AVAILABLE_CATEGORY_IDS } from "../../model/vocab/categories.js";
import { joinDialog } from "../../view/ui/components/dialogs.js";
import { connection, enablePeerReconnect, rejectFullRoom, rejectLanguageMismatch, establishConnection } from "./peer.js";
import { renderMatchmakingScreen } from "../../view/ui/screens/selection.js";
import { speechRecognition } from "../audio/recognition.js";
import { handleGuestMessage, handleHostMessage } from "../session/match-controller.js";
import { sanitizePlayerName } from "../../model/session/player.js";
import { session } from "../session/runtime.js";
import { startMatch } from "../game/game-controller.js";
import { messageRelay } from "./relay.js";
import { lobby } from "../../view/ui/screens/lobby.js";
import { adaptConnection, isCompatiblePacket } from './protocol.js';
/* Players enter the public waiting list. A later player connects to an earlier compatible player; the earlier player hosts the match. */
const matchmaking = {
    isSearching: false,
    category: null,
    direction: "de",
    searchStartedAt: 0,
    pendingConnection: null,
    skippedResults: new Map(),
    // If presence is not ready, defer the callback until a broker connection is available.
    ensureReady(onReady) {
        if (presence.isConnected)
            return true;
        const pending = this.pendingReadiness = {}, startedAt = Date.now();
        let nextNoticeAt = 0, connectedAt = 0; // Wait one additional second for the initial waiting list.
        const intervalId = setInterval(() => {
            if (this.pendingReadiness !== pending || getElement("matchmakingScreen").hidden)
                return clearInterval(intervalId);
            const elapsedMs = Date.now() - startedAt;
            if (presence.isConnected) {
                if (!connectedAt)
                    connectedAt = elapsedMs;
                else if (elapsedMs - connectedAt > 900) {
                    clearInterval(intervalId);
                    this.pendingReadiness = null;
                    getElement("notification").hidden = true;
                    onReady();
                }
            }
            else if (elapsedMs > 25000) {
                clearInterval(intervalId);
                this.pendingReadiness = null;
                showNotification(translate('listUnavailable'));
            }
            else if (elapsedMs >= nextNoticeAt) {
                nextNoticeAt += 4000;
                showNotification(translate('waitForConnection'));
            }
        }, 150);
        return false;
    },
    // Ask before joining a compatible waiting player; otherwise start searching.
    selectOpponent(category, direction) {
        if (!this.ensureReady(() => this.selectOpponent(category, direction)))
            return;
        if (isQuestionSelection(category))
            direction = "tr";
        // If there is no exact selection match, allow shared categories.
        const opponent = presence.getWaitingPlayers().filter(opponent => opponent.direction === direction && getCommonCategories(category, opponent.category) && !(this.skippedResults.get(opponent.id) > Date.now())).sort((items, pending) => (pending.category === category) - (items.category === category) || items.startedAt - pending.startedAt)[0];
        opponent ? joinDialog.join(opponent, opponent.category === category ? null : { category, direction }) : this.start(category, direction);
    },
    async start(category, direction) {
        if (!this.ensureReady(() => this.start(category, direction)))
            return;
        this.stop();
        this.isSearching = true;
        this.category = category;
        this.direction = direction;
        screenState.selectedCategories = category === "*" ? null : category;
        if (screenState.selectedCategories && !isQuestionSelection(category))
            screenState.selectedDirection = direction;
        this.searchStartedAt = Date.now();
        const searchToken = this.searchToken = {};
        connection.close();
        connection.name = getElement("onlinePlayerName").value.trim() || translate('player');
        renderMatchmakingScreen();
        try {
            await Promise.all([connection.load(), speechRecognition.prepareRecognition(direction)]);
        }
        catch (event) {
            if (this.searchToken === searchToken) {
                this.stop();
                renderMatchmakingScreen();
                showNotification(translate('connectionFailed'));
            }
            return;
        }
        if (this.searchToken !== searchToken)
            return;
        if (location.protocol !== "file:")
            speechRecognition.stop();
        const peerId = "wortduell-q-" + createRandomId(16), peer = connection.peer = new Peer(peerId);
        enablePeerReconnect(peer);
        peer.on("open", () => {
            if (connection.peer !== peer || !this.isSearching || presence.searchCriteria)
                return;
            presence.searchCriteria = { languagePair: activeLanguageMode, category, direction, startedAt: Date.now(), peerId, name: connection.name };
            presence.publishPresence();
            renderMatchmakingScreen();
            this.tryMatch();
        });
        peer.on("error", event => {
            if (connection.peer !== peer || connection.channel)
                return;
            if (event.type === "peer-unavailable") {
                if (this.pendingConnection)
                    this.pendingConnection.attempt.tryRelay();
            }
            else if (!presence.searchCriteria) {
                this.stop();
                connection.close();
                renderMatchmakingScreen();
                showNotification(translate('retryConnection'));
            }
        });
        peer.on("call", channel => connection.channel && channel.peer === connection.channel.peer ? connection.handleMediaCall(channel) : channel.close());
        const handleIncomingConnection = channel => {
            adaptConnection(channel);
            let isRejected = false;
            channel.on("data", message => {
                if (isRejected) return;
                if (!message || typeof message !== "object")
                    return;
                if (connection.channel === channel)
                    return handleGuestMessage(message);
                if (!isCompatiblePacket(message)) {
                    isRejected = true;
                    return rejectLanguageMismatch(channel);
                }
                if (message.type !== "hello")
                    return;
                if (!this.isSearching || this.pendingConnection || connection.channel)
                    return rejectFullRoom(channel);
                // The waiting player hosts the matched game.
                const playerName = sanitizePlayerName(message.name, translate('opponent')), guestSelection = message.searchCriteria || {}, guestCategories = isValidCategorySelection(guestSelection.category) ? guestSelection.category : null, matchedSelection = category !== "*" ? { category: (guestCategories && getCommonCategories(category, guestCategories)) || category, direction } : guestCategories ? { category: guestCategories, direction: ["de", "tr", "mix"].includes(guestSelection.direction) ? guestSelection.direction : "de" } : { category: AVAILABLE_CATEGORY_IDS[Math.random() * AVAILABLE_CATEGORY_IDS.length | 0], direction: "de" };
                this.stop();
                connection.role = "host";
                session.localPlayerIndex = 0;
                connection.attachConnection(channel);
                session.roomState = { languagePair: activeLanguageMode, mode: "random", code: "", playerNames: [connection.name, playerName], wins: [0, 0], gameConfig: { category: matchedSelection.category, direction: matchedSelection.direction, durationSeconds: 45, requireArticle: false } };
                channel.send({ type: "randomMatch", playerNames: session.roomState.playerNames });
                this.applyVoicePreferences();
                startMatch();
            });
        };
        peer.on("connection", handleIncomingConnection);
        messageRelay.listenForConnections(peerId, handleIncomingConnection);
    },
    tryMatch() {
        if (!this.isSearching || this.pendingConnection || !presence.searchCriteria || connection.channel)
            return;
        const ownSearch = presence.searchCriteria, currentTime = Date.now();
        if (!isCompatiblePacket(ownSearch)) return;
        const channel = presence.getWaitingPlayers().filter(opponent => (ownSearch.category === "*" || opponent.category === "*" || (opponent.direction === ownSearch.direction && getCommonCategories(ownSearch.category, opponent.category))) && (opponent.startedAt < ownSearch.startedAt || (opponent.startedAt === ownSearch.startedAt && opponent.id < presence.id)) && !(this.skippedResults.get(opponent.id) > currentTime))
            .sort((items, pending) => (pending.category === ownSearch.category) - (items.category === ownSearch.category) || items.startedAt - pending.startedAt)[0];
        if (!channel)
            return;
        const pending = this.pendingConnection = { id: channel.id, name: channel.name };
        pending.timerId = setTimeout(() => { if (this.pendingConnection === pending)
            this.handleFailure(); }, 11000);
        pending.attempt = establishConnection(channel.peerId, channel => {
            if (this.pendingConnection !== pending)
                return channel.close();
            pending.attempt = channel;
            channel.on("data", message => {
                if (!message)
                    return;
                if (connection.channel === channel)
                    return handleHostMessage(message);
                if (this.pendingConnection !== pending)
                    return;
                if (!isCompatiblePacket(message)) {
                    this.handleFailure();
                    showNotification(translate('languageMismatch'));
                    return;
                }
                if (message.type === "full")
                    this.handleFailure();
                else if (message.type === "randomMatch") {
                    this.pendingConnection = null;
                    clearTimeout(pending.timerId);
                    this.stop();
                    connection.role = "guest";
                    session.localPlayerIndex = 1;
                    connection.attachConnection(channel);
                    session.roomState = { mode: "random", code: "", playerNames: Array.isArray(message.playerNames) ? message.playerNames.map(value => sanitizePlayerName(value, translate('opponent'))) : [], wins: [0, 0] };
                    lobby(translate('opponentFound'), "", translate('gameStarting'), false);
                    this.applyVoicePreferences();
                }
            });
            channel.on("close", () => { if (this.pendingConnection === pending)
                this.handleFailure(); });
            channel.send({ type: "hello", name: connection.name, searchCriteria: { languagePair: activeLanguageMode, category: ownSearch.category, direction: ownSearch.direction } });
        });
    },
    handleFailure() {
        const pending = this.pendingConnection;
        if (!pending)
            return;
        clearTimeout(pending.timerId);
        this.pendingConnection = null;
        this.skippedResults.set(pending.id, Date.now() + 6000);
        pending.attempt.close();
        setTimeout(() => this.tryMatch(), 300);
    },
    applyVoicePreferences() {
        voiceChat.canHearOpponent = voiceChat.preferences.canHearOpponent;
        voiceChat.shouldTransmitAudio = voiceChat.preferences.shouldTransmitAudio;
        voiceChat.synchronize();
    },
    stop() {
        const pending = this.pendingConnection;
        this.pendingConnection = this.pendingReadiness = null;
        if (pending) {
            clearTimeout(pending.timerId);
            pending.attempt.close();
        }
        this.isSearching = false;
        this.searchToken = null;
        if (presence.searchCriteria) {
            presence.searchCriteria = null;
            presence.publishPresence();
        }
    }
};
export { matchmaking };
