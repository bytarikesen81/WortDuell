function createInitialGameState(playerNames, mode, gameConfig) {
    return {
        mode,
        phase: "countdown",
        playerNames,
        remainingTimeMs: playerNames.map(() => gameConfig.durationSeconds * 1000),
        activePlayerIndex: playerNames.length > 1 ? Math.random() * 2 | 0 : 0,
        scores: playerNames.map(() => 0),
        lastAnswer: null,
        question: null,
        questionId: 0,
        countdownMs: 3000,
        category: gameConfig.category,
        durationSeconds: gameConfig.durationSeconds,
        direction: gameConfig.direction,
        requireArticle: gameConfig.requireArticle
    };
}
export { createInitialGameState };
