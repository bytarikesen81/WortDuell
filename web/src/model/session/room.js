import { activeLanguageMode } from '../../localization/language-modes.js';
function createRoom(playerNames, mode, code, options) {
    return { languagePair: activeLanguageMode, mode, code: code || "", playerNames, wins: playerNames.map(() => 0),
        gameConfig: { category: options.category, direction: options.direction, durationSeconds: 45, requireArticle: false } };
}
export { createRoom };
