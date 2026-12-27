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
    get("answerInput").value = VOCABULARY_RECORDS.find(record => record.germanAnswers[0] === value.question.text).turkishAnswers[0];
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
    get("answerInput").value = VOCABULARY_RECORDS.find(record => record.germanAnswers[0] === value.question.text).turkishAnswers[0];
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
