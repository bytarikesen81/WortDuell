import { voice } from "../audio/voice.js";
import { $, screenState } from "../../view/ui/renderer.js";
import { toast } from "../../view/ui/components/notifications.js";
import { live, rid } from "./presence.js";
import { isQ, ortak, gecerli, KAT } from "../../model/vocab/categories.js";
import { ask } from "../../view/ui/components/dialogs.js";
import { net, diri, full, bagla } from "./peer.js";
import { drawPick } from "../../view/ui/screens/selection.js";
import { ear } from "../audio/recognition.js";
import { fromGuest, fromHost } from "../session/match-controller.js";
import { nick } from "../../model/session/player.js";
import { session } from "../session/runtime.js";
import { play } from "../game/game-controller.js";
import { hat } from "./relay.js";
import { lobby } from "../../view/ui/screens/lobby.js";

/* ---------- Rastgele rakip ----------
Arayan herkes listeye girer. Aynı şeyi arayan iki kişiden sonra gelen, önce bekleyene bağlanır; önce bekleyen oyunu yönetir. */
const find={
  on:false,
  k:null,
  d:"de",
  since:0,
  busy:null,
  skip:new Map(),
  // Canlı listeye henüz bağlanılmadıysa hata verme: bağlanınca f kendiliğinden çalışır
  ready(f){
    if(voice.pick.hear===null||voice.pick.talk===null){
      $("fHear").classList.toggle("warn",voice.pick.hear===null);
      $("fTalk").classList.toggle("warn",voice.pick.talk===null);
      toast("Önce yukarıdan ses seçimlerini yap.");
      $("voices").scrollIntoView({block:"center"});
      return false;
    }
    if(live.ok)return true;
    const b=this.bek={},t0=Date.now();
    let y=0,ok=0; // bağlanınca kimlerin beklediği gelsin diye bir saniye daha
    const t=setInterval(()=>{
      if(this.bek!==b||$("pick").hidden)return clearInterval(t);
      const n=Date.now()-t0;
      if(live.ok){
        if(!ok)ok=n;else if(n-ok>900){
          clearInterval(t);
          this.bek=null;
          $("toast").hidden=true;
          f()
        }
      }
      else if(n>25000){
        clearInterval(t);
        this.bek=null;
        toast("Bu internetten rakip listesine bağlanılamadı. Başka bir internetle dene ya da oda kurup kodu arkadaşına gönder.")
      }
      else if(n>=y){
        y+=4000;
        toast("Bağlanılıyor, birkaç saniye bekle.")
      }
    },150);
    return false;
  },
  // Düğmeye basınca: o seviyede bekleyen varsa önce sor, yoksa aramaya başla
  pick(k,d){
    if(!this.ready(()=>this.pick(k,d)))return;
    if(isQ(k))d="tr";
    // Aynısını bekleyen yoksa ortak kategorisi olan da olur
    const o=live.waiting().filter(o=>o.d===d&&ortak(k,o.k)&&!(this.skip.get(o.i)>Date.now())).sort((a,b)=>(b.k===k)-(a.k===k)||a.t-b.t)[0];
    o?ask.join(o,o.k===k?null:{k,d}):this.start(k,d);
  },
  async start(k,d){
    if(!this.ready(()=>this.start(k,d)))return;
    this.stop();
    this.on=true;
    this.k=k;
    this.d=d;
    screenState.pickSet=k==="*"?null:k;
    if(screenState.pickSet&&!isQ(k))screenState.pickDir=d;
    this.since=Date.now();
    const mark=this.mark={};
    net.close();
    net.name=$("n3").value.trim()||"Oyuncu";
    drawPick();
    try{await Promise.all([net.load(),ear.warm(d)])}catch(e){
      if(this.mark===mark){
        this.stop();
        drawPick();
        toast("Bağlantı kurulamadı.")
      }
      return
    }
    if(this.mark!==mark)return;
    if(location.protocol!=="file:")ear.stop();
    const id="wortduell-q-"+rid(16),p=net.peer=new Peer(id);
    diri(p);
    p.on("open",()=>{
      if(net.peer!==p||!this.on||live.q)return;
      live.q={k,d,t:Date.now(),p:id,n:net.name};
      live.pub();
      drawPick();
      this.go()
    });
    p.on("error",e=>{
      if(net.peer!==p||net.conn)return;
      if(e.type==="peer-unavailable"){if(this.busy)this.busy.x.yedek()}
      else if(!live.q){
        this.stop();
        net.close();
        drawPick();
        toast("Bağlantı kurulamadı, tekrar dene.")
      }
    });
    p.on("call",c=>net.conn&&c.peer===net.conn.peer?net.onCall(c):c.close());
    const gelen=c=>{
      c.on("data",m=>{
        if(!m||typeof m!=="object")return;
        if(net.conn===c)return fromGuest(m);
        if(m.t!=="hi")return;
        if(!this.on||this.busy||net.conn)return full(c);
        // eşleşme: bekleyen (biz) oyunu yönetir
        const n=nick(m.name,"Rakip"),g=m.q||{},gk=gecerli(g.k)?g.k:null,pk=k!=="*"?{k:(gk&&ortak(k,gk))||k,d}:gk?{k:gk,d:["de","tr","mix"].includes(g.d)?g.d:"de"}:{k:KAT[Math.random()*KAT.length|0],d:"de"};
        this.stop();
        net.role="host";
        session.me=0;
        net.wire(c);
        session.Rm={mode:"random",code:"",names:[net.name,n],wins:[0,0],cfg:{lv:pk.k,dir:pk.d,sec:45,art:false}};
        c.send({t:"rnd",names:session.Rm.names});
        this.voice();
        play();
      });
    };
    p.on("connection",gelen);
    hat.bekle(id,gelen);
  },
  go(){
    if(!this.on||this.busy||!live.q||net.conn)return;
    const my=live.q,now=Date.now();
    const c=live.waiting().filter(o=>(my.k==="*"||o.k==="*"||(o.d===my.d&&ortak(my.k,o.k)))&&(o.t<my.t||(o.t===my.t&&o.i<live.id))&&!(this.skip.get(o.i)>now))
    .sort((a,b)=>(b.k===my.k)-(a.k===my.k)||a.t-b.t)[0];
    if(!c)return;
    const b=this.busy={i:c.i,n:c.n};
    b.t=setTimeout(()=>{if(this.busy===b)this.fail()},11000);
    b.x=bagla(c.p,x=>{
      if(this.busy!==b)return x.close();
      b.x=x;
      x.on("data",m=>{
        if(!m)return;
        if(net.conn===x)return fromHost(m);
        if(this.busy!==b)return;
        if(m.t==="full")this.fail();
        else if(m.t==="rnd"){
          this.busy=null;
          clearTimeout(b.t);
          this.stop();
          net.role="guest";
          session.me=1;
          net.wire(x);
          session.Rm={mode:"random",code:"",names:Array.isArray(m.names)?m.names.map(s=>nick(s,"Rakip")):[],wins:[0,0]};
          lobby("Rakip bulundu","","Oyun başlıyor.",false);
          this.voice();
        }
      });
      x.on("close",()=>{if(this.busy===b)this.fail()});
      x.send({t:"hi",name:net.name,q:{k:my.k,d:my.d}});
    });
  },
  fail(){
    const b=this.busy;
    if(!b)return;
    clearTimeout(b.t);
    this.busy=null;
    this.skip.set(b.i,Date.now()+6000);
    b.x.close();
    setTimeout(()=>this.go(),300)
  },
  voice(){
    voice.hear=voice.pick.hear;
    voice.talk=voice.pick.talk;
    voice.sync()
  },
  stop(){
    const b=this.busy;
    this.busy=this.bek=null;
    if(b){
      clearTimeout(b.t);
      b.x.close()
    }
    this.on=false;
    this.mark=null;
    if(live.q){
      live.q=null;
      live.pub()
    }
  }
};

export { find };
