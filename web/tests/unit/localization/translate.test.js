import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LANGUAGE_MODE, LANGUAGE_MODES } from '../../../src/localization/language-modes.js';
import { setLanguageMode, translate } from '../../../src/localization/translate.js';
import turkish from '../../../src/localization/catalogs/tr.js';
import english from '../../../src/localization/catalogs/en.js';

test('Both modes include German and select the corresponding UI language', () => {
    assert.equal(DEFAULT_LANGUAGE_MODE, 'TR-DE');
    assert.deepEqual(LANGUAGE_MODES['TR-DE'].languages, ['tr', 'de']);
    assert.deepEqual(LANGUAGE_MODES['EN-DE'].languages, ['en', 'de']);
    assert.equal(translate('settings'), 'Ayarlar');
    assert.equal(translate('settings', 'EN-DE'), 'Settings');
});

test('Unknown modes use the default and missing keys remain visible', () => {
    assert.equal(translate('settings', 'unknown'), translate('settings'));
    assert.equal(translate('missing', 'EN-DE'), 'missing');
    assert.equal(translate('constructor'), 'constructor');
});

test('Both catalogs provide the same keys and named parameters', () => {
    assert.deepEqual(Object.keys(english), Object.keys(turkish));
    for (const [key, message] of Object.entries(turkish)) {
        const placeholders = value => (value.match(/\{\w+\}/g) || []).sort();
        assert.deepEqual(placeholders(english[key]), placeholders(message), key);
    }
});

test('Dynamic messages use the active mode and preserve literal player text', context => {
    context.after(() => setLanguageMode(DEFAULT_LANGUAGE_MODE));
    setLanguageMode('EN-DE');
    const name = 'Sohbet {count} $&';
    assert.equal(translate('winner', undefined, { name }), name + ' won!');
    assert.equal(translate('winner', 'TR-DE', { name }), name + ' kazandı!');
    assert.equal(translate('correctCount', undefined, { count: 0 }), 'Correct: 0');
    assert.equal(translate('chat'), 'Chat');
});
