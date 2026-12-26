import { session } from "./runtime.js";
import { createRoom } from "../../model/session/room.js";
import { stopClock } from "../game/timer-controller.js";
import { screenState, $ } from "../../view/ui/renderer.js";
import { ear, PHONE } from "../audio/recognition.js";
import { renderRoom, lobby } from "../../view/ui/screens/lobby.js";
import { net, diri, full, bagla } from "../network/peer.js";
import { voice } from "../audio/voice.js";
import { degis } from "../../model/vocab/categories.js";
import { fromGuest, fromHost } from "./match-controller.js";
import { nick } from "../../model/session/player.js";
import { toast } from "../../view/ui/components/notifications.js";
import { hat } from "../network/relay.js";
import { live } from "../network/presence.js";
import { goHome } from "../game/game-controller.js";

function openRoom(names,mode,code){
  session.Rm=createRoom(names,mode,code,session.want);
  session.want={lv:null,dir:"de"};
  showRoom();
}
function showRoom(){
  stopClock();
  session.S=null;
  screenState.shownPhase="";
  screenState.shownQ=-1;
  if(location.protocol!=="file:")ear.stop();else ear.mute();
  renderRoom();
  if(net.role==="host")net.send({t:"room",r:session.Rm});
  if(PHONE)voice.sync();
}
// Seviyeyi, yönü, süreyi odadaki iki kişi de değiştirebilir; ayarı oda sahibi tutar
function setCfg(o,who=0){
  if(!session.Rm)return;
  if(session.me===1)return net.send({t:"cfg",o});
  if(o.tog)o={lv:degis(session.Rm.cfg.lv,o.tog)};
  // Yön değişince eski yönde seçilenler kalkar
  if(o.dir&&o.dir!==session.Rm.cfg.dir&&!("lv" in o))o={...o,lv:null};
  Object.assign(session.Rm.cfg,o);
  if(net.role==="host"&&"lv" in o)session.Rm.by=o.lv?session.Rm.names[who]:null;
  renderRoom();
  if(net.role==="host")net.send({t:"room",r:session.Rm});
}
const ID=c=>"wortduell-tr-de-"+c;
const newCode=()=>Array.from({length:5},()=>"ABCDEFGHJKLMNPRSTUVYZ"[Math.random()*21|0]).join("");
const MIC="Tarayıcı mikrofon izni isterse “İzin ver”e bas. Oyun ondan sonra başlar.";
async function host(){
  net.close();
  voice.hear=voice.talk=true;
  net.name=$("n3").value.trim()||"Oyuncu 1";
  net.code=newCode();
  net.role="host";
  session.me=0;
  const code=net.code;
  lobby("Oda kuruluyor","",ear.on?MIC:"",false);
  try{await Promise.all([net.load(),ear.warm("de")])}catch(e){return net.err()}
  if(net.role!=="host"||net.code!==code)return;
  const p=net.peer=new Peer(ID(code));
  p.on("open",()=>{if(!session.Rm)openRoom([net.name,null],"online",code)});
  p.on("error",e=>{if(net.peer===p&&!net.conn&&!session.Rm)net.err(e)});
  diri(p);
  p.on("call",k=>net.conn&&k.peer===net.conn.peer?net.onCall(k):k.close());
  const gelen=c=>{
    c.on("data",d=>{
      if(!d||typeof d!=="object")return;
      if(net.conn===c)return fromGuest(d);
      if(d.t!=="hi")return;
      if(net.conn||!session.Rm)return full(c);
      net.wire(c);
      session.Rm.names[1]=nick(d.name,"Oyuncu 2");
      session.Rm.left=null;
      showRoom();
      voice.sync();
      toast(session.Rm.names[1]+" odaya girdi.");
    });
  };
  p.on("connection",gelen);
  hat.bekle(ID(code),gelen);
}
async function join(code){
  net.close();
  voice.hear=voice.talk=true;
  net.name=$("n3").value.trim()||"Oyuncu 2";
  net.role="guest";
  session.me=1;
  net.code=code;
  lobby("Odaya giriliyor",code,ear.on?MIC:"Bağlanıyor…",false);
  try{await Promise.all([net.load(),ear.warm("de")])}catch(e){return net.err()}
  if(net.role!=="guest"||net.code!==code)return;
  const p=net.peer=new Peer();
  let b=null;
  const yok=e=>{if(net.peer===p&&!net.conn)net.err(e)},late=setTimeout(yok,20000);
  // Oda bulunamadıysa kuranın sunucuyla bağı kopmuş olabilir: vazgeçmeden yedek hattan da sor
  p.on("error",e=>{
    if(net.peer!==p||net.conn)return;
    if(b&&e.type==="peer-unavailable"&&live.ok){
      b.yedek();
      setTimeout(()=>yok(e),5000)
    }else yok(e)
  });
  p.on("call",k=>net.conn&&k.peer===net.conn.peer?net.onCall(k):k.close());
  p.on("open",()=>{
    if(b||net.peer!==p)return;
    b=bagla(ID(code),c=>{
      if(net.peer!==p)return c.close();
      clearTimeout(late);
      net.wire(c);
      c.on("data",d=>{
        if(!d)return;
        if(d.t==="full"){
          net.conn=null;
          goHome("Bu oda dolu.")
        }
        else fromHost(d);
      });
      c.send({t:"hi",name:net.name});
    });
  });
  diri(p);
}
async function copyInvite(){
  const web=location.protocol.startsWith("http")&&!["localhost","127.0.0.1"].includes(location.hostname);
  const txt=web?location.origin+location.pathname+"?oda="+net.code:"Wortduell oda kodu: "+net.code;
  try{
    await navigator.clipboard.writeText(txt);
    toast("Davet kopyalandı, arkadaşına gönder.")
  }catch(e){toast(txt)}
}

export { openRoom, showRoom, setCfg, MIC, host, join, copyInvite };
