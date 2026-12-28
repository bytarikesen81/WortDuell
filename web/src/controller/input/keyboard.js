import { translate } from '../../localization/translate.js';
import { getElement, createElement } from "../../view/ui/renderer.js";
import { session, canSubmitAnswer } from "../session/runtime.js";
import { submitPlayerAnswer } from "../game/answer-controller.js";
import { showRecognitionFeedback } from "../../view/ui/screens/game.js";
import { connection } from "../network/peer.js";
import { passQuestion } from "../game/game-controller.js";
function bindKeyboardInput() {
    getElement("answerForm").onsubmit = event => {
        event.preventDefault();
        const answerText = getElement("answerInput").value.trim(), questionId = session.gameState && session.gameState.questionId;
        if (!answerText || !canSubmitAnswer())
            return;
        submitPlayerAnswer(questionId, [answerText], true, true);
        setTimeout(() => {
            if (session.gameState && session.gameState.questionId === questionId && session.gameState.phase === "playing") {
                showRecognitionFeedback(translate('retryAnswer', undefined, { answer: answerText }));
                getElement("answerForm").classList.remove("invalid-answer");
                void getElement("answerForm").offsetWidth;
                getElement("answerForm").classList.add("invalid-answer");
                getElement("answerInput").select();
            }
        }, session.localPlayerIndex === 1 ? 400 : 0);
    };
    getElement("passButton").onclick = () => {
        if (!canSubmitAnswer())
            return;
        session.localPlayerIndex === 1 ? connection.send({ type: "pass", questionId: session.gameState.questionId }) : passQuestion(session.gameState.activePlayerIndex, session.gameState.questionId);
    };
    for (const character of "äöüß") {
        const button = createElement("button", character, "compact-button");
        button.type = "button";
        button.onclick = () => {
            const input = getElement("answerInput");
            input.setRangeText(character, input.selectionStart, input.selectionEnd, "end");
            input.focus();
        };
        getElement("specialCharacters").append(button);
    }
}
export { bindKeyboardInput };
