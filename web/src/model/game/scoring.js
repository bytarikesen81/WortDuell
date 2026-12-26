function scoreAnswer(state) {
  state.score[state.turn]++;
  if (state.names.length > 1) state.turn = 1 - state.turn;
}
function winner(state) {
return state.names.length > 1 ? 1 - state.turn : null;
}
export { scoreAnswer, winner };
