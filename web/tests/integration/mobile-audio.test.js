import test from 'node:test';
import assert from 'node:assert/strict';

// Simulate mobile capture and recognition independently. No device or broker is used.
class MobileRecognizer {
    start() { this.onstart(); }
    abort() { this.onend(); }
}
const elements = new Map();
function getElementById(id) {
    if (!elements.has(id)) elements.set(id, { append() {}, setAttribute() {} });
    return elements.get(id);
}
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Android', mediaDevices: {} }, configurable: true });
globalThis.window = { webkitSpeechRecognition: MobileRecognizer };
globalThis.document = { getElementById, createElement: () => ({}) };
const { speechRecognition, IS_MOBILE_DEVICE } = await import('../../src/controller/audio/recognition.js');
const { voiceChat } = await import('../../src/controller/audio/voice.js');
const { microphoneTest } = await import('../../src/controller/audio/microphone.js');
const { audioEffects } = await import('../../src/controller/audio/effects.js');
const { translate } = await import('../../src/localization/translate.js');
const { connection } = await import('../../src/controller/network/peer.js');
const { session, canSubmitAnswer } = await import('../../src/controller/session/runtime.js');
const { bindGameScreen } = await import('../../src/view/ui/screens/game.js');
bindGameScreen({ session, speechRecognition, IS_MOBILE_DEVICE, canSubmitAnswer });

test.beforeEach(context => {
    context.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
    connection.channel = { peer: 'opponent' };
    connection.peer = { call: context.mock.fn(() => ({ close() {} })) };
    voiceChat.usesExclusiveMicrophone = false;
    voiceChat.shouldTransmitAudio = true;
    session.localPlayerIndex = 0;
    session.gameState = { phase: 'playing', activePlayerIndex: 0, questionId: 1, question: { direction: 'tr' } };
    speechRecognition.isSupported = true;
    speechRecognition.enableForMatch();
});
test.afterEach(() => {
    speechRecognition.stop();
    voiceChat.releaseMicrophone();
    connection.channel = null;
    session.gameState = null;
});

function fakeStream(context) {
    const track = { stop: context.mock.fn() };
    return { getTracks: () => [track], getAudioTracks: () => [track] };
}

function prepareMicrophoneDialog(context) {
    session.gameState = null;
    const dialog = getElementById('microphoneDialog');
    dialog.showModal = () => { dialog.open = true; };
    const stream = fakeStream(context);
    navigator.mediaDevices.getUserMedia = async () => stream;
    const audio = audioEffects.audioContext = {
        state: 'running', currentTime: 0, signal: 0,
        createAnalyser: () => ({ getFloatTimeDomainData: samples => samples.fill(audio.signal) }),
        createMediaStreamSource: () => ({ connect() {}, disconnect() {} })
    };
    context.after(() => {
        microphoneTest.close();
        audioEffects.audioContext = null;
    });
    return { audio, track: stream.getAudioTracks()[0] };
}

test('Home test measures audio independently of speech events and releases capture before recognition', async context => {
    const { audio, track } = prepareMicrophoneDialog(context);
    await microphoneTest.open();
    audio.signal = 0.02;
    context.mock.timers.tick(8500);
    assert.equal(getElementById('microphoneTitle').textContent, translate('soundDetected'));
    assert.ok(getElementById('microphoneLevel').value > 0);
    assert.equal(speechRecognition.recognizer, null);
    microphoneTest.testRecognition();
    assert.equal(track.stop.mock.callCount(), 1);
    assert.ok(speechRecognition.recognizer);
    context.mock.timers.tick(10000);
    assert.equal(getElementById('microphoneDescription').textContent, translate('recognitionTimeout'));
    assert.equal(speechRecognition.recognizer, null);
});

test('A silent microphone can recover without speech recognition support', async context => {
    const { audio } = prepareMicrophoneDialog(context);
    speechRecognition.isSupported = false;
    await microphoneTest.open();
    audio.currentTime = 8;
    context.mock.timers.tick(8000);
    assert.equal(getElementById('microphoneTitle').textContent, translate('noSoundDetected'));
    assert.equal(getElementById('testRecognition').hidden, true);
    audio.signal = 0.04;
    context.mock.timers.tick(50);
    assert.equal(getElementById('microphoneTitle').textContent, translate('soundDetected'));
});

test('Closing the dialog before permission resolves stops the late stream', async context => {
    const { track } = prepareMicrophoneDialog(context);
    const pending = microphoneTest.open();
    microphoneTest.close();
    await pending;
    assert.equal(track.stop.mock.callCount(), 1);
    assert.equal(microphoneTest.stream, null);
});

test('Blocked Android capture is distinguished from a silent microphone', async context => {
    prepareMicrophoneDialog(context);
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Denied', 'NotAllowedError'); };
    await microphoneTest.open();
    assert.equal(getElementById('microphoneDescription').textContent, translate('microphoneBlocked'));
    assert.equal(getElementById('microphoneLevel').hidden, true);
});

test('Concurrent room updates share one mobile capture and one call', async context => {
    const stream = fakeStream(context);
    navigator.mediaDevices.getUserMedia = context.mock.fn(async () => stream);
    await Promise.all([voiceChat.synchronize(), voiceChat.synchronize()]);
    assert.equal(navigator.mediaDevices.getUserMedia.mock.callCount(), 1);
    assert.equal(connection.peer.call.mock.callCount(), 1);
    assert.equal(connection.microphoneStream, stream);
});

test('A countdown conflict releases voice capture and restarts recognition', async context => {
    const stream = fakeStream(context);
    navigator.mediaDevices.getUserMedia = async () => stream;
    await voiceChat.synchronize();
    session.gameState.phase = 'countdown';
    speechRecognition.setLanguage('de-DE');
    const first = speechRecognition.recognizer;
    first.onerror({ error: 'audio-capture' });
    assert.equal(voiceChat.usesExclusiveMicrophone, true);
    assert.equal(stream.getTracks()[0].stop.mock.callCount(), 1);
    assert.equal(connection.microphoneStream, null);
    context.mock.timers.tick(150);
    assert.equal(speechRecognition.recognizer.continuous, false);
    first.onerror({ error: 'not-allowed' });
    assert.equal(speechRecognition.isEnabled, true);
    session.gameState.phase = 'playing';
    session.gameState.activePlayerIndex = 1;
    speechRecognition.pauseRecognition();
    voiceChat.handleTurnChange();
    context.mock.timers.tick(250);
    await Promise.resolve();
    assert.equal(connection.peer.call.mock.callCount(), 2);
});

test('Late permission results cannot transmit during an exclusive answer turn', async context => {
    const stream = fakeStream(context);
    navigator.mediaDevices.getUserMedia = async () => stream;
    const pending = voiceChat.synchronize();
    speechRecognition.setLanguage('de-DE');
    speechRecognition.recognizer.onerror({ error: 'audio-capture' });
    await pending;
    assert.equal(connection.peer.call.mock.callCount(), 0);
    assert.equal(stream.getTracks()[0].stop.mock.callCount(), 1);
    assert.equal(voiceChat.isSynchronizing, false);
});

test('A tap can recover from a denied start only on the local turn', () => {
    speechRecognition.listenForQuestion('de-DE', 1);
    const failed = speechRecognition.recognizer;
    failed.onerror({ error: 'not-allowed' });
    assert.equal(speechRecognition.isEnabled, false);
    assert.equal(getElementById('retryRecognition').disabled, false);
    speechRecognition.retryForQuestion();
    const active = speechRecognition.recognizer;
    assert.notEqual(active, failed);
    assert.equal(active.lang, 'de-DE');
    failed.onend();
    session.gameState.activePlayerIndex = 1;
    speechRecognition.retryForQuestion();
    assert.equal(speechRecognition.recognizer, active);
});

test('Missing end events do not block mobile language changes', context => {
    speechRecognition.setLanguage('tr-TR');
    const interrupted = speechRecognition.recognizer;
    interrupted.abort = () => {};
    speechRecognition.setLanguage('de-DE');
    context.mock.timers.tick(1000);
    interrupted.onend();
    assert.equal(speechRecognition.recognizer.lang, 'de-DE');
});

test('A silent mobile start exposes retry and a late error cannot disable the next session', context => {
    const constructor = speechRecognition.RecognitionConstructor;
    speechRecognition.RecognitionConstructor = class {
        start() {}
        abort() {}
    };
    speechRecognition.listenForQuestion('de-DE', 1);
    speechRecognition.RecognitionConstructor = constructor;
    const stalled = speechRecognition.recognizer;
    context.mock.timers.tick(6000);
    assert.equal(getElementById('retryRecognition').disabled, false);
    assert.equal(getElementById('recognitionFeedback').className, 'heard');
    speechRecognition.retryForQuestion();
    stalled.onerror({ error: 'audio-capture' });
    assert.equal(speechRecognition.recognizer.hasStarted, true);
    assert.equal(speechRecognition.isEnabled, true);
});
