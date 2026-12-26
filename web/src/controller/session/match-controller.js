import { submit, pass, play } from "../game/game-controller.js";
import { session } from "./runtime.js";
import { KAT, gecerli } from "../../model/vocab/categories.js";
import { setCfg, showRoom } from "./room-controller.js";
import { chat } from "./chat-controller.js";
import { net } from "../network/peer.js";
import { toast } from "../../view/ui/components/notifications.js";
import { voice } from "../audio/voice.js";
import { render } from "../../view/ui/screens/game.js";

function fromGuest(d){
  if(d.t==="ans"&&Array.isArray(d.texts))submit(1,d.qid,d.texts.slice(0,5).map(x=>String(x).slice(0,300)),!!d.final,d.pas,d.ses===true);
  else if(d.t==="pass")pass(1,d.qid);
  else if(d.t==="cfg"&&!session.S&&session.Rm&&d.o&&typeof d.o==="object"){
    const {lv,tog,dir,sec,art}=d.o,o={};
    if(KAT.includes(tog))return setCfg({tog},1);
    if(lv===null||gecerli(lv))o.lv=lv;
    if(["de","tr","mix"].includes(dir))o.dir=dir;
    if([30,45,60,90].includes(sec))o.sec=sec;
    if(typeof art==="boolean")o.art=art;
    setCfg(o,1);
  }
  else if(d.t==="again"||d.t==="room")afterGame(d.t,1);
  else chat.al(d);
}
// Maç bitince: "again" rövanş, "room" birlikte seviye seçimine dönüş
function afterGame(k,who){
  if(session.me===1)return net.send({t:k});
  if(!session.S||session.S.phase!=="end"||!session.Rm||session.Rm.gone)return;
  if(net.role==="host"){
    const m=session.Rm.names[who]+(k==="again"?" rövanş başlattı.":" kategori seçimine döndü.");
    if(who)toast(m);else net.send({t:"say",m});
  }
  if(k==="again")play();else{
    session.Rm.by=null;
    showRoom()
  }
}
function fromHost(d){
  if(d.t==="room"){
    const first=!session.Rm;
    session.Rm=d.r;
    showRoom();
    if(first)voice.sync()
  }
  else if(d.t==="state"){
    session.S=d.s;
    render()
  }
  else if(d.t==="say")toast(String(d.m).slice(0,80));
  else chat.al(d);
}

export { fromGuest, afterGame, fromHost };
