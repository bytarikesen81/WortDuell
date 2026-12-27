import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../../../src/model/game/engine.js';
import { VOCABULARY_RECORDS } from '../../../src/model/vocab/vocabulary.js';
import { getWinnerIndex } from '../../../src/model/game/scoring.js';
const createTestEngine = (playerNames = ['A', 'B']) => createEngine(playerNames, playerNames.length === 1 ? 'solo' : 'local', { category: 'A1', direction: 'de', durationSeconds: 30, requireArticle: false });
const getCorrectTestAnswer = value => VOCABULARY_RECORDS.find(record => record.germanAnswers[0] === value.question.text).turkishAnswers[0];
test("The three-second countdown does not consume player time", () => {
    const engine = createTestEngine();
    engine.advance(2999);
    assert.equal(engine.state.question, null);
    engine.advance(1);
    assert.equal(engine.state.questionId, 1);
    assert.deepEqual(engine.state.remainingTimeMs, [30000, 30000]);
});
test("Correct answers switch turns and preserve independent clocks", () => {
    const engine = createTestEngine(), value = engine.state, index = value.activePlayerIndex;
    engine.advance(3000);
    engine.advance(90);
    engine.submitAnswer(index, 1, [getCorrectTestAnswer(value)], true, true, false);
    engine.advance(10);
    assert.equal(value.scores[index], 1);
    assert.equal(value.activePlayerIndex, 1 - index);
    assert.equal(value.remainingTimeMs[index], 29910);
    assert.equal(value.remainingTimeMs[1 - index], 29990);
});
test("Stale and out-of-turn messages cannot score", () => {
    const engine = createTestEngine(), value = engine.state;
    engine.advance(3000);
    for (const [index, id] of [[value.activePlayerIndex, 0], [1 - value.activePlayerIndex, 1]])
        engine.submitAnswer(index, id, [getCorrectTestAnswer(value)], true, true);
    assert.equal(value.questionId, 1);
    assert.deepEqual(value.scores, [0, 0]);
});
test("Pass reveals last three seconds and preserve the active player", () => {
    const engine = createTestEngine(), value = engine.state, index = value.activePlayerIndex;
    engine.advance(3000);
    engine.submitAnswer(index, 1, ['pas'], true, true);
    engine.advance(2999);
    assert.equal(value.answerReveal.remainingMs, 1);
    engine.advance(1);
    assert.equal(value.answerReveal, null);
    assert.equal(value.questionId, 2);
    assert.equal(value.remainingTimeMs[index], 27000);
    assert.equal(value.activePlayerIndex, index);
});
test("Answers are rejected after time expires", () => {
    const engine = createTestEngine(), value = engine.state, index = value.activePlayerIndex;
    engine.advance(3000);
    engine.advance(30000);
    engine.submitAnswer(index, 1, [getCorrectTestAnswer(value)], true, true);
    assert.equal(value.phase, "ended");
    assert.equal(getWinnerIndex(value), 1 - index);
    assert.equal(value.scores[index], 0);
});
test("Solo answers increase the score without switching players", () => {
    const engine = createTestEngine(['A']), value = engine.state;
    engine.advance(3000);
    engine.submitAnswer(0, 1, [getCorrectTestAnswer(value)], true, true);
    assert.equal(value.scores[0], 1);
    assert.equal(value.activePlayerIndex, 0);
    assert.equal(getWinnerIndex(value), null);
});
