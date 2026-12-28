import { activeLanguageMode, setLanguageModeLocked } from '../../localization/language-modes.js';

// A room and its game share one immutable pair, including rematches and reconnects.
let roomState = null;
let gameState = null;
function bindLanguagePair(state) {
    if (!state) return null;
    if (Object.hasOwn(state, 'languagePair') && state.languagePair !== activeLanguageMode)
        throw new Error('Session language pair mismatch');
    Object.defineProperty(state, 'languagePair', {
        value: activeLanguageMode, enumerable: true, writable: false, configurable: false
    });
    return state;
}
const session = {
    allowSpokenPass: false,
    localPlayerIndex: 'both',
    startGeneration: 0,
    requestedConfig: { category: null, direction: 'de' },
    get roomState() { return roomState; },
    set roomState(value) {
        roomState = bindLanguagePair(value);
        setLanguageModeLocked(!!(roomState || gameState));
    },
    get gameState() { return gameState; },
    set gameState(value) {
        gameState = bindLanguagePair(value);
        setLanguageModeLocked(!!(roomState || gameState));
    }
};
const canSubmitAnswer = () => session.gameState && session.gameState.phase === "playing" && !session.gameState.answerReveal && (session.localPlayerIndex === "both" || session.localPlayerIndex === session.gameState.activePlayerIndex);
export { session, canSubmitAnswer };
