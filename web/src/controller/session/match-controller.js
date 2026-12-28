import { isCompatiblePacket } from '../network/protocol.js';
import { translate } from '../../localization/translate.js';
import { submitAnswer, passQuestion, startMatch } from "../game/game-controller.js";
import { session } from "./runtime.js";
import { AVAILABLE_CATEGORY_IDS, isValidCategorySelection } from "../../model/vocab/categories.js";
import { updateRoomConfig, showRoom } from "./room-controller.js";
import { chatController } from "./chat-controller.js";
import { connection } from "../network/peer.js";
import { showNotification } from "../../view/ui/components/notifications.js";
import { voiceChat } from "../audio/voice.js";
import { renderGameScreen } from "../../view/ui/screens/game.js";
function handleGuestMessage(message) {
    if (!isCompatiblePacket(message))
        return showNotification(translate('languageMismatch'));
    if (message.type === "answer" && Array.isArray(message.answerTexts))
        submitAnswer(1, message.questionId, message.answerTexts.slice(0, 5).map(text => String(text).slice(0, 300)), !!message.isFinal, message.allowPass, message.isSpeechInput === true);
    else if (message.type === "pass")
        passQuestion(1, message.questionId);
    else if (message.type === "config" && !session.gameState && session.roomState && message.options && typeof message.options === "object") {
        const { category, toggleCategory, direction, durationSeconds, requireArticle } = message.options, options = {};
        if (AVAILABLE_CATEGORY_IDS.includes(toggleCategory))
            return updateRoomConfig({ toggleCategory }, 1);
        if (category === null || isValidCategorySelection(category))
            options.category = category;
        if (["de", "tr", "mix"].includes(direction))
            options.direction = direction;
        if ([30, 45, 60, 90].includes(durationSeconds))
            options.durationSeconds = durationSeconds;
        if (typeof requireArticle === "boolean")
            options.requireArticle = requireArticle;
        updateRoomConfig(options, 1);
    }
    else if (message.type === "rematch" || message.type === "room")
        handlePostGameAction(message.type, 1);
    else
        chatController.receiveMessage(message);
}
// After a match, rematch starts another game and room returns both players to category selection.
function handlePostGameAction(action, playerIndex) {
    if (session.localPlayerIndex === 1)
        return connection.send({ type: action });
    if (!session.gameState || session.gameState.phase !== "ended" || !session.roomState || session.roomState.disconnectedPlayerName)
        return;
    if (connection.role === "host") {
        const notice = translate(action === "rematch" ? 'rematchStarted' : 'backToCategories', undefined, {
            name: session.roomState.playerNames[playerIndex]
        });
        if (playerIndex)
            showNotification(notice);
        else
            connection.send({ type: "notification", text: notice });
    }
    if (action === "rematch")
        startMatch();
    else {
        session.roomState.selectedBy = null;
        showRoom();
    }
}
function handleHostMessage(message) {
    if (!isCompatiblePacket(message))
        return showNotification(translate('languageMismatch'));
    if (message.type === "room" && message.roomState?.gameConfig) {
        const first = !session.roomState;
        session.roomState = message.roomState;
        showRoom();
        if (first)
            voiceChat.synchronize();
    }
    else if (message.type === "state" && message.gameState && session.roomState) {
        session.gameState = message.gameState;
        renderGameScreen();
    }
    else if (message.type === "notification")
        showNotification(String(message.text).slice(0, 80));
    else
        chatController.receiveMessage(message);
}
export { handleGuestMessage, handlePostGameAction, handleHostMessage };
