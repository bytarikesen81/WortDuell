export const DEFAULT_LANGUAGE_MODE = 'TR-DE';

// The published direction token "tr" means a prompt in the non-German language.
export const DIRECTION = Object.freeze({ FROM_GERMAN: 'de', TO_GERMAN: 'tr', MIXED: 'mix' });

export const LANGUAGE_MODES = Object.freeze({
    'TR-DE': Object.freeze({
        languages: Object.freeze(['tr', 'de']),
        uiLanguage: 'tr',
        recognitionLocale: 'tr-TR',
        vocabulary: Object.freeze({ root: '', answerField: 'tr', alternatives: 'turkish' })
    }),
    'EN-DE': Object.freeze({
        languages: Object.freeze(['en', 'de']),
        uiLanguage: 'en',
        recognitionLocale: 'en-US',
        vocabulary: Object.freeze({ root: 'en-de/', answerField: 'en', alternatives: 'english' })
    })
});

export let activeLanguageMode = DEFAULT_LANGUAGE_MODE;
export let isLanguageModeLocked = false;

export function setLanguageModeLocked(isLocked) {
    isLanguageModeLocked = isLocked;
}

export function getTranslationLanguage() {
    return LANGUAGE_MODES[activeLanguageMode].languages[0];
}

export function getQuestionLanguage(direction, isGermanExercise = false) {
    return isGermanExercise || direction === DIRECTION.FROM_GERMAN ? 'de' : getTranslationLanguage();
}

export function getAnswerLanguage(direction) {
    return direction === DIRECTION.FROM_GERMAN ? getTranslationLanguage() : 'de';
}

export function setLanguageMode(mode) {
    if (isLanguageModeLocked) return activeLanguageMode;
    activeLanguageMode = Object.hasOwn(LANGUAGE_MODES, mode) ? mode : DEFAULT_LANGUAGE_MODE;
    return activeLanguageMode;
}
