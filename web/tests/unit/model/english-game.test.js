import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { setLanguageMode, getQuestionLanguage, getAnswerLanguage } from '../../../src/localization/language-modes.js';
import { normalizeText } from '../../../src/model/validation/normalizer.js';

const files = {
    'vocabulary/levels': [{ lv: 'A1', de: ['das Brot'], en: ['bread', 'loaf'] }],
    'vocabulary/topics': [],
    'questions/questions': [{ lv: 'conjunctions', q: 'Ich bleibe, ___ es regnet.', de: ['weil'], en: ['because'] }],
    'alternatives/english': { 'das Brot': ['bread roll'] },
    'alternatives/german': { bread: ['das Gebäck'] },
    'alternatives/questions': {}
};

// Load the normal application modules against a small in-memory EN-DE dataset.
setLanguageMode('EN-DE');
globalThis.window = globalThis;
const originalReadFile = fs.readFile;
fs.readFile = async (url, ...options) => {
    if (!url.pathname?.includes('/data/'))
        return originalReadFile(url, ...options);
    const path = url.pathname.split('/data/en-de/')[1]?.replace(/\.json$/, '');
    assert.ok(Object.hasOwn(files, path), String(url));
    return JSON.stringify(files[path]);
};
syncBuiltinESMExports();
let createEngine, validateAnswer, isPassCommand, getRecognitionLanguage, speechRecognition, record;
try {
    ({ createEngine } = await import('../../../src/model/game/engine.js'));
    ({ validateAnswer, isPassCommand } = await import('../../../src/model/validation/validator.js'));
    ({ getRecognitionLanguage, speechRecognition } = await import('../../../src/controller/audio/recognition.js'));
    const { VOCABULARY_RECORDS } = await import('../../../src/model/vocab/vocabulary.js');
    record = VOCABULARY_RECORDS[0];
} finally {
    fs.readFile = originalReadFile;
    syncBuiltinESMExports();
}

function start(direction, category = 'A1') {
    const engine = createEngine(['A'], 'solo', { direction, category, durationSeconds: 30, requireArticle: true });
    engine.advance(3000);
    return engine;
}

test('English normalization and speech validation do not apply Turkish phonetic substitutions', () => {
    assert.equal(normalizeText('DON’T, ice-cream!', 'en'), 'dont ice cream');
    assert.equal(normalizeText('I', 'en'), 'i');
    assert.equal(normalizeText('ı', 'en'), '');
    assert.equal(normalizeText('I', 'tr'), 'i');
    assert.equal(normalizeText('Größe', 'de'), 'groesse');
    assert.ok(validateAnswer('A BREAD ROLL!', record, 'de', false, true));
    assert.ok(!validateAnswer('preat', record, 'de', false, true));
    assert.ok(!validateAnswer('breadwinner', record, 'de', false, false));
    assert.ok(validateAnswer('das Gebaeck', record, 'tr', true, false));
    assert.ok(!validateAnswer('Brot', record, 'tr', true, false));
    assert.ok(validateAnswer('Brot', record, 'tr', false, false));
});

test('Both directions and mixed play use the expected prompt and answer languages', context => {
    const fromGerman = start('de');
    assert.equal(fromGerman.state.question.text, 'das Brot');
    fromGerman.submitAnswer(0, 1, ['bread'], true, true, false);
    assert.equal(fromGerman.state.scores[0], 1);
    assert.equal(fromGerman.state.lastAnswer.translationAnswers, 'bread, loaf');
    const toGerman = start('tr');
    assert.equal(toGerman.state.question.text, 'bread');
    toGerman.submitAnswer(0, 1, ['das Brot'], true, true, true);
    assert.equal(toGerman.state.scores[0], 1);

    let random = 0;
    context.mock.method(Math, 'random', () => random);
    const mixed = start('mix');
    assert.equal(getQuestionLanguage(mixed.state.question.direction), 'de');
    assert.equal(getAnswerLanguage(mixed.state.question.direction), 'en');
    mixed.submitAnswer(0, 1, ['skip'], true, false, true);
    assert.ok(!mixed.state.answerReveal);
    mixed.submitAnswer(0, 1, ['skip'], true, true, true);
    assert.equal(mixed.state.answerReveal.text, 'bread, loaf');
    random = .9;
    mixed.advance(3000);
    assert.equal(getQuestionLanguage(mixed.state.question.direction), 'en');
    assert.equal(getAnswerLanguage(mixed.state.question.direction), 'de');
    mixed.submitAnswer(0, 2, ['weiter'], true, true, true);
    assert.equal(mixed.state.answerReveal.text, 'das Brot');
    mixed.advance(27000);
    assert.equal(mixed.state.finalAnswer, 'das Brot');
});

test('German exercises keep German prompts and answers with an English hint', () => {
    const engine = start('mix', 'conjunctions');
    const question = engine.state.question;
    assert.equal(getQuestionLanguage(question.direction, true), 'de');
    assert.equal(getAnswerLanguage(question.direction), 'de');
    assert.equal(question.translationAnswers, 'because');
    engine.submitAnswer(0, 1, ['weill'], true, true, true);
    assert.equal(engine.state.scores[0], 1);
    engine.passQuestion(0, 2);
    assert.equal(engine.state.answerReveal.text, 'weil');
    assert.equal(engine.state.answerReveal.description, 'because');
});

test('Recognition locale follows each question, including changes within mixed play', context => {
    class TestRecognizer {
        start() { this.onstart(); }
        abort() { this.onend(); }
    }
    const originalConstructor = speechRecognition.RecognitionConstructor;
    context.after(() => {
        speechRecognition.pauseRecognition();
        speechRecognition.stop();
        speechRecognition.isEnabled = false;
        speechRecognition.testCallback = null;
        speechRecognition.RecognitionConstructor = originalConstructor;
        setLanguageMode('EN-DE');
    });
    speechRecognition.RecognitionConstructor = TestRecognizer;
    speechRecognition.isEnabled = true;
    speechRecognition.testCallback = () => {};
    const pending = [];
    context.mock.method(globalThis, 'setTimeout', (callback, delay) => {
        if (delay === 150) pending.push(callback);
        return 0;
    });
    for (const [mode, locale] of [['TR-DE', 'tr-TR'], ['EN-DE', 'en-US']]) {
        setLanguageMode(mode);
        assert.equal(getRecognitionLanguage('mix'), locale);
        for (const [direction, expected] of [['de', locale], ['tr', 'de-DE'], ['de', locale]]) {
            speechRecognition.listenForQuestion(getRecognitionLanguage(direction), 1);
            while (pending.length) pending.shift()();
            assert.equal(speechRecognition.language, expected);
            assert.equal(speechRecognition.recognizer.lang, expected);
            const result = [{ transcript: 'Ö' }];
            speechRecognition.recognizer.onresult({ resultIndex: 0, results: [result] });
            assert.deepEqual(speechRecognition.processedResults.words, [expected === 'de-DE' ? 'oe' : 'o']);
        }
    }
    assert.ok(isPassCommand(['pass'], 'en'));
    assert.ok(isPassCommand(['skip'], 'en'));
    assert.ok(!isPassCommand(['pas geç'], 'en'));
    assert.ok(isPassCommand(['weiter'], 'de'));
    assert.ok(!isPassCommand(['skip'], 'de'));
});
