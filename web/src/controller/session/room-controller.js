import { translate } from '../../localization/translate.js';
import { session } from "./runtime.js";
import { createRoom } from "../../model/session/room.js";
import { stopClock } from "../game/timer-controller.js";
import { screenState, getElement } from "../../view/ui/renderer.js";
import { speechRecognition, IS_MOBILE_DEVICE } from "../audio/recognition.js";
import { renderRoomScreen, lobby } from "../../view/ui/screens/lobby.js";
import { connection, enablePeerReconnect, rejectFullRoom, rejectLanguageMismatch, establishConnection } from "../network/peer.js";
import { voiceChat } from "../audio/voice.js";
import { toggleCategory } from "../../model/vocab/categories.js";
import { handleGuestMessage, handleHostMessage } from "./match-controller.js";
import { sanitizePlayerName } from "../../model/session/player.js";
import { showNotification } from "../../view/ui/components/notifications.js";
import { messageRelay } from "../network/relay.js";
import { presence } from "../network/presence.js";
import { goHome } from "../game/game-controller.js";
import { adaptConnection, isCompatiblePacket } from '../network/protocol.js';
function openRoom(playerNames, mode, code) {
    session.roomState = createRoom(playerNames, mode, code, session.requestedConfig);
    session.requestedConfig = { category: null, direction: "de" };
    showRoom();
}
function showRoom() {
    stopClock();
    session.gameState = null;
    screenState.renderedPhase = "";
    screenState.renderedQuestionId = -1;
    if (location.protocol !== "file:")
        speechRecognition.stop();
    else
        speechRecognition.pauseRecognition();
    renderRoomScreen();
    if (connection.role === "host")
        connection.send({ type: "room", roomState: session.roomState });
    if (IS_MOBILE_DEVICE)
        voiceChat.synchronize();
}
// Both players can change categories, direction, and duration; the host owns the settings.
function updateRoomConfig(options, playerIndex = 0) {
    if (!session.roomState || Object.hasOwn(options, 'languagePair'))
        return;
    if (session.localPlayerIndex === 1)
        return connection.send({ type: "config", options });
    if (options.toggleCategory)
        options = { category: toggleCategory(session.roomState.gameConfig.category, options.toggleCategory) };
    // Clear category selections when the translation direction changes.
    if (options.direction && options.direction !== session.roomState.gameConfig.direction && !("category" in options))
        options = { ...options, category: null };
    Object.assign(session.roomState.gameConfig, options);
    if (connection.role === "host" && "category" in options)
        session.roomState.selectedBy = options.category ? session.roomState.playerNames[playerIndex] : null;
    renderRoomScreen();
    if (connection.role === "host")
        connection.send({ type: "room", roomState: session.roomState });
}
const getRoomPeerId = channel => "wortduell-tr-de-" + channel;
const createRoomCode = () => Array.from({ length: 5 }, () => "ABCDEFGHJKLMNPRSTUVYZ"[Math.random() * 21 | 0]).join("");
async function hostRoom() {
    connection.close();
    voiceChat.canHearOpponent = voiceChat.shouldTransmitAudio = true;
    connection.name = getElement("onlinePlayerName").value.trim() || translate('playerOne');
    connection.code = createRoomCode();
    connection.role = "host";
    session.localPlayerIndex = 0;
    const code = connection.code;
    lobby(translate('creatingRoom'), "", speechRecognition.isEnabled ? translate('permissionNotice') : "", false);
    try {
        await Promise.all([connection.load(), speechRecognition.prepareRecognition("de")]);
    }
    catch (error) {
        return connection.handleConnectionError();
    }
    if (connection.role !== "host" || connection.code !== code)
        return;
    const peer = connection.peer = new Peer(getRoomPeerId(code));
    peer.on("open", () => { if (!session.roomState)
        openRoom([connection.name, null], "online", code); });
    peer.on("error", error => { if (connection.peer === peer && !connection.channel && !session.roomState)
        connection.handleConnectionError(error); });
    enablePeerReconnect(peer);
    peer.on("call", call => connection.channel && call.peer === connection.channel.peer ? connection.handleMediaCall(call) : call.close());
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
            if (connection.channel || !session.roomState)
                return rejectFullRoom(channel);
            connection.attachConnection(channel);
            session.roomState.playerNames[1] = sanitizePlayerName(message.name, translate('playerTwo'));
            session.roomState.departedPlayerName = null;
            showRoom();
            voiceChat.synchronize();
            showNotification(translate('joinedRoom', undefined, { name: session.roomState.playerNames[1] }));
        });
    };
    peer.on("connection", handleIncomingConnection);
    messageRelay.listenForConnections(getRoomPeerId(code), handleIncomingConnection);
}
async function joinRoom(code) {
    connection.close();
    voiceChat.canHearOpponent = voiceChat.shouldTransmitAudio = true;
    connection.name = getElement("onlinePlayerName").value.trim() || translate('playerTwo');
    connection.role = "guest";
    session.localPlayerIndex = 1;
    connection.code = code;
    lobby(translate('joiningRoom'), code, speechRecognition.isEnabled ? translate('permissionNotice') : translate('connecting'), false);
    try {
        await Promise.all([connection.load(), speechRecognition.prepareRecognition("de")]);
    }
    catch (error) {
        return connection.handleConnectionError();
    }
    if (connection.role !== "guest" || connection.code !== code)
        return;
    const peer = connection.peer = new Peer();
    let connectionAttempt = null;
    const handleUnavailable = error => { if (connection.peer === peer && !connection.channel)
        connection.handleConnectionError(error); }, timeoutId = setTimeout(handleUnavailable, 20000);
    // If signaling cannot find the host, also try the fallback before giving up.
    peer.on("error", error => {
        if (connection.peer !== peer || connection.channel)
            return;
        if (connectionAttempt && error.type === "peer-unavailable" && presence.isConnected) {
            connectionAttempt.tryRelay();
            setTimeout(() => handleUnavailable(error), 5000);
        }
        else
            handleUnavailable(error);
    });
    peer.on("call", call => connection.channel && call.peer === connection.channel.peer ? connection.handleMediaCall(call) : call.close());
    peer.on("open", () => {
        if (connectionAttempt || connection.peer !== peer)
            return;
        connectionAttempt = establishConnection(getRoomPeerId(code), channel => {
            if (connection.peer !== peer)
                return channel.close();
            channel.on("close", () => {
                if (connection.peer === peer && !connection.channel)
                    handleUnavailable();
            });
            channel.on("data", message => {
                if (!message)
                    return;
                if (connection.channel === channel)
                    return handleHostMessage(message);
                if (connection.peer !== peer || connection.channel)
                    return;
                const isCompatible = isCompatiblePacket(message);
                if (!isCompatible || message.type === "full") {
                    clearTimeout(timeoutId);
                    goHome(translate(isCompatible ? 'roomFull' : 'languageMismatch'));
                    channel.close();
                    return;
                }
                if (message.type !== "room" || !message.roomState?.gameConfig)
                    return;
                clearTimeout(timeoutId);
                connection.attachConnection(channel);
                handleHostMessage(message);
            });
            channel.send({ type: "hello", name: connection.name });
        });
    });
    enablePeerReconnect(peer);
}
async function copyInvite() {
    const isPublicUrl = location.protocol.startsWith("http") && !["localhost", "127.0.0.1"].includes(location.hostname);
    const inviteText = isPublicUrl ? location.origin + location.pathname + "?oda=" + connection.code : translate('inviteCode', undefined, { code: connection.code });
    try {
        await navigator.clipboard.writeText(inviteText);
        showNotification(translate('inviteCopied'));
    }
    catch (error) {
        showNotification(inviteText);
    }
}
export { openRoom, showRoom, updateRoomConfig, hostRoom, joinRoom, copyInvite };
