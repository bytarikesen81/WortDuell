import { translate } from '../../localization/translate.js';
import { loadExternalScript } from "./loader.js";
import { joinDialog, showOpponentDisconnectedDialog } from "../../view/ui/components/dialogs.js";
import { messageRelay } from "./relay.js";
import { microphoneMonitor, voiceChat } from "../audio/voice.js";
import { audioRelay } from "../audio/relay.js";
import { getElement, screenState } from "../../view/ui/renderer.js";
import { goHome } from "../game/game-controller.js";
import { chatController } from "../session/chat-controller.js";
import { showNotification } from "../../view/ui/components/notifications.js";
import { session } from "../session/runtime.js";
import { renderResultsScreen } from "../../view/ui/screens/results.js";
import { stopClock } from "../game/timer-controller.js";
import { speechRecognition } from "../audio/recognition.js";
import { openMatchmakingScreen } from "../../view/ui/screens/selection.js";
import { showRoom } from "../session/room-controller.js";
import { adaptConnection, isCompatiblePacket } from './protocol.js';
const rejectFullRoom = channel => {
    if (channel.open)
        channel.send({ type: "full" });
    setTimeout(() => channel.close(), 500);
};
function rejectLanguageMismatch(channel) {
    if (channel.open)
        channel.send({ type: 'languageMismatch' });
    setTimeout(() => channel.close(), 500);
    showNotification(translate('languageMismatch'));
}
const connection = {
    role: null,
    peer: null,
    channel: null,
    name: "",
    code: "",
    microphoneStream: null,
    mediaCalls: [],
    send(message) {
        const channel = this.channel;
        if (!channel || !channel.open)
            return;
        // Throttle fallback timer snapshots to four per second; send question and turn changes immediately.
        if (channel.isRelayed && message.type === "state") {
            const gameState = message.gameState, stateSignature = [gameState.phase, gameState.questionId, gameState.activePlayerIndex, !!gameState.answerReveal, gameState.scores].join(), currentTime = Date.now();
            if (stateSignature === channel.lastStateSignature && currentTime - channel.lastStateSentAt < 250)
                return;
            channel.lastStateSignature = stateSignature;
            channel.lastStateSentAt = currentTime;
        }
        channel.send(message);
    },
    async load() {
        if (window.Peer)
            return;
        await loadExternalScript("peerjs@1.5.4/dist/peerjs.min.js");
    },
    close() {
        const peer = this.peer;
        this.role = this.peer = this.channel = null;
        this.closeAudioConnections();
        joinDialog.close();
        messageRelay.reset();
        if (peer)
            peer.destroy();
    },
    // Close all media calls and release microphone tracks.
    closeAudioConnections() {
        this.mediaCalls.forEach(channel => channel.close());
        this.mediaCalls = [];
        if (this.microphoneStream)
            this.microphoneStream.getTracks().forEach(track => track.stop());
        this.microphoneStream = null;
        microphoneMonitor.stopMonitoring();
        audioRelay.closeAudioRelay();
        getElement("opponentAudio").srcObject = null;
    },
    handleConnectionError(error) {
        goHome({ "peer-unavailable": translate('roomUnavailable'), "unavailable-id": translate('codeTaken') }[error && error.type] || translate('connectionError'));
    },
    // Transport close events may not arrive after a network interruption; use a heartbeat timeout.
    monitorHeartbeat(channel) {
        let miss = -1, last = Date.now();
        channel.on("data", message => { if (!isCompatiblePacket(message)) return;
        if (message.type === "ping")
            miss = 0;
        else if (miss > 0)
            miss = 0; });
        const intervalId = setInterval(() => {
            if (this.channel !== channel)
                return clearInterval(intervalId);
            const currentTime = Date.now();
            if (currentTime - last > 5000 && miss > 0)
                miss = 0;
            last = currentTime; // Do not blame the opponent when the local device has just resumed from sleep.
            if (channel.open)
                channel.send({ type: "ping" });
            if (miss >= 0 && ++miss > 6) {
                clearInterval(intervalId);
                channel.close();
                if (this.channel === channel)
                    channel.emit("close");
            }
        }, 2000);
    },
    attachConnection(channel) {
        adaptConnection(channel);
        this.channel = channel;
        joinDialog.close();
        this.monitorHeartbeat(channel);
        chatController.resetChat();
        setTimeout(() => { if (this.channel === channel)
            this.send({ type: "chatCapability" }); }, 1000);
        if (channel.isRelayed) {
            channel.on("data", message => { if (isCompatiblePacket(message) && message.type === "audio" && this.channel === channel)
                audioRelay.receiveAudioPacket(message); });
            if (audioRelay.isSupported())
                audioRelay.initializePlayback();
            else
                setTimeout(() => {
                    if (this.channel === channel && (voiceChat.canHearOpponent || voiceChat.shouldTransmitAudio))
                        showNotification(translate('voiceUnsupported'));
                }, 1500);
        }
        channel.on("close", () => {
            if (this.channel !== channel)
                return;
            const opponentName = (session.roomState && session.roomState.playerNames[1 - session.localPlayerIndex]) || (session.gameState && session.gameState.playerNames[1 - session.localPlayerIndex]) || translate('yourOpponent');
            if (session.roomState && session.roomState.mode === "random") {
                if (session.gameState && session.gameState.phase === "ended") {
                    session.startGeneration++;
                    this.close();
                    session.roomState.disconnectedPlayerName = opponentName;
                    renderResultsScreen();
                    showOpponentDisconnectedDialog(opponentName, translate('findRematch'));
                    return;
                }
                session.startGeneration++;
                stopClock();
                speechRecognition.stop();
                this.close();
                session.gameState = null;
                session.roomState = null;
                screenState.renderedPhase = "";
                screenState.renderedQuestionId = -1;
                openMatchmakingScreen();
                showOpponentDisconnectedDialog(opponentName, translate('matchInterrupted'));
                return;
            }
            if (this.role !== "host" || !session.roomState) {
                const hadRoom = !!session.roomState, message = hadRoom ? translate('roomClosedBy', undefined, { name: opponentName }) : translate('roomClosed');
                goHome(message);
                if (hadRoom)
                    showOpponentDisconnectedDialog(opponentName, translate('createNewRoom'));
                else
                    showNotification(message);
                return;
            }
            this.channel = null;
            this.closeAudioConnections();
            session.startGeneration++;
            session.roomState.playerNames[1] = null;
            session.roomState.selectedBy = null;
            session.roomState.departedPlayerName = opponentName;
            session.roomState.wins = [0, 0];
            showRoom();
            showOpponentDisconnectedDialog(opponentName, translate('roomOpen'));
        });
    },
    handleMediaCall(call) {
        if (call.metadata && call.metadata.k === "cam")
            return call.close(); // Reject camera calls from older versions; this application has no camera feature.
        call.answer();
        this.mediaCalls.push(call);
        call.on("stream", stream => {
            const audioElement = getElement("opponentAudio");
            audioElement.srcObject = stream;
            audioElement.muted = !voiceChat.canHearOpponent;
            audioElement.play().catch(() => { });
        });
    }
};
// Try the direct connection first, then race the fallback after three seconds.
function establishConnection(peerId, onConnected) {
    let hasConnected = false, relayChannel = null;
    const directChannel = adaptConnection(connection.peer.connect(peerId, { reliable: true }));
    const acceptChannel = channel => {
        if (hasConnected)
            return channel.close();
        hasConnected = true;
        clearTimeout(intervalId);
        if (channel !== directChannel && directChannel)
            directChannel.close();
        else if (relayChannel && channel !== relayChannel)
            relayChannel.close();
        onConnected(channel);
    };
    const tryRelay = () => {
        if (hasConnected || relayChannel)
            return;
        relayChannel = adaptConnection(messageRelay.openConnection(peerId, connection.peer.id || ""));
        relayChannel.on("open", () => acceptChannel(relayChannel));
    }, intervalId = setTimeout(tryRelay, 3000);
    if (directChannel)
        directChannel.on("open", () => acceptChannel(directChannel));
    return { tryRelay, close() {
            if (hasConnected)
                return;
            hasConnected = true;
            clearTimeout(intervalId);
            if (directChannel)
                directChannel.close();
            if (relayChannel)
                relayChannel.close();
        } };
}
// Reconnect a waiting peer after signaling disconnects, including background-tab interruptions.
const enablePeerReconnect = peer => peer.on("disconnected", () => setTimeout(() => { if (connection.peer === peer && peer.disconnected && !peer.destroyed)
    peer.reconnect(); }, 1500));
export { rejectFullRoom, rejectLanguageMismatch, connection, establishConnection, enablePeerReconnect };
