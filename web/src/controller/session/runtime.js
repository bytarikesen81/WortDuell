// One active session per tab. Keep the host engine private to the game controller.
const session = { allowSpokenPass: false, gameState: null, localPlayerIndex: 'both', roomState: null, startGeneration: 0, requestedConfig: { category: null, direction: 'de' } };
const canSubmitAnswer = () => session.gameState && session.gameState.phase === "playing" && !session.gameState.answerReveal && (session.localPlayerIndex === "both" || session.localPlayerIndex === session.gameState.activePlayerIndex);
export { session, canSubmitAnswer };
