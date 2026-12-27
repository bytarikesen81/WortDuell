function createRoom(playerNames, mode, code, options) {
    return { mode, code: code || "", playerNames, wins: playerNames.map(() => 0),
        gameConfig: { category: options.category, direction: options.direction, durationSeconds: 45, requireArticle: false } };
}
export { createRoom };
