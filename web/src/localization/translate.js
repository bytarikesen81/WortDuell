import { DEFAULT_LANGUAGE_MODE, LANGUAGE_MODES, activeLanguageMode } from './language-modes.js';
export { setLanguageMode } from './language-modes.js';
import turkish from './catalogs/tr.js';
import english from './catalogs/en.js';

const CATALOGS = Object.freeze({ tr: turkish, en: english });
const DEFAULT_CATALOG = CATALOGS[LANGUAGE_MODES[DEFAULT_LANGUAGE_MODE].uiLanguage];

export function translate(key, mode = activeLanguageMode, parameters = {}) {
    const activeMode = Object.hasOwn(LANGUAGE_MODES, mode) ? mode : DEFAULT_LANGUAGE_MODE;
    const catalog = CATALOGS[LANGUAGE_MODES[activeMode].uiLanguage];
    const template = Object.hasOwn(catalog, key) ? catalog[key] : DEFAULT_CATALOG[key];
    if (typeof template !== 'string')
        return key;
    if (!template.includes('{'))
        return template;
    return template.replace(/\{(\w+)\}/g, (placeholder, name) =>
        Object.hasOwn(parameters, name) ? String(parameters[name]) : placeholder);
}
