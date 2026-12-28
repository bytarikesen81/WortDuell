import { activeLanguageMode, LANGUAGE_MODES, setLanguageMode } from '../../localization/language-modes.js';
import { translate } from '../../localization/translate.js';

const LOCALIZED_ATTRIBUTES = ['title', 'placeholder', 'aria-label', 'content'];

export function initializeLocalization(mode = activeLanguageMode) {
    setLanguageMode(mode);
    document.documentElement.lang = LANGUAGE_MODES[activeLanguageMode].uiLanguage;
    document.getElementById('languageMode')?.setAttribute('aria-checked', String(activeLanguageMode === 'EN-DE'));

    for (const element of document.querySelectorAll('[data-i18n]')) {
        element.textContent = translate(element.dataset.i18n);
    }
    for (const attribute of LOCALIZED_ATTRIBUTES) {
        const marker = `data-i18n-${attribute}`;
        for (const element of document.querySelectorAll(`[${marker}]`)) {
            element.setAttribute(attribute, translate(element.getAttribute(marker)));
        }
    }
}
