import { LANGUAGE_MODES } from '../localization/language-modes.js';
import { translate } from '../localization/translate.js';
import { initializeLocalization } from '../view/ui/initialize-localization.js';

let preference;
try {
    preference = localStorage.getItem('wd-language-mode');
} catch {
    // Storage may be unavailable in private browsing.
}
initializeLocalization(Object.hasOwn(LANGUAGE_MODES, preference) ? preference : 'EN-DE');
import('./start.js').catch(error => {
    console.error(error);
    document.getElementById('statusMessage').textContent = translate('loadFailed');
});
