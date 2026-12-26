import { btn } from "../../view/ui/components/buttons.js";
import { $ } from "../../view/ui/renderer.js";
import { net } from "../network/peer.js";
import { PHONE, ear } from "./recognition.js";
import { session, mine } from "../session/runtime.js";
import { toast } from "../../view/ui/components/notifications.js";
import { sesHat } from "./relay.js";
import { captureAudio } from "./microphone.js";

/* Ses: "hear" rakibi duyma, "talk" sesinin rakibe gitmesi. Oyunun cevap dinlemesi (ear) bunlardan ayrıdır. */
const voice={
  hear:true,
  talk:true,
  ui(){
    btn("bHear",this.hear?"ses":"sesX",this.hear?"Rakibin sesini kapat":"Rakibin sesini aç",!this.hear,true);
    btn("bTalk",this.talk?"mik":"mikX",this.talk?"Sesim gitmesin":"Sesim gitsin",!this.talk,true);
    $("rival").muted=!this.hear;
    if(net.mic)net.mic.getAudioTracks().forEach(t=>t.enabled=this.talk);
  },
  /* Mikrofon hem oyuna hem rakibe aynı anda açıktır. Bazı telefonlar buna izin vermez; denet bunu fark ederse
  "tek" olur: sıra sendeyken oyun dinler, sıra rakipteyken sesin ona gider. Sayfa yeniden açılınca baştan denenir. */
  tek:false,
  yine:false,
  cift(){return PHONE&&!!net.mic&&!this.tek},
  hep(){return PHONE&&!this.tek&&this.talk&&!!net.conn}, // bilgisayardaki gibi: dinleme maç boyunca açık
  held(){
    return PHONE&&ear.on&&this.tek&&(this.match||(!!session.S&&(session.S.phase==="count"||mine())))
  },
  tekle(){
    if(this.tek)return;
    this.tek=true;
    try{sessionStorage.setItem("wd-tek","1")}catch(e){}
    this.sync();
    ear.cut();
    toast("Telefonun mikrofonu ikisine birden vermiyor. Sıra sendeyken oyun seni dinler, sıra rakipteyken sesin ona gider.");
  },
  // Sıra rakibe geçti: telefon konuşma kanalını susturduysa yeniden aç
  sira(){
    if(this.tek)return void setTimeout(()=>{if(!mine())this.sync()},250);
    setTimeout(()=>{
      const t=net.mic&&net.mic.getAudioTracks()[0];
      if(t&&!mine()&&(t.muted||t.readyState==="ended")){
        this.free();
        this.sync()
      }
    },700);
  },
  free(){
    denet.kapat();
    sesHat.sus();
    if(net.mic){
      net.mic.getTracks().forEach(t=>t.stop());
      net.mic=null
    }
    if(net.micCall){
      net.micCall.close();
      net.calls=net.calls.filter(k=>k!==net.micCall);
      net.micCall=null
    }
  },
  async sync(){ // bağlantı kurulunca ve düğmeye basınca
    this.ui();
    const c=net.conn;
    if(this.held()||(PHONE&&!this.talk))return this.free();
    if(this.busy){
      this.yine=true;
      return
    }
    if(!c||!this.talk||net.mic)return;
    this.busy=true;
    try{
      const s=await captureAudio();
      if(net.conn!==c||this.held()||(PHONE&&!this.talk))s.getTracks().forEach(t=>t.stop());
      else if(c.yavas){
        net.mic=s;
        await sesHat.gonder(s,c)
      }
      else{
        const k=net.peer.call(c.peer,s,{metadata:{k:"mic"}});
        if(k){
          net.mic=s;
          net.calls.push(net.micCall=k)
        }else s.getTracks().forEach(t=>t.stop())
      }
    }catch(e){
      if(net.conn===c){
        this.talk=false;
        toast("Mikrofona ulaşılamadı, sesin rakibine gitmiyor.")
      }
    }
    if(PHONE&&net.mic&&!this.tek)denet.ac(net.mic);
    this.busy=false;
    this.ui();
    if(this.yine){
      this.yine=false;
      this.sync()
    }
  }
};
/* Telefonda sıra sendeyken konuşman mikrofona geliyor ama oyun hiç kelime duymuyorsa, telefon dinlemeyi susturmuş demektir */
const denet={
  t:0,
  k:null,
  kac:0,
  iyi:false,
  eksi(){return ++this.kac>=(this.iyi?4:2)},
  ac(s){
    this.kapat();
    try{
      const x=sesHat.ac(),k=this.k=x.createMediaStreamSource(s),a=x.createAnalyser(),b=new Float32Array(a.fftSize=2048);
      k.connect(a);
      let ses=0,son=0,bas=Date.now();
      this.t=setInterval(()=>{
        const n=Date.now();
        if(!mine()||!ear.on||!voice.cift()){
          ses=0;
          bas=n;
          return
        }
        if(ear.duydu>bas){
          ses=0;
          bas=n;
          this.kac=0;
          this.iyi=true;
          return
        }
        a.getFloatTimeDomainData(b);
        let e=0;
        for(const v of b)e+=v*v;
        if(Math.sqrt(e/b.length)>.015){
          ses++;
          son=n
        }
        if((ses>=3&&n-son>1500)||ses>=25){
          ses=0;
          bas=n;
          if(this.eksi())voice.tekle()
        }
      },100);
    }catch(e){}
  },
  kapat(){
    clearInterval(this.t);
    if(this.k){
      this.k.disconnect();
      this.k=null
    }
  }
};

export { voice, denet };
