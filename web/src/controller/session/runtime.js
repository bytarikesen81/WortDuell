// One active session per tab. Keep the host engine private to the game controller.
const session = {sayPas:false,S:null, me:'both', Rm:null, run:0, want:{lv:null,dir:'de'}};
const mine=()=>session.S&&session.S.phase==="play"&&!session.S.cover&&(session.me==="both"||session.me===session.S.turn);

export { session, mine };
