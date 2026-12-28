import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../../../src/model/game/engine.js';
import {
    serializeMessage, deserializeMessage, serializePresence, deserializePresence,
    serializeRelayEnvelope, deserializeRelayEnvelope, serializeVoicePreferences,
    deserializeVoicePreferences, adaptConnection, getLanguagePair
} from '../../../src/controller/network/protocol.js';

// Golden fixtures describe the published legacy protocol, not the implementation.
test('Language metadata and translated question text round-trip for each pair', () => {
    for (const [pair, field, text] of [['TR-DE', 'tr', 'çünkü'], ['EN-DE', 'en', 'because']]) {
        const snapshot = {
            t: 'state', lp: pair, s: {
                lp: pair, q: { k: 'Bağlaçlar', [field]: text }, last: { de: 'weil', [field]: text }
            }
        };
        const message = deserializeMessage(snapshot);
        assert.equal(getLanguagePair(message), pair);
        assert.equal(message.gameState.question.translationAnswers, text);
        assert.equal(message.gameState.lastAnswer.translationAnswers, text);
        assert.deepEqual(serializeMessage(message), snapshot);
        const presence = { i: 'abcdefghijkl', lp: pair, q: { lp: pair, k: 'A1' } };
        assert.deepEqual(serializePresence(deserializePresence(presence)), presence);
    }
    assert.equal(getLanguagePair(deserializeMessage({ t: 'hi' })), 'TR-DE');
});

test('Invalid and conflicting language declarations cannot be interpreted as legacy packets', () => {
    for (const packet of [
        { t: 'hi', lp: null }, { t: 'hi', lp: ['TR-DE'] }, { t: 'hi', lp: 'unknown' },
        { t: 'hi', lp: 'EN-DE', languagePair: 'TR-DE' },
        { t: 'hi', lp: 'TR-DE', q: { lp: 'EN-DE' } },
        { t: 'room', lp: 'TR-DE', r: { lp: 'EN-DE' } },
        { t: 'state', lp: 'EN-DE', s: { q: { tr: 'çünkü' } } },
        { t: 'state', s: { last: { en: 'bread' } } },
        { t: 'state', lp: 'TR-DE', s: { q: { tr: 'a', en: 'b' } } }
    ]) {
        assert.equal(getLanguagePair(packet), null);
        assert.equal(deserializeMessage(packet).type, 'languageMismatch');
    }
    assert.equal(deserializePresence({ lp: 'EN-DE', q: { lp: 'TR-DE' } }), null);
});

test('Category IDs retain published values in selections, questions and presence', () => {
    const packets = [
        { t: 'cfg', o: { tog: 'Yemekler', lv: 'A1+Yemekler' } },
        { t: 'room', r: { cfg: { lv: 'Genel' } } },
        { t: 'state', s: { lv: 'Zıt anlam+Bağlaçlar', q: { k: 'Zıt anlam', l: 'Zıt anlam' } } },
        { t: 'hi', q: { k: 'Eş anlam' } }
    ];
    const messages = packets.map(deserializeMessage);
    assert.deepEqual(messages[0].options, { toggleCategory: 'food', category: 'A1+food' });
    assert.equal(messages[1].roomState.gameConfig.category, 'allLevels');
    assert.equal(messages[2].gameState.category, 'antonyms+conjunctions');
    assert.deepEqual(messages[2].gameState.question, { category: 'antonyms', sourceCategory: 'antonyms' });
    assert.equal(messages[3].searchCriteria.category, 'synonyms');
    assert.deepEqual(messages.map(serializeMessage), packets);
    const presence = { q: { k: "Almanya'da yaşam" } };
    assert.equal(deserializePresence(presence).searchCriteria.category, 'lifeInGermany');
    assert.deepEqual(serializePresence(deserializePresence(presence)), presence);
});

test('Legacy game snapshots retain every field and phase across the boundary', () => {
    const snapshot = {
        t: 'state', s: {
            mode: 'online', phase: 'play', names: ['A', 'B'], time: [45000, 44900],
            turn: 1, score: [1, 0], cnt: -1, lv: 'A1', sec: 45, dir: 'tr', art: true,
            qid: 2, q: { dir: 'tr', text: 'ağaç', l: 'A1', noun: true },
            last: { de: 'der Baum', tr: 'ağaç', ok: true, who: 0 },
            cover: { ms: 3000, text: 'der Baum', sub: '' }, ans: 'der Baum', wins: [0, 1]
        }
    };
    const message = deserializeMessage(snapshot);
    assert.equal(message.type, 'state');
    assert.equal(message.gameState.phase, 'playing');
    assert.equal(message.gameState.question.sourceCategory, 'A1');
    assert.equal(message.gameState.lastAnswer.translationAnswers, 'ağaç');
    assert.equal(message.gameState.answerReveal.remainingMs, 3000);
    assert.deepEqual(serializeMessage(message), snapshot);
    for (const [wirePhase, phase] of [['count', 'countdown'], ['play', 'playing'], ['end', 'ended']]) {
        assert.deepEqual(serializeMessage({ type: 'state', gameState: { phase } }), { t: 'state', s: { phase: wirePhase } });
    }
});

test('Room settings and every game message retain the legacy contract', () => {
    const messages = [
        { t: 'hi', name: 'A', q: { k: 'A1', d: 'de' } },
        { t: 'rnd', names: ['A', 'B'] },
        { t: 'room', r: { mode: 'online', code: 'ABCDE', names: ['A', null], wins: [0, 0], cfg: { lv: 'A1', dir: 'de', sec: 45, art: false }, by: 'A', left: null, gone: null } },
        { t: 'cfg', o: { tog: 'A1', lv: null, dir: 'mix', sec: 60, art: true } },
        { t: 'ans', qid: 1, texts: ['ağaç'], final: true, pas: false, ses: true },
        { t: 'pass', qid: 1 }, { t: 'again' }, { t: 'room' },
        { t: 'say', m: 'A rövanş başlattı.' }, { t: 'chat', m: 'Hallo' },
        { t: 'sohbet' }, { t: 'ses', f: ['AAAA'] }, { t: 'son' }, { t: 'ping' }, { t: 'full' }
    ];
    for (const message of messages) assert.deepEqual(serializeMessage(deserializeMessage(message)), message);
    assert.deepEqual(serializeMessage({ type: 'answer', questionId: 7, answerTexts: ['ağaç'], isFinal: true, allowPass: false, isSpeechInput: true }), { t: 'ans', qid: 7, texts: ['ağaç'], final: true, pas: false, ses: true });
    assert.deepEqual(serializeMessage({ type: 'chatCapability' }), { t: 'sohbet' });
    assert.deepEqual(serializeMessage({ type: 'audio', frames: ['AAAA'] }), { t: 'ses', f: ['AAAA'] });
});

test('Presence, relay envelopes, and stored voice preferences keep their existing keys', () => {
    const presence = { i: 'abcdefghijkl', q: { k: 'A1', d: 'de', t: 123, p: 'wortduell-q-abcdefghijklmnop', n: 'A' }, h: 1 };
    assert.deepEqual(serializePresence(deserializePresence(presence)), presence);
    assert.deepEqual(serializePresence({ id: 'abcdefghijkl', isLeaving: 1 }), { i: 'abcdefghijkl', x: 1 });
    const envelope = { c: 'abcdefghijklmnop', o: 1, k: 'public-key', p: 'peer-id', d: 'payload' };
    assert.deepEqual(serializeRelayEnvelope(deserializeRelayEnvelope(envelope)), envelope);
    assert.deepEqual(serializeVoicePreferences({ canHearOpponent: false, shouldTransmitAudio: true }), { hear: false, talk: true });
    assert.deepEqual(deserializeVoicePreferences({ hear: false, talk: true }), { canHearOpponent: false, shouldTransmitAudio: true });
});

test('Connection adaptation exchanges legacy packets without double conversion', () => {
    const sent = [], listeners = new Map();
    const channel = {
        open: true,
        send(message) { sent.push(message); },
        on(eventName, listener) { listeners.set(eventName, listener); return this; }
    };
    assert.equal(adaptConnection(adaptConnection(channel)), channel);
    channel.send({ type: 'rematch' });
    assert.deepEqual(sent, [{ t: 'again', lp: 'TR-DE' }]);
    let received;
    channel.on('data', message => { received = message; });
    listeners.get('data')({ t: 'ans', qid: 3, texts: ['ağaç'], final: true });
    assert.deepEqual(received, { type: 'answer', questionId: 3, answerTexts: ['ağaç'], isFinal: true });
    let isClosed = false;
    channel.on('close', () => { isClosed = true; });
    listeners.get('close')();
    assert.equal(isClosed, true);
});

function receivePackets(packets) {
    const received = [];
    const channel = adaptConnection({
        send() {},
        on(eventName, listener) { this.receive = listener; }
    });
    channel.on('data', message => received.push(message));
    for (const packet of packets) channel.receive(packet);
    return received;
}

test('Invalid multiplayer payloads never reach data listeners', () => {
    const answer = { t: 'ans', qid: 1, texts: ['a'], final: true };
    assert.deepEqual(receivePackets([
        null, [], 1, {}, { t: ['ping'] }, { t: 'unknown' }, { t: 'hi' }, { t: 'hi', type: 'ping' },
        { t: 'hi', name: 'A', q: { k: '*', d: 1 } }, { t: 'rnd', names: ['A', ''] },
        { t: 'room', r: null }, { t: 'state' }, { t: 'cfg', o: {} },
        { t: 'cfg', o: { art: 1, sec: 60 } }, { t: 'cfg', o: { lv: 'unknown' } },
        { t: 'pass', qid: -1 }, { ...answer, final: 'true' }, { ...answer, ses: 1 },
        { ...answer, texts: [null] }, { ...answer, texts: Array(6).fill('a') },
        { ...answer, texts: ['a'.repeat(301)] }, { ...answer, qid: Infinity },
        { t: 'say', m: {} }, { t: 'chat', m: 'x'.repeat(201) }, { t: 'ses', f: ['?'] }
    ]), []);
});

test('Legacy controls, optional answer flags and partial settings remain valid', () => {
    const packets = [
        { t: 'room' }, { t: 'again' }, { t: 'ping' }, { t: 'full' }, { t: 'son' },
        { t: 'hi', name: 'A', q: { k: '*', d: 'de' } }, { t: 'rnd', names: ['A', 'B'] },
        { t: 'cfg', o: { lv: null } }, { t: 'cfg', o: { tog: 'Yemekler' } },
        { t: 'ans', qid: 1, texts: ['a'], final: false }, { t: 'pass', qid: 1 },
        { t: 'sohbet' }, { t: 'chat', m: 'a' }, { t: 'say', m: 'a' }, { t: 'ses', f: ['AAAA'] }
    ];
    assert.deepEqual(receivePackets(packets).map(serializeMessage), packets);
});

test('Engine snapshots survive validation through countdown, play, pass and timeout', () => {
    for (const category of ['A1', 'conjunctions', 'synonyms']) {
        const engine = createEngine(['A', 'B'], 'random', {
            category, durationSeconds: 30, direction: 'tr', requireArticle: false
        });
        const state = engine.state;
        function checkSnapshot() {
            const packet = serializeMessage({ type: 'state', gameState: state });
            assert.deepEqual(receivePackets([packet]), [{ type: 'state', gameState: state }]);
        }
        checkSnapshot();
        engine.advance(3000.5);
        checkSnapshot();
        engine.passQuestion(state.activePlayerIndex, state.questionId);
        checkSnapshot();
        engine.advance(30001);
        checkSnapshot();
    }
});
