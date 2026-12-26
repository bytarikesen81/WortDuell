import { $, el } from "../../view/ui/renderer.js";
import { session, mine } from "../session/runtime.js";
import { answer } from "../game/answer-controller.js";
import { heard } from "../../view/ui/screens/game.js";
import { net } from "../network/peer.js";
import { pass } from "../game/game-controller.js";

function bindKeyboard(){
  $("ans").onsubmit=e=>{
    e.preventDefault();
    const v=$("txt").value.trim(),q=session.S&&session.S.qid;
    if(!v||!mine())return;
    answer(q,[v],true,true);
    setTimeout(()=>{
      if(session.S&&session.S.qid===q&&session.S.phase==="play"){
        heard("“"+v+"” olmadı, tekrar dene.");
        $("ans").classList.remove("no");
        void $("ans").offsetWidth;
        $("ans").classList.add("no");
        $("txt").select()
      }
    },session.me===1?400:0);
  };
  $("bPass").onclick=()=>{
    if(!mine())return;
    session.me===1?net.send({t:"pass",qid:session.S.qid}):pass(session.S.turn,session.S.qid)
  };
  for(const c of"äöüß"){
    const b=el("button",c,"mini");
    b.type="button";
    b.onclick=()=>{
      const t=$("txt");
      t.setRangeText(c,t.selectionStart,t.selectionEnd,"end");
      t.focus()
    };
    $("keys").append(b)
  }
}
export { bindKeyboard };
