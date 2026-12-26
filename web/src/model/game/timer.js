// Count only the active player's time, including the answer reveal.
function advanceClock(state,ms) {
  if (state.phase === 'count') {
    state.cnt -= ms;
    if (state.cnt <= 0) {
      state.phase = 'play';
      return 'next';
    }
  } else if (state.phase === 'play') {
    state.time[state.turn] -= ms;
    if (state.time[state.turn] <= 0) return 'finish';
    if (state.cover && (state.cover.ms -= ms) <= 0) {
      state.cover = null;
      return 'next';
    }
  }
}
export { advanceClock };
