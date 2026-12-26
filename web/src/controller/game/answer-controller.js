import { mine, session } from "../session/runtime.js";
import { net } from "../network/peer.js";
import { submit } from "./game-controller.js";

function answer(qid,texts,final,pas,ses){
  if(!mine())return;
  if(session.me===1)net.send({t:"ans",qid,texts:texts.slice(0,5),final,pas,ses});
  else submit(session.S.turn,qid,texts,final,pas,ses);
}

export { answer };
