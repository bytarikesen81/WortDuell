import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LANGUAGE_MODE, setLanguageMode } from '../../../src/localization/language-modes.js';
import { loadVocabulary } from '../../../src/model/vocab/vocabulary-adapter.js';
import { CATEGORY } from '../../../src/model/vocab/category-ids.js';
import { translate } from '../../../src/localization/translate.js';

function createFiles(root, field, language, topic, questionCategory, translation) {
    return new Map([
        [root + 'vocabulary/levels', [{ lv: 'A1', de: ['das Brot'], [field]: [translation] }]],
        [root + 'vocabulary/topics', [{ lv: topic, de: ['das Brot'], [field]: [translation] }]],
        [root + 'questions/questions', [
            { lv: questionCategory, q: 'groß', de: ['klein'], [field]: [translation], not: '' }
        ]],
        [root + 'alternatives/' + language, { 'das Brot': [translation] }],
        [root + 'alternatives/german', { [translation]: ['das Brot'] }],
        [root + 'alternatives/questions', { [questionCategory]: { groß: ['winzig'] } }]
    ]);
}

test('Both modes read only their own files and normalize the same record structure', async context => {
    context.after(() => setLanguageMode(DEFAULT_LANGUAGE_MODE));
    for (const [mode, files, translation] of [
        ['TR-DE', createFiles('', 'tr', 'turkish', 'Yemekler', 'Zıt anlam', 'ekmek'), 'ekmek'],
        ['EN-DE', createFiles('en-de/', 'en', 'english', 'food', 'antonyms', 'bread'), 'bread']
    ]) {
        setLanguageMode(mode);
        const vocabulary = await loadVocabulary(undefined, async path => {
            assert.ok(files.has(path), path);
            const data = files.get(path);
            files.delete(path);
            return data;
        });
        assert.equal(files.size, 0);
        const answers = { germanAnswers: ['das Brot'], translationAnswers: [translation] };
        assert.deepEqual(vocabulary.levels, [{ category: CATEGORY.A1, ...answers }]);
        assert.deepEqual(vocabulary.topics, [{ category: CATEGORY.FOOD, ...answers }]);
        assert.deepEqual(vocabulary.questions, [{
            category: CATEGORY.ANTONYMS, question: 'groß', germanAnswers: ['klein'],
            translationAnswers: [translation], note: '', additionalAnswers: ['winzig']
        }]);
        assert.deepEqual(vocabulary.translationAlternatives.get('das Brot'), [translation]);
        assert.deepEqual(vocabulary.germanAlternatives.get(translation), ['das Brot']);
        assert.equal(translate(CATEGORY.FOOD), mode === 'TR-DE' ? 'Yemekler' : 'Food');
    }
});

test('A mismatched answer field never silently loads another language', async () => {
    const files = createFiles('en-de/', 'tr', 'english', 'food', 'antonyms', 'ekmek');
    await assert.rejects(loadVocabulary('EN-DE', path => files.get(path)), /expected de and en/);
    await assert.rejects(loadVocabulary('unknown', () => []), /Unsupported vocabulary mode/);
});
