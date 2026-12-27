import { canSubmitAnswer, session } from "../session/runtime.js";
import { connection } from "../network/peer.js";
import { submitAnswer } from "./game-controller.js";
function submitPlayerAnswer(questionId, answerTexts, isFinal, allowPass, isSpeechInput) {
    if (!canSubmitAnswer())
        return;
    if (session.localPlayerIndex === 1)
        connection.send({ type: "answer", questionId, answerTexts: answerTexts.slice(0, 5), isFinal, allowPass, isSpeechInput });
    else
        submitAnswer(session.gameState.activePlayerIndex, questionId, answerTexts, isFinal, allowPass, isSpeechInput);
}
export { submitPlayerAnswer };
