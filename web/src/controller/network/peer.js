import { kitap } from "./loader.js";
import { ask, gitti } from "../../view/ui/components/dialogs.js";
import { hat } from "./relay.js";
import { denet, voice } from "../audio/voice.js";
import { sesHat } from "../audio/relay.js";
import { $, screenState } from "../../view/ui/renderer.js";
import { goHome } from "../game/game-controller.js";
import { chat } from "../session/chat-controller.js";
import { toast } from "../../view/ui/components/notifications.js";
import { session } from "../session/runtime.js";
import { renderEnd } from "../../view/ui/screens/results.js";
import { stopClock } from "../game/timer-controller.js";
import { ear } from "../audio/recognition.js";
import { openPick } from "../../view/ui/screens/selection.js";
import { showRoom } from "../session/room-controller.js";

const full=c=>{
  if(c.open)c.send({t:"full"});
  setTimeout(()=>c.close(),500)
};
const net={
  role:null,
  peer:null,
  conn:null,
  name:"",
  code:"",
  mic:null,
  calls:[],
  send(m){
    const c=this.conn;
    if(!c||!c.open)return;
    // Yedek hatta saat saniyede 4 kez gider, soru ya da sıra değişince hemen
    if(c.yavas&&m.t==="state"){
      const s=m.s,k=[s.phase,s.qid,s.turn,!!s.cover,s.score].join(),n=Date.now();
      if(k===c.sonK&&n-c.sonT<250)return;
      c.sonK=k;
      c.sonT=n
    }
    c.send(m);
  },
  async load(){
    if(window.Peer)return;
    await kitap("peerjs@1.5.4/dist/peerjs.min.js");
  },
  close(){
    const p=this.peer;
    this.role=this.peer=this.conn=null;
    this.hang();
    ask.close();
    hat.sus();
    if(p)p.destroy();
  },
  // Bütün ses bağlantılarını kapatır, mikrofonu bırakır
  hang(){
    this.calls.forEach(c=>c.close());
    this.calls=[];
    if(this.mic)this.mic.getTracks().forEach(t=>t.stop());
    this.mic=null;
    denet.kapat();
    sesHat.kapat();
    $("rival").srcObject=null;
  },
  err(e){
    goHome({"peer-unavailable":"Bu kodla açık bir oda yok. Kodu kontrol et.","unavailable-id":"Oda kodu dolu çıktı, tekrar dene."}[e&&e.type]||"Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
  },
  // Rakibin interneti koparsa ya da telefonu kapanırsa "close" gelmeyebilir: 12 saniye ses çıkmazsa ayrıldı say
  nabiz(c){
    let miss=-1,last=Date.now();
    c.on("data",d=>{if(d&&d.t==="ping")miss=0;else if(miss>0)miss=0});
    const t=setInterval(()=>{
      if(this.conn!==c)return clearInterval(t);
      const n=Date.now();
      if(n-last>5000&&miss>0)miss=0;
      last=n; // bu cihaz uyumuşsa rakibi suçlama
      if(c.open)c.send({t:"ping"});
      if(miss>=0&&++miss>6){
        clearInterval(t);
        c.close();
        if(this.conn===c)c.emit("close")
      }
    },2000);
  },
  wire(c){
    this.conn=c;
    ask.close();
    this.nabiz(c);
    chat.sifir();
    setTimeout(()=>{if(this.conn===c)this.send({t:"sohbet"})},1000);
    if(c.yavas){
      c.on("data",m=>{if(m&&m.t==="ses"&&this.conn===c)sesHat.al(m)});
      if(sesHat.var())sesHat.kur();else setTimeout(()=>{
        if(this.conn===c&&(voice.hear||voice.talk))toast("Bu tarayıcıda rakiple sesli konuşma çalışmıyor. Chrome ya da Edge ile dene.")
      },1500);
    }
    c.on("close",()=>{
      if(this.conn!==c)return;
      const who=(session.Rm&&session.Rm.names[1-session.me])||(session.S&&session.S.names[1-session.me])||"Rakibin";
      if(session.Rm&&session.Rm.mode==="random"){
        if(session.S&&session.S.phase==="end"){
          session.run++;
          this.close();
          session.Rm.gone=who;
          renderEnd();
          gitti(who,"Rövanş için yeni bir rakip bulabilirsin.");
          return
        }
        session.run++;
        stopClock();
        ear.stop();
        this.close();
        session.S=null;
        session.Rm=null;
        screenState.shownPhase="";
        screenState.shownQ=-1;
        openPick();
        gitti(who,"Maç yarıda kaldı. Yeni bir rakip arayabilirsin.");
        return;
      }
      if(this.role!=="host"||!session.Rm){
        const vardi=!!session.Rm,m=vardi?who+" ayrıldı, oda kapandı.":"Oda kapandı.";
        goHome(m);
        if(vardi)gitti(who,"Oda kapandı. Yeni bir oda kurabilirsin.");else toast(m);
        return
      }
      this.conn=null;
      this.hang();
      session.run++;
      session.Rm.names[1]=null;
      session.Rm.by=null;
      session.Rm.left=who;
      session.Rm.wins=[0,0];
      showRoom();
      gitti(who,"Oda açık duruyor, aynı kodla tekrar girebilir.");
    })
  },
  onCall(k){
    if(k.metadata&&k.metadata.k==="cam")return k.close(); // kamera yok; eski sürümden gelebilir
    k.answer();
    this.calls.push(k);
    k.on("stream",s=>{
      const a=$("rival");
      a.srcObject=s;
      a.muted=!voice.hear;
      a.play().catch(()=>{});
    });
  }
};
// Önce doğrudan bağlanmayı dener; 3 saniyede olmazsa yedek hattı da açar, hangisi önce açılırsa onu verir
function bagla(a,cb){
  let bitti=false,h=null;
  const x=net.peer.connect(a,{reliable:true});
  const ok=c=>{
    if(bitti)return c.close();
    bitti=true;
    clearTimeout(t);
    if(c!==x&&x)x.close();else if(h&&c!==h)h.close();
    cb(c)
  };
  const yedek=()=>{
    if(bitti||h)return;
    h=hat.ac(a,net.peer.id||"");
    h.on("open",()=>ok(h))
  },t=setTimeout(yedek,3000);
  if(x)x.on("open",()=>ok(x));
  return {yedek,close(){
    if(bitti)return;
    bitti=true;
    clearTimeout(t);
    if(x)x.close();
    if(h)h.close()
  }};
}
// Bekleyenin sunucuyla bağı koparsa (sekme arkada kalınca olabiliyor) kendiliğinden yeniden bağlan
const diri=p=>p.on("disconnected",()=>setTimeout(()=>{if(net.peer===p&&p.disconnected&&!p.destroyed)p.reconnect()},1500));

export { full, net, bagla, diri };
