let timerId, lastTick;
function startClock(callback) {
    stopClock();
    lastTick = performance.now();
    timerId = setInterval(callback, 100);
}
function stopClock() {
    clearInterval(timerId);
    timerId = undefined;
}
function elapsed() {
    const currentTime = performance.now();
    const elapsedMs = currentTime - lastTick;
    lastTick = currentTime;
    return elapsedMs;
}
export { startClock, stopClock, elapsed };
