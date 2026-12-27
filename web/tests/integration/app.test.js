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
function selectBeginnerCategory() { get("roomCategories").children.find(item => item.dataset.category === 'A1').onclick(); }
test("Simulated DOM: cards, solo game, pass, expiration, and rematch", async () => {
    assert.equal(get("roomCategories").children.length, 15);
    get("soloGameButton").onclick();
    selectBeginnerCategory();
    get("startButton").onclick();
    await flushAsyncWork();
    advanceTestClock(3000);
    assert.equal(session.gameState.phase, "playing");
    get("passButton").onclick();
    assert.ok(session.gameState.answerReveal);
    advanceTestClock(3000);
    assert.equal(session.gameState.questionId, 2);
    advanceTestClock(42000);
    assert.equal(document.body.dataset.screen, "resultsScreen");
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
    selectBeginnerCategory();
    get("startButton").onclick();
    await flushAsyncWork();
    advanceTestClock(3000);
    const value = session.gameState, index = value.activePlayerIndex;
    get("answerInput").value = VOCABULARY_RECORDS.find(record => record.germanAnswers[0] === value.question.text).turkishAnswers[0];
    time += 90;
    get("answerForm").onsubmit(event);
    advanceTestClock(10);
    assert.equal(value.scores[index], 1);
    assert.equal(value.remainingTimeMs[index], 44910);
    assert.equal(value.remainingTimeMs[1 - index], 44990);
    advanceTestClock(45000);
    assert.equal(value.wins[index], 1);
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
