let timerId, lastTick;
function startClock(callback) {
  stopClock();
  lastTick = performance.now();
  timerId = setInterval(callback,100);
}
function stopClock() {
  clearInterval(timerId);
  timerId = undefined;
}
function elapsed() {
  const now = performance.now();
  const ms = now - lastTick;
  lastTick = now;
  return ms;
}
export { startClock, stopClock, elapsed };
