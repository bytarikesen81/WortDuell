// Count only the active player's time, including the answer reveal.
function advanceClock(gameState, elapsedMs) {
    if (gameState.phase === "countdown") {
        gameState.countdownMs -= elapsedMs;
        if (gameState.countdownMs <= 0) {
            gameState.phase = "playing";
            return 'next';
        }
    }
    else if (gameState.phase === "playing") {
        gameState.remainingTimeMs[gameState.activePlayerIndex] -= elapsedMs;
        if (gameState.remainingTimeMs[gameState.activePlayerIndex] <= 0)
            return 'finish';
        if (gameState.answerReveal && (gameState.answerReveal.remainingMs -= elapsedMs) <= 0) {
            gameState.answerReveal = null;
            return 'next';
        }
    }
}
export { advanceClock };
