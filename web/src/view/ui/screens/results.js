import { show, $, el } from "../renderer.js";
import { winner } from "../../../model/game/scoring.js";
import { isQ, parca } from "../../../model/vocab/categories.js";

let session;
function bindResults(actions) { ({ session } = actions); }

function renderEnd(){
  show("end");
  if(session.S.names.length>1){
    const w=winner(session.S);
    document.body.dataset.win=w;
    $("endT").textContent=session.me==="both"?session.S.names[w]+" kazandı!":session.me===w?"Kazandın!":session.S.names[w]+" kazandı";
    $("endS").textContent=`Doğrular: ${session.S.names[0]} ${session.S.score[0]}, ${session.S.names[1]} ${session.S.score[1]}. `;
  }else{
    $("endT").textContent=session.S.score[0]+(isQ(session.S.lv)?" soru bildin":parca(session.S.lv).some(isQ)?" doğru bildin":" kelime bildin");
    $("endS").textContent="";
  }
  if(session.S.ans)$("endS").append("Son cevap: ",el("b",session.S.ans));
  $("end").classList.toggle("solo",session.S.names.length<2);
  document.querySelectorAll("#end .seat").forEach((L,i)=>{
    L.hidden=i>=session.S.names.length;
    if(L.hidden)return;
    L.querySelector(".cam span").textContent=session.S.names[i][0].toLocaleUpperCase("tr");
    L.querySelector(".who b").textContent=session.S.names[i];
    L.querySelector(".who small").textContent=session.S.wins?session.S.wins[i]+" galibiyet":"";
    L.classList.toggle("on",session.S.names.length>1&&i!==session.S.turn);
  });
  const rnd=!!session.Rm&&session.Rm.mode==="random";
  // Rövanş ve başka seviye: ikisinden biri basınca ikisi için de olur
  $("bAgain").hidden=$("bRoom").hidden=!!session.Rm&&!!session.Rm.gone;
  $("bNew").hidden=!rnd;
  $("endG").hidden=!(session.Rm&&session.Rm.gone);
  if(session.Rm&&session.Rm.gone)$("endG").textContent=session.Rm.gone+" ayrıldı.";
}


export { renderEnd, bindResults };
