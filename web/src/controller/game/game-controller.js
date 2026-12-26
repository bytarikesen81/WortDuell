import { createEngine } from "../../model/game/engine.js";
import { session } from "../session/runtime.js";
import { startClock, elapsed, stopClock } from "./timer-controller.js";
import { winner } from "../../model/game/scoring.js";
import { net } from "../network/peer.js";
import { render } from "../../view/ui/screens/game.js";
import { find } from "../network/matchmaking.js";
import { ear, PHONE } from "../audio/recognition.js";
import { screenState, show, $ } from "../../view/ui/renderer.js";
import { isQ } from "../../model/vocab/categories.js";
import { lobby } from "../../view/ui/screens/lobby.js";
import { MIC } from "../session/room-controller.js";
import { voice } from "../audio/voice.js";

let engine;
function begin(names,mode,cfg) {
  engine = createEngine(names,mode,cfg);
  session.S = engine.state;
  startClock(step);
  push();
}
function updateTime() {
  engine.advance(elapsed());
  if (session.S.phase === 'end') {
    stopClock();
    const index = winner(session.S);
    if (session.Rm && index !== null) {
      session.Rm.wins[index]++;
      session.S.wins = [...session.Rm.wins];
    }
  }
}
function step() {
  if (!session.S || session.S !== engine?.state || session.S.phase === 'end') return;
  updateTime();
  push();
}
function act(method,who,qid,...args) {
  if (!session.S || session.S !== engine?.state || session.S.phase !== 'play' || session.S.cover || session.S.turn !== who || session.S.qid !== qid) return;
  // Charge the outgoing player up to the exact input time.
  updateTime();
  if (session.S.phase === 'play') engine[method](who,qid,...args);
  push();
}
function submit(...args) { act('submit',...args); }
function pass(...args) { act('pass',...args); }
function push(){
  if(net.role==="host")net.send({t:"state",s:session.S});
  render();
}
function goHome(m){
  session.run++;
  stopClock();
  find.stop();
  ear.stop();
  net.close();
  session.S=null;
  session.Rm=null;
  screenState.shownLv=null;
  session.want={lv:null,dir:"de"};
  screenState.shownPhase="";
  screenState.shownQ=-1;
  show("home");
  $("msg").textContent=m||"";
  if(m)$("msg").scrollIntoView({block:"center"});
}
async function play(){
  const id=++session.run;
  const cfg={...session.Rm.cfg};
  if(isQ(cfg.lv)){
    cfg.dir="tr";
    cfg.art=false
  }
  ear.ac();
  if(ear.on&&!ear.rec)lobby("Mikrofon açılıyor","",MIC,false);
  if(PHONE){
    voice.match=true;
    voice.sync()
  }
  await ear.warm(cfg.dir);
  voice.match=false;
  if(id===session.run&&session.Rm){
    screenState.shownPhase="";
    begin([...session.Rm.names],session.Rm.mode,cfg)
  }
}

export { begin, submit, pass, goHome, play };
