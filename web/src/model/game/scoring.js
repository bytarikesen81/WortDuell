function scoreAnswer(gameState) {
    gameState.scores[gameState.activePlayerIndex]++;
    if (gameState.playerNames.length > 1)
        gameState.activePlayerIndex = 1 - gameState.activePlayerIndex;
}
function getWinnerIndex(gameState) {
    return gameState.playerNames.length > 1 ? 1 - gameState.activePlayerIndex : null;
}
export { scoreAnswer, getWinnerIndex };
