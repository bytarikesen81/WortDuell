import { bip } from "../audio/effects.js";
import { ear, NOMIC } from "../audio/recognition.js";
import { mine, session } from "../session/runtime.js";
import { heard } from "../../view/ui/screens/game.js";
import { chat } from "../session/chat-controller.js";
import { $, el, screenState } from "../../view/ui/renderer.js";
import { ask } from "../../view/ui/components/dialogs.js";
import { voice } from "../audio/voice.js";
import { toast } from "../../view/ui/components/notifications.js";
import { btn, svg } from "../../view/ui/components/buttons.js";
import { copyInvite, setCfg, openRoom, host, join } from "../session/room-controller.js";
import { find } from "../network/matchmaking.js";
import { pickHead, openPick, drawPick } from "../../view/ui/screens/selection.js";
import { live } from "../network/presence.js";
import { net } from "../network/peer.js";
import { goHome, play } from "../game/game-controller.js";
import { drawHome } from "../../view/ui/screens/home.js";
import { KAT, isLv } from "../../model/vocab/categories.js";
import { deneme } from "../audio/microphone.js";
import { afterGame } from "../session/match-controller.js";

function bindEvents(){
  for(const e of["pointerdown","keydown"])addEventListener(e,()=>bip.wake(),true);
  // Ses geldiği halde uzun süre hiçbir şey yazılmadıysa oturum takılmıştır. Almancada yazı normalde 1 saniyede gelir;
  // üst üste boş kalırsa (yavaş internet olabilir) daha uzun beklenir
  setInterval(()=>{
    const r=ear.rec;
    if(r&&r.ses&&r.continuous&&!ear.test&&mine()&&Date.now()-Math.max(r.ses,ear.duydu)>(r.lang!=="de-DE"?7000:r.soz||ear.bos?4000:2000)){
      ear.bos=!r.soz;
      ear.yenile()
    }
  },250);
  ear.can=ear.on=!!ear.R;
  if(!ear.can)ear.err=NOMIC;
  /* "Pas" deyince geçme: herkes kendi cihazında açar */
  // Her açılışta kapalı başlar, seçim hatırlanmaz
  try{localStorage.removeItem("wd-pas")}catch(e){}
  document.querySelectorAll(".sayPas").forEach(c=>{
    c.checked=session.sayPas;
    c.closest("label").hidden=!ear.can;
    c.onchange=()=>{
      session.sayPas=c.checked;
      document.querySelectorAll(".sayPas").forEach(x=>x.checked=session.sayPas);
      if(mine()){
        heard(ear.hint(),ear.on);
        if(matchMedia("(pointer:fine)").matches&&!chat.yaziyor())$("txt").focus({preventScroll:true})
      }
    };
  });
  $("bYes").onclick=()=>ask.yes();
  $("bNo").onclick=()=>ask.no();
  try{voice.tek=sessionStorage.getItem("wd-tek")==="1"}catch(e){}
  $("bHear").onclick=()=>{
    voice.hear=!voice.hear;
    voice.ui()
  };
  $("bTalk").onclick=()=>{
    voice.talk=!voice.talk;
    voice.sync();
    if(voice.talk&&voice.held())toast("Sıra sendeyken mikrofon cevaplarını dinliyor. Sıra rakibe geçince sesin ona gider.")
  };
  btn("bChat","yaz","Sohbet",null,true);
  $("bChat").append(el("i"));
  chat.ui();
  $("bChat").onclick=()=>$("chat").hidden?chat.ac():chat.kapat();
  $("chatP").onclick=()=>chat.ac();
  $("bChatX").onclick=()=>{
    chat.kapat();
    $("bChat").focus()
  };
  $("chat").onkeydown=e=>{if(e.key==="Escape"){
    chat.kapat();
    $("bChat").focus()
  }};
  $("bSus").onclick=()=>{
    chat.sus=!chat.sus;
    chat.ui();
    toast(chat.sus?"Rakibinin mesajları artık gelmeyecek.":"Rakibinin mesajları yine gelecek.")
  };
  $("fChat").onsubmit=e=>{
    e.preventDefault();
    chat.yolla()
  };
  $("bInv").onclick=copyInvite;
  voice.ui();
  setInterval(()=>{if(find.on){
    find.go();
    if(!$("pick").hidden)pickHead()
  }},1000);
  voice.pick={hear:null,talk:null};
  try{
    const v=JSON.parse(localStorage.getItem("wd-ses"));
    if(v)for(const k of["hear","talk"])if(typeof v[k]==="boolean")voice.pick[k]=v[k]
  }catch(e){}
  [["fHear","hear","ses"],["fTalk","talk","mik"]].forEach(([f,k,ic])=>{
    $(f).querySelector("legend").insertAdjacentHTML("afterbegin",svg(ic));
    const bs=$(f).querySelectorAll("button"),ui=()=>bs.forEach(b=>b.setAttribute("aria-pressed",voice.pick[k]===(b.dataset.v==="1")));
    bs.forEach(b=>b.onclick=()=>{
      voice.pick[k]=b.dataset.v==="1";
      $(f).classList.remove("warn");
      ui();
      try{localStorage.setItem("wd-ses",JSON.stringify(voice.pick))}catch(e){}
    });
    ui();
  });
  $("bFind").onclick=openPick;
  $("bAny").onclick=function f(){
    if(!find.ready(f))return;
    const w=live.waiting().sort((a,b)=>a.t-b.t)[0];
    w?ask.join(w):find.start("*","de")
  };
  $("bPickX").onclick=()=>{
    if(find.on){
      find.stop();
      ear.stop();
      net.close();
      drawPick()
    }else goHome()
  };
  document.querySelectorAll("#pDirs button").forEach(b=>b.onclick=()=>{
    if(screenState.pickDir!==b.dataset.d)screenState.pickSet=null;
    screenState.pickDir=b.dataset.d;
    drawPick()
  });
  $("bSilP").onclick=()=>{
    screenState.pickSet=null;
    drawPick()
  };
  $("bGo").onclick=()=>{
    if(screenState.pickSet)find.pick(screenState.pickSet,screenState.pickDir)
  };
  addEventListener("pagehide",()=>{
    live.q=null;
    live.pub({x:1});
    if(net.peer)net.peer.destroy()
  });
  addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
  drawHome();
  document.querySelectorAll("#dirs button").forEach(b=>b.onclick=()=>setCfg({dir:b.dataset.d}));
  $("sSec").onchange=()=>setCfg({sec:+$("sSec").value});
  $("art").onchange=()=>setCfg({art:$("art").checked});
  $("bRnd").onclick=()=>{
    const o=KAT.filter(k=>k!==session.Rm.cfg.lv&&isLv(k)===(document.body.dataset.g==="s"));
    setCfg({lv:o[Math.random()*o.length|0]})
  };
  $("bSil").onclick=()=>setCfg({lv:null});
  $("bStart").onclick=()=>{if(session.Rm.cfg.lv&&session.Rm.names.every(Boolean))play()};
  $("bLocal").onclick=()=>{
    $("n1").value=$("n1").value||$("n3").value;
    $("dlg").showModal()
  };
  live.ui();
  live.start();
  $("bDlg").onclick=()=>$("dlg").close();
  $("fLocal").onsubmit=e=>{
    e.preventDefault();
    $("dlg").close();
    session.me="both";
    openRoom([$("n1").value.trim()||"Oyuncu 1",$("n2").value.trim()||"Oyuncu 2"],"local")
  };
  $("bSolo").onclick=()=>{
    session.me="both";
    openRoom([$("n3").value.trim()||"Sen"],"solo")
  };
  $("bHost").onclick=()=>host();
  $("fOnline").onsubmit=e=>{
    e.preventDefault();
    const c=$("code").value.trim().toLocaleUpperCase("en");
    if(!/^[A-Z]{5}$/.test(c)){
      $("msg").textContent="Oda kodu 5 harften oluşur.";
      return
    }
    $("msg").textContent="";
    join(c);
  };
  btn("bTry","mik","Mikrofonunu dene");
  $("bTry").lastChild.className="gen";
  $("bTry").onclick=()=>deneme.open();
  $("micDlg").onclose=()=>deneme.close();
  $("bRoom").onclick=()=>afterGame("room",0);
  $("bQuit").onclick=$("bLeave").onclick=$("bLogo").onclick=()=>goHome();
  $("bAgain").onclick=()=>afterGame("again",0);
  $("bNew").onclick=()=>{
    net.close();
    session.S=null;
    session.Rm=null;
    screenState.shownPhase="";
    screenState.shownQ=-1;
    openPick();
    find.start(find.k,find.d);
  };
  const heroH=()=>document.body.style.setProperty("--hero",document.querySelector(".hero").offsetHeight+document.querySelector("header").offsetHeight+"px");
  new ResizeObserver(heroH).observe(document.querySelector(".hero"));
  if(location.protocol==="file:")$("msg").textContent="Mikrofon iznini tekrar tekrar sormaması için oyunu Baslat.bat ile aç.";
  const oda=new URLSearchParams(location.search).get("oda");
  if(oda){
    $("code").value=oda.slice(0,5).toUpperCase();
    $("invite").textContent="Arkadaşın seni düelloya çağırdı. Adını yaz ve Katıl’a bas.";
    $("fOnline").scrollIntoView({block:"center"})
  }
}
export { bindEvents };
