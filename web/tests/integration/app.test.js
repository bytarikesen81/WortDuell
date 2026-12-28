import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { VOCABULARY_RECORDS } from '../../src/model/vocab/vocabulary.js';
// Simulate the DOM and the clock. No broker, audio device or remote peer is used.
const doNothing = () => { };
class Element {
    dataset = {};
    children = [];
    style = { setProperty: doNothing, removeProperty: doNothing };
    classList = { add: doNothing, remove: doNothing, toggle: doNothing };
    parts = new Map();
    value = '';
    hidden = false;
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children = items; }
    prepend(...items) { this.children.unshift(...items); }
    cloneNode() { return Object.assign(new Element(), { dataset: { ...this.dataset } }); }
    querySelector(question) { if (!this.parts.has(question))
        this.parts.set(question, new Element()); return this.parts.get(question); }
    querySelectorAll() { return []; }
    get lastChild() { return this.children.at(-1) ?? this.querySelector("lastAnswer"); }
    get lastElementChild() { return this.lastChild; }
    get firstChild() { return this.children[0] ?? this.querySelector('first'); }
    remove() { }
    setAttribute() { }
    insertAdjacentHTML() { }
    focus() { }
    select() { }
    close() { }
    showModal() { }
    scrollIntoView() { }
}
const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
const ids = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [id, new Element()]));
const get = id => { assert.ok(ids.has(id), 'Unknown HTML ID ' + id); return ids.get(id); };
for (const id of ["matchmakingScreen", "resultsScreen", "gameScreen", "connectionScreen", "chatPanel"])
    get(id).hidden = true;
const getPlayerSeats = [new Element(), new Element()];
const timers = new Map();
let time = 0;
Object.assign(globalThis, {
    setTimeout: () => 0, window: globalThis, innerWidth: 1280, scrollTo: doNothing, addEventListener: doNothing,
    mqtt: { connect: () => ({ on: doNothing }) }, location: new URL('http://localhost/'),
    matchMedia: () => ({ matches: false }), ResizeObserver: class {
        observe() { }
    },
    performance: { now: () => time },
    setInterval: (fn, delay) => { timers.set(fn, delay); return fn; },
    clearInterval: fn => timers.delete(fn),
    document: {
        documentElement: new Element(),
        body: new Element(), createElement: () => new Element(), getElementById: get,
        querySelector: () => new Element(),
        querySelectorAll: question => question.endsWith(' .seat') ? getPlayerSeats : question === "#roomCategories button" ? get("roomCategories").children : []
    }
});
function advanceTestClock(elapsedMs) {
    time += elapsedMs;
    const ticks = [...timers].filter(([, count]) => count === 100);
    assert.equal(ticks.length, 1);
    ticks[0][0]();
}
await import('../../src/controller/start.js');
const { session } = await import('../../src/controller/session/runtime.js');
const { handleGuestMessage } = await import('../../src/controller/session/match-controller.js');
const event = { preventDefault: doNothing };
const flushAsyncWork = () => new Promise(resolve => setImmediate(resolve));
test("Search button cancels category and wildcard searches without leaving the screen", async context => {
    const { matchmaking } = await import('../../src/controller/network/matchmaking.js');
    const { connection } = await import('../../src/controller/network/peer.js');
    const { presence } = await import('../../src/controller/network/presence.js');
    const { speechRecognition } = await import('../../src/controller/audio/recognition.js');
    const { screenState } = await import('../../src/view/ui/renderer.js');
    const { renderMatchmakingScreen } = await import('../../src/view/ui/screens/selection.js');
    context.mock.method(matchmaking, 'ensureReady', () => true);
    context.mock.method(speechRecognition, 'prepareRecognition', async () => {});
    let finishLoading;
    context.mock.method(connection, 'load', () => new Promise(resolve => { finishLoading = resolve; }));
    for (const isWildcard of [false, true]) {
        get('findOpponentButton').onclick();
        screenState.selectedCategories = 'A1';
        renderMatchmakingScreen();
        get(isWildcard ? 'anyOpponentButton' : 'searchButton').onclick();
        assert.equal(matchmaking.isSearching, true);
        assert.equal(get('searchButton').textContent, 'Vazgeç');
        assert.equal(get('searchButton').disabled, false);
        assert.equal(get('clearMatchmakingCategoriesButton').hidden, true);
        assert.equal(get('anyOpponentButton').disabled, true);
        assert.equal([...document.querySelectorAll('#matchmakingScreen .category-tabs button')].every(button => button.disabled), true);
        assert.equal([...document.querySelectorAll('#matchmakingCategories button')].every(button => button.disabled), true);
        assert.equal([...document.querySelectorAll('#matchmakingDirections button')].every(button => button.disabled), true);
        // Changing the selection must not remove access to cancellation.
        get('clearMatchmakingCategoriesButton').onclick();
        assert.equal(get('searchButton').disabled, false);
        presence.searchCriteria = { category: isWildcard ? '*' : 'A1' };
        get('searchButton').onclick();
        assert.equal(matchmaking.isSearching, false);
        assert.equal(presence.searchCriteria, null);
        assert.equal(connection.peer, null);
        assert.equal(document.body.dataset.screen, 'matchmakingScreen');
        assert.equal(get('searchButton').textContent, 'Kategori seç, sonra ara');
        assert.equal(get('searchButton').disabled, true);
        // A cancelled asynchronous startup must not recreate the search.
        finishLoading();
        await flushAsyncWork();
        assert.equal(matchmaking.isSearching, false);
        assert.equal(connection.peer, null);
        get('quitButton').onclick();
    }
});
function selectBeginnerCategory() { get("roomCategories").children.find(item => item.dataset.category === 'A1').onclick(); }
test("Simulated DOM: cards, solo game, pass, expiration, and rematch", async () => {
    assert.equal(get("roomCategories").children.length, 15);
    get("onlinePlayerName").value = "Test Player";
    get("soloGameButton").onclick();
    selectBeginnerCategory();
    get("startButton").onclick();
    await flushAsyncWork();
    advanceTestClock(3000);
    assert.equal(session.gameState.phase, "playing");
    assert.equal(get("matchScoreboard").hidden, true);
    assert.equal(get("restartSoloButton").hidden, false);
    const previousGame = session.gameState;
    advanceTestClock(1200);
    get("restartSoloButton").onclick();
    assert.notEqual(session.gameState, previousGame);
    assert.equal(session.gameState.phase, "countdown");
    assert.equal(session.gameState.remainingTimeMs[0], 45000);
    assert.equal(session.gameState.scores[0], 0);
    get("passButton").onclick();
    advanceTestClock(3000);
    assert.equal(session.gameState.phase, "playing");
    assert.equal(session.gameState.questionId, 1);
    get("passButton").onclick();
    assert.ok(session.gameState.answerReveal);
    advanceTestClock(3000);
    assert.equal(session.gameState.questionId, 2);
    advanceTestClock(42000);
    assert.equal(document.body.dataset.screen, "resultsScreen");
    assert.equal(get("matchScoreboard").hidden, true);
    get("rematchButton").onclick();
    await flushAsyncWork();
    advanceTestClock(3000);
    assert.equal(session.gameState.questionId, 1);
    get("quitButton").onclick();
    assert.equal(session.gameState, null);
});
test("Simulated DOM: two players, typed answer, and time allocation", async () => {
    get("localGameButton").onclick();
    get("localPlayersForm").onsubmit(event);
    assert.equal(get("matchScoreboard").hidden, true);
    selectBeginnerCategory();
    get("startButton").onclick();
    await flushAsyncWork();
    advanceTestClock(3000);
    const value = session.gameState, index = value.activePlayerIndex;
    assert.equal(get("matchScoreboard").hidden, false);
    get("answerInput").value = VOCABULARY_RECORDS.find(record => record.germanAnswers[0] === value.question.text).translationAnswers[0];
    time += 90;
    get("answerForm").onsubmit(event);
    advanceTestClock(10);
    assert.equal(value.scores[index], 1);
    assert.equal(value.remainingTimeMs[index], 44910);
    assert.equal(value.remainingTimeMs[1 - index], 44990);
    advanceTestClock(45000);
    assert.equal(value.wins[index], 1);
    assert.equal(document.body.dataset.screen, "resultsScreen");
    assert.equal(get("matchScoreboard").hidden, false);
    get("rematchButton").onclick();
    await flushAsyncWork();
    assert.equal(get("matchScoreboard").hidden, false);
    advanceTestClock(3000);
    advanceTestClock(45000);
    get("categorySelectionButton").onclick();
    assert.equal(document.body.dataset.screen, "room");
    assert.equal(get("matchScoreboard").hidden, true);
    get("startButton").onclick();
    await flushAsyncWork();
    assert.equal(get("matchScoreboard").hidden, false);
    get("quitButton").onclick();
    assert.equal(document.body.dataset.screen, "homeScreen");
    assert.equal(get("matchScoreboard").hidden, true);
    get("findOpponentButton").onclick();
    assert.equal(get("matchScoreboard").hidden, true);
    get("quitButton").onclick();
});
test("Guest configuration rejects an invalid duration", () => {
    get("localPlayersForm").onsubmit(event);
    handleGuestMessage({ type: "config", options: { durationSeconds: 999 } });
    assert.equal(session.roomState.gameConfig.durationSeconds, 45);
    handleGuestMessage({ type: "config", options: { durationSeconds: 60 } });
    assert.equal(session.roomState.gameConfig.durationSeconds, 60);
    get("quitButton").onclick();
});
test("A late answer cannot rescue an expired player", async () => {
    get("localPlayersForm").onsubmit(event);
    selectBeginnerCategory();
    get("startButton").onclick();
    await flushAsyncWork();
    advanceTestClock(3000);
    const value = session.gameState, index = value.activePlayerIndex;
    get("answerInput").value = VOCABULARY_RECORDS.find(record => record.germanAnswers[0] === value.question.text).translationAnswers[0];
    time += 45001;
    get("answerForm").onsubmit(event);
    assert.equal(value.phase, "ended");
    assert.equal(value.scores[index], 0);
    assert.equal(value.wins[1 - index], 1);
    get("quitButton").onclick();
});
test("Simulated host, guest, and chat messages", async () => {
    const { connection } = await import('../../src/controller/network/peer.js');
    const { handleHostMessage } = await import('../../src/controller/session/match-controller.js');
    const messages = [];
    connection.channel = { open: true, send: message => messages.push(message) };
    connection.role = 'guest';
    session.localPlayerIndex = 1;
    handleHostMessage({ type: 'room', roomState: { mode: "onlineStatus", playerNames: ['A', 'B'], wins: [0, 0], gameConfig: { category: 'A1', direction: 'de', durationSeconds: 30, requireArticle: false } } });
    handleHostMessage({ type: 'state', gameState: { mode: "onlineStatus", phase: "playing", playerNames: ['A', 'B'], scores: [0, 0], remainingTimeMs: [30000, 30000], activePlayerIndex: 1, questionId: 1, question: { direction: 'de', text: 'der Baum', sourceCategory: 'A1' }, category: 'A1', durationSeconds: 30 } });
    get("answerInput").value = 'ağaç';
    get("answerForm").onsubmit(event);
    assert.ok(messages.some(message => message.type === "answer" && message.questionId === 1 && message.answerTexts[0] === 'ağaç'));
    handleHostMessage({ type: "chatCapability" });
    get("chatInput").value = 'Hallo';
    get("chatForm").onsubmit(event);
    assert.ok(messages.some(message => message.type === "chat" && message.text === 'Hallo'));
    connection.channel = null;
    connection.role = null;
    get("quitButton").onclick();
});

class TestChannel {
    listeners = new Map();
    sent = [];
    open = true;
    on(name, listener) {
        this.listeners.set(name, [...(this.listeners.get(name) || []), listener]);
    }
    emit(name, value) {
        for (const listener of this.listeners.get(name) || []) listener(value);
    }
    send(packet) { this.sent.push(packet); }
    close() { this.open = false; this.emit('close'); }
}

test('Changing language preserves the name and blocks play without the selected vocabulary', async context => {
    const { activeLanguageMode: initialMode } = await import('../../src/localization/language-modes.js');
    const { getRecognitionLanguage } = await import('../../src/controller/audio/recognition.js');
    const { VOCABULARY_RECORDS: initialRecords } = await import('../../src/model/vocab/vocabulary.js');
    const { translate } = await import('../../src/localization/translate.js');
    const selector = get('languageMode');
    const name = get('onlinePlayerName');
    const storage = new Map();
    globalThis.localStorage = { setItem: (key, value) => storage.set(key, value) };
    context.after(() => { delete globalThis.localStorage; });
    assert.equal(initialMode, 'TR-DE');
    name.value = 'Ada';
    await selector.onclick();
    assert.equal(document.documentElement.lang, 'en');
    assert.equal(storage.get('wd-language-mode'), 'EN-DE');
    assert.equal(getRecognitionLanguage('de'), 'en-US');
    assert.equal(name.value, 'Ada');
    const vocabulary = await import('../../src/model/vocab/vocabulary.js');
    if (!vocabulary.isVocabularyAvailable) {
        assert.equal(vocabulary.VOCABULARY_RECORDS.length, 0);
        assert.equal(get('vocabularyStatus').textContent, translate('vocabularyUnavailable'));
        assert.equal(get('soloGameButton').disabled, true);
        assert.equal(get('findOpponentButton').disabled, true);
        get('soloGameButton').onclick();
        assert.equal(session.roomState, null);
    }
    await selector.onclick();
    assert.equal(document.documentElement.lang, 'tr');
    assert.equal(get('vocabularyStatus').hidden, true);
    assert.equal(get('roomCategories').children.length, 15);
    assert.equal(vocabulary.VOCABULARY_RECORDS.length, initialRecords.length);
    get('soloGameButton').onclick();
    await selector.onclick();
    assert.equal(document.documentElement.lang, 'tr');
    assert.equal(session.roomState.languagePair, 'TR-DE');
    get('quitButton').onclick();
});

class TestPeer extends TestChannel {
    connect() { return this.outgoing = new TestChannel(); }
    destroy() { this.destroyed = true; }
}

async function setupNetwork(context, pair) {
    const { setLanguageMode } = await import('../../src/localization/language-modes.js');
    const { connection } = await import('../../src/controller/network/peer.js');
    const { presence } = await import('../../src/controller/network/presence.js');
    const { matchmaking } = await import('../../src/controller/network/matchmaking.js');
    const { messageRelay } = await import('../../src/controller/network/relay.js');
    const { voiceChat } = await import('../../src/controller/audio/voice.js');
    const { translate } = await import('../../src/localization/translate.js');
    const { hostRoom, joinRoom } = await import('../../src/controller/session/room-controller.js');
    const previousPeer = globalThis.Peer;
    globalThis.Peer = TestPeer;
    setLanguageMode(pair);
    context.mock.method(connection, 'load', async () => {});
    context.mock.method(matchmaking, 'ensureReady', () => true);
    context.mock.method(messageRelay, 'listenForConnections', doNothing);
    context.mock.method(voiceChat, 'synchronize', doNothing);
    context.after(() => {
        get('quitButton').onclick();
        presence.playersById.clear();
        setLanguageMode('TR-DE');
        globalThis.Peer = previousPeer;
    });
    const other = pair === 'TR-DE' ? 'EN-DE' : 'TR-DE';
    return { connection, presence, matchmaking, hostRoom, joinRoom, other, setLanguageMode, translate };
}

for (const pair of ['TR-DE', 'EN-DE']) {
    test(pair + ' private host only admits matching players and retains its pair after disconnect', async context => {
        const { connection, hostRoom, other, setLanguageMode } = await setupNetwork(context, pair);
        await hostRoom();
        connection.peer.emit('open');
        assert.equal(session.roomState.languagePair, pair);
        assert.equal(setLanguageMode(other), pair);
        assert.throws(() => { session.roomState.languagePair = other; }, TypeError);
        const previousNotification = get('notification').textContent;
        for (const hello of [{ t: 'hi', lp: other }, { t: 'hi', lp: null }, { t: 'hi', lp: pair, q: { lp: other } }]) {
            const rejected = new TestChannel();
            connection.peer.emit('connection', rejected);
            rejected.emit('data', hello);
            rejected.emit('data', { t: 'hi', lp: pair });
            assert.equal(rejected.sent[0].t, 'languageMismatch');
            assert.equal(get('notification').textContent, previousNotification);
            assert.equal(connection.channel, null);
            assert.equal(session.roomState.playerNames[1], null);
        }
        const guest = new TestChannel();
        connection.peer.emit('connection', guest);
        guest.emit('data', { t: 'hi', name: 'B', ...(pair === 'EN-DE' ? { lp: pair } : {}) });
        assert.equal(connection.channel, guest);
        assert.equal(guest.sent[0].r.lp, pair);
        guest.emit('data', { t: 'cfg', lp: other, o: { sec: 60 } });
        assert.equal(session.roomState.gameConfig.durationSeconds, 45);
        guest.close();
        assert.equal(session.roomState.languagePair, pair);
        assert.equal(session.roomState.playerNames[1], null);
    });

    test(pair + ' private guest verifies the room before attaching and protects game snapshots', async context => {
        const { connection, joinRoom, other, setLanguageMode, translate } = await setupNetwork(context, pair);
        const room = { mode: 'online', names: ['A', 'B'], wins: [0, 0], cfg: { lv: 'A1', dir: 'de', sec: 45 } };
        await joinRoom('ABCDE');
        connection.peer.emit('open');
        const rejected = connection.peer.outgoing;
        rejected.emit('open');
        assert.equal(rejected.sent[0].lp, pair);
        rejected.emit('data', { t: 'room', lp: other, r: room });
        assert.equal(connection.channel, null);
        assert.equal(session.roomState, null);
        assert.equal(get('statusMessage').textContent, translate('languageMismatch'));

        await joinRoom('ABCDE');
        connection.peer.emit('open');
        const channel = connection.peer.outgoing;
        channel.emit('open');
        channel.emit('data', { t: 'room', lp: pair, r: { ...room, cfg: { ...room.cfg, sec: 0 } } });
        assert.equal(connection.channel, null);
        assert.equal(session.roomState, null);
        channel.emit('data', { t: 'room', lp: pair, r: { ...room, lp: pair } });
        assert.equal(connection.channel, channel);
        const field = pair === 'TR-DE' ? 'tr' : 'en';
        const hint = pair === 'TR-DE' ? 'çünkü' : 'because';
        const state = {
            lp: pair, mode: 'online', phase: 'play', names: ['A', 'B'], score: [0, 0],
            time: [45000, 45000], sec: 45, turn: 1, lv: 'Bağlaçlar', qid: 1,
            q: { dir: 'tr', k: 'Bağlaçlar', l: 'Bağlaçlar', text: 'Ich ___', [field]: hint }
        };
        channel.emit('data', { t: 'state', lp: pair, s: state });
        assert.equal(session.gameState.question.translationAnswers, hint);
        assert.ok(get('questionInstruction').textContent.includes(hint));
        assert.equal(setLanguageMode(other), pair);
        const current = session.gameState;
        const currentRoom = session.roomState;
        for (const patch of [
            { phase: 'paused' }, { phase: ['play'] }, { turn: 2 }, { qid: 0 }, { q: null },
            { q: { ...state.q, text: [] } }, { names: ['A', null] }, { time: [-1, 0] },
            { time: [45001, 45000] }, { time: [NaN, 0] }, { score: [1.5, 0] },
            { last: { who: 2 } }, { cover: { ms: 3001, text: 'a', sub: '' } }
        ]) {
            channel.emit('data', { t: 'state', lp: pair, s: { ...state, ...patch } });
            assert.equal(session.gameState, current);
        }
        channel.emit('data', { t: 'room', lp: pair, r: { ...room, names: ['A'] } });
        assert.equal(session.roomState, currentRoom);
        assert.equal(session.gameState, current);
        channel.emit('data', { t: 'state', lp: other, s: { ...state, qid: 2 } });
        assert.equal(session.gameState, current);
        assert.equal(get('notification').textContent, translate('languageMismatch'));
    });

    test(pair + ' public search filters presence and verifies both sides of the handshake', async context => {
        const { connection, presence, matchmaking, other, translate } = await setupNetwork(context, pair);
        const { getPresenceTopic } = await import('../../src/controller/network/presence.js');
        assert.equal(getPresenceTopic(), 'wortduell-' + pair.toLowerCase() + '/v1/canli');
        const search = { k: '*', d: 'de', t: 1, p: 'wortduell-q-abcdefghijklmnop', n: 'B' };
        const publish = packet => presence.handlePresenceMessage(JSON.stringify(packet));
        publish({ i: 'abcdefghijkl', lp: other, q: search });
        publish({ i: 'abcdefghijkl', lp: pair, q: { ...search, lp: other } });
        assert.equal(presence.getWaitingPlayers().length, 0);
        publish({ i: 'abcdefghijkl', q: search });
        assert.equal(presence.getWaitingPlayers().length, pair === 'TR-DE' ? 1 : 0);
        presence.playersById.clear();
        await matchmaking.start('*', 'de');
        connection.peer.emit('open');
        assert.equal(presence.searchCriteria.languagePair, pair);
        const incoming = new TestChannel();
        connection.peer.emit('connection', incoming);
        incoming.emit('data', { t: 'hi', lp: other, q: search });
        assert.equal(incoming.sent[0].t, 'languageMismatch');
        assert.equal(matchmaking.isSearching, true);
        assert.equal(session.roomState, null);
        publish({ i: 'abcdefghijkl', lp: pair, q: { ...search, lp: pair } });
        assert.equal(presence.getWaitingPlayers().length, 1);
        const rejected = connection.peer.outgoing;
        rejected.emit('open');
        assert.equal(rejected.sent[0].q.lp, pair);
        rejected.emit('data', { t: 'rnd', lp: other, names: ['B', 'A'] });
        assert.equal(session.roomState, null);
        assert.equal(get('notification').textContent, translate('languageMismatch'));
        matchmaking.skippedResults.clear();
        matchmaking.tryMatch();
        const accepted = connection.peer.outgoing;
        accepted.emit('open');
        accepted.emit('data', { t: 'rnd', lp: pair, names: ['B', 'A'] });
        assert.equal(session.roomState.languagePair, pair);
        assert.equal(connection.channel, accepted);
        assert.equal(matchmaking.isSearching, false);
    });

    test(pair + ' public host sends pair metadata on match and game snapshots', async context => {
        const { connection, matchmaking } = await setupNetwork(context, pair);
        await matchmaking.start('A1', 'de');
        connection.peer.emit('open');
        const guest = new TestChannel();
        connection.peer.emit('connection', guest);
        guest.emit('data', { t: 'hi', lp: pair, name: 'B', q: { lp: pair, k: 'A1', d: 'de' } });
        await flushAsyncWork();
        assert.equal(session.roomState.languagePair, pair);
        assert.equal(session.gameState.languagePair, pair);
        assert.equal(guest.sent.find(packet => packet.t === 'rnd').lp, pair);
        assert.equal(guest.sent.find(packet => packet.t === 'state').s.lp, pair);
    });
}
