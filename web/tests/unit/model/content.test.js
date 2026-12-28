import test from 'node:test';
import assert from 'node:assert/strict';
import { VOCABULARY_RECORDS, TRANSLATION_ALTERNATIVES, GERMAN_ALTERNATIVES } from '../../../src/model/vocab/vocabulary.js';
import { QUESTION_RECORDS } from '../../../src/model/vocab/questions.js';
import { getCategoryPool, CATEGORY_NAMES } from '../../../src/model/vocab/categories.js';
import { validateAnswer, isPassCommand } from '../../../src/model/validation/validator.js';
test("Vocabulary records and categories are complete", () => {
    assert.equal(VOCABULARY_RECORDS.length, 1820);
    assert.equal(QUESTION_RECORDS.length, 311);
    assert.equal(CATEGORY_NAMES.length, 15);
    assert.equal(new Set(VOCABULARY_RECORDS.map(record => record.germanAnswers[0])).size, 1704);
    for (const key of CATEGORY_NAMES)
        assert.ok(getCategoryPool(key).length > 0);
    assert.ok(TRANSLATION_ALTERNATIVES.size && GERMAN_ALTERNATIVES.size && QUESTION_RECORDS.some(record => record.additionalAnswers));
});
test("Mixed pools deduplicate primary German expressions", () => {
    const rows = getCategoryPool('A1+A2+B1+Yemekler');
    assert.equal(rows.length, new Set(rows.map(record => record.germanAnswers[0])).size);
});
test("Article requirement, typed answers, and translation direction", () => {
    const record = VOCABULARY_RECORDS.find(record => record.germanAnswers[0] === 'der Dienstag');
    assert.ok(validateAnswer('SALI', record, 'de', false, false));
    assert.ok(validateAnswer('Dienstag', record, 'tr', false, false));
    assert.ok(!validateAnswer('Dienstag', record, 'tr', true, false));
    assert.ok(validateAnswer('der Dienstag', record, 'tr', true, false));
    assert.ok(!validateAnswer('unrelated', record, 'tr', false, false));
});
test("Pass commands and repeated spoken pass variants", () => {
    assert.ok(isPassCommand(['pas geç']));
    assert.ok(isPassCommand(['pass pass']));
    assert.ok(!isPassCommand(['was']));
});
test("Answers are accepted for all four question categories", () => {
    for (const key of new Set(QUESTION_RECORDS.map(record => record.category))) {
        const record = QUESTION_RECORDS.find(entry => entry.category === key);
        assert.ok(validateAnswer(record.germanAnswers[0], record, 'tr', false, false), key);
    }
});
