import { voice, denet } from "./voice.js";
import { mine, session } from "../session/runtime.js";
import { norm } from "../../model/validation/normalizer.js";
import { heard } from "../../view/ui/screens/game.js";
import { answer } from "../game/answer-controller.js";
import { pasDedi } from "../../model/validation/validator.js";
import { toast } from "../../view/ui/components/notifications.js";

/* ---------- Kulak ----------
Ses tanıma oturumu yeni soruda yeniden başlatılmaz. Dil değişince, tarayıcı oturumu kapatınca ve söz bitince yenilenir:
Chrome Almancada bir sözü bitmiş sayınca aynı oturum açık görünüp bir daha hiçbir şey yazmıyor (yenile).
Türkçede bu olmuyor; orada yeni oturum ilk kelimeyi daha çok kaçırdığı için yalnızca takılırsa yenilenir.
"skip": önceki soruda söylenmiş kelimeler yeni soruya sayılmasın diye atlanan kısım.
Telefonda rakibe ses gitmiyorsa dinleme yalnızca sıra sendeyken açılır. */
const PHONE=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const NOMIC="Bu tarayıcıda sesli cevap çalışmıyor. Oyunu Chrome ya da Edge ile aç.";
const ear={
  R:window.SpeechRecognition||window.webkitSpeechRecognition,
  on:false,
  can:false,
  rec:null,
  lang:null,
  qid:null,
  seen:{b:0,w:[]},
  skip:{b:0,w:[]},
  err:"",
  wait:null,
  bad:0,
  sound:false,
  test:null,
  later:0,
  quiet:0,
  duydu:0,
  start(){
    if(!this.on||!this.lang||this.rec)return;
    const r=this.rec=new this.R(),t0=Date.now();
    let got=false,why="";
    r.lang=this.lang;
    r.continuous=!PHONE||voice.hep();
    r.interimResults=true;
    r.maxAlternatives=5;
    this.seen={b:0,w:[]};
    this.skip={b:0,w:[]};
    r.onstart=()=>{
      this.ready();
      if(this.test)this.test("on")
    };
    r.onsoundstart=r.onspeechstart=()=>{
      this.sound=true;
      r.ses=Date.now();
      if(this.test)this.test("sound")
    };
    r.onresult=e=>{
      got=this.sound=true;
      this.bad=0;
      this.duydu=Date.now();
      if(this.rec===r&&r.lang===this.lang)this.result(e);
      r.soz=true;
      this.bos=false;
      if(this.rec===r&&r.continuous&&!this.test&&r.lang==="de-DE"&&e.results[e.results.length-1].isFinal)this.yenile();
    };
    r.onerror=e=>{
      why=e.error;
      // Telefon mikrofonu ikisine birden vermediyse dinlemeyi kapatma, sırayla kullanmaya geç
      if(voice.cift()&&!r.cut&&mine()&&(why==="audio-capture"||(why==="aborted"&&denet.eksi())))return voice.tekle();
      if(why==="not-allowed")this.fail("Mikrofon izni kapalı. Adres çubuğunun solundaki simgeden mikrofona izin ver, sayfayı yenile.");
      else if(why==="audio-capture")this.fail("Mikrofon bulunamadı. Takılı ve açık mı diye bak.");
      else if(why==="service-not-allowed"||why==="language-not-supported")this.fail(NOMIC);
      // Başka bir sekme dinlemeye başlayınca tarayıcı bunu keser: sıra bizde değilse ona bırak
      else if(why==="aborted"&&!r.cut&&!mine()&&!this.test){
        this.lang=null;
        this.ready()
      }
    };
    r.onend=()=>{
      if(this.rec===r)this.rec=null;
      // Tek kopmada vazgeçme; üst üste olursa söyle
      if(!r.cut&&!got&&(why==="network"||(why!=="no-speech"&&why!=="aborted"&&Date.now()-t0<1000))&&++this.bad>=4)
      return this.fail(why==="network"?"Ses tanıma servisine ulaşılamadı. İnterneti kontrol et ya da Chrome veya Edge ile aç.":NOMIC);
      setTimeout(()=>this.start(),150+this.bad*300);
    };
    try{r.start()}catch(e){
      this.rec=null;
      this.fail("Mikrofon açılamadı. Sayfayı yenileyip tekrar dene.")
    }
  },
  // Yenisi eskisi kapanmadan açılır ki arada söylenen kaçmasın
  yenile(){
    const r=this.rec;
    if(!r||!this.on||!this.lang)return;
    r.cut=true;
    this.rec=null;
    this.start();
    r.abort()
  },
  cut(){if(this.rec){
    this.rec.cut=true;
    this.rec.abort()
  }},
  result(e){
    // Tarayıcı bitmemiş sözü parçalara bölüp sonra birleştirebiliyor: bitmemiş bütün parçalara tek söz gibi bak
    const n=e.results.length,b=Math.min(this.seen.b,e.resultIndex),part=[];
    let nb=b,fin=true;
    for(let i=b;i<n;i++){
      const x=e.results[i];
      if(!x.isFinal)fin=false;else if(nb===i)nb++;
      part.push([...x].map(v=>v.transcript.trim().split(/\s+/).filter(Boolean)))
    }
    const tops=p=>p.flatMap(a=>a[0]||[]),duz=w=>w.map(s=>norm(s,"de")),top=tops(part);
    if(!top.length)return;
    // Tarayıcı eski sözleri sonradan değiştirebiliyor; yalnızca aynı kalan baş kısmı atla
    const w=duz(top),old=this.skip.b===b?this.skip.w:[];
    let drop=0;
    while(drop<old.length&&old[drop]===w[drop])drop++;
    this.seen={b:nb,w:duz(tops(part.slice(nb-b)))};
    if(this.test)return this.test("text",top.join(" "));
    if(this.qid===null)return;
    const all=[top];
    part.forEach((a,j)=>a.slice(1).forEach(v=>all.push([...tops(part.slice(0,j)),...v,...tops(part.slice(j+1))])));
    // İlk tahminde yeni söz yoksa ötekilere de bak, ama yalnızca eski sözün aynısıyla başlayıp devam edenlere
    const devam=a=>w.length>drop||duz(a).slice(0,drop).join(" ")===old.slice(0,drop).join(" ");
    const t=all.filter(devam).map(w=>w.slice(drop).join(" ")).filter(Boolean);
    if(!t.length)return;
    const q=this.qid;
    clearTimeout(this.quiet);
    heard("“"+t[0]+"”",true);
    clearTimeout(this.later);
    answer(q,t,fin,session.sayPas,true);
    // "pas" dedikten sonra tarayıcının cümleyi bitirmesini bekleme
    if(session.sayPas&&!fin&&pasDedi(t))this.later=setTimeout(()=>{if(this.qid===q)answer(q,t,true,true,true)},700);
  },
  ready(){if(this.wait)this.wait()},
  fail(m){
    this.on=false;
    this.err=m;
    this.bad=0;
    this.ready();
    if(this.test)return this.test("fail",m);
    toast(m);
    if(mine())heard("Sesli cevap kapalı, cevabını yaz.");
  },
  hint(){
    return this.on?"Dinliyorum, söyle"+(session.sayPas?". Geçmek için “weiter” ya da “pas” de":""):this.err?"Sesli cevap kapalı, cevabını yaz.":"Mikrofon kapalı, cevabını yaz."
  },
  use(lang){
    this.lang=lang;
    if(!this.rec)this.start();else if(this.rec.lang!==lang)this.cut()
  },
  listen(lang,qid){
    this.qid=qid;
    this.skip={...this.seen};
    this.use(lang);
    // Tek heceli kelimeyi tarayıcı bazen hiç yazmıyor
    clearTimeout(this.quiet);
    if(this.on)this.quiet=setTimeout(()=>{
      if(this.on&&this.qid===qid&&mine())heard(this.sound?"Duyamadıysam bir daha söyle ya da yaz.":"Sesin gelmiyor, mikrofonunu kontrol et ya da yaz.",this.sound)
    },this.sound?4000:6000);
  },
  mute(){
    this.qid=null;
    clearTimeout(this.later);
    clearTimeout(this.quiet);
    if(PHONE&&!voice.hep()){
      this.lang=null;
      this.cut()
    }else if(this.rec&&this.rec.soz&&this.lang==="de-DE")this.yenile()
  },
  stop(){
    this.qid=null;
    this.lang=null;
    clearTimeout(this.later);
    this.cut()
  },
  // Oyun saati başlamadan izni bir kez al. Mikrofon takılırsa oyun onu beklemez, yazarak oynanır;
  // sonradan açılırsa dinleme kendiliğinden başlar. Uzun bekleme yalnızca izin ilk kez sorulurken.
  warm(dir){
    this.ready();
    if(!this.on||(this.rec&&this.lang))return Promise.resolve();
    return new Promise(ok=>{
      let t=0;
      const son=()=>{
        clearTimeout(t);
        if(this.wait===son)this.wait=null;
        ok()
      },en=ms=>{
        clearTimeout(t);
        t=setTimeout(son,ms)
      };
      this.wait=son;
      en(this.asked?2500:8000);
      this.asked=true;
      try{
        navigator.permissions.query({name:"microphone"}).then(p=>{if(this.wait===son&&p.state!=="prompt")en(2500)},()=>{})
      }catch(e){}
      this.use(langOf(dir==="mix"?"de":dir));
    });
  },
  // Bir maçta mikrofon hata verip kapandıysa sonraki maçta yeniden dene
  ac(){if(this.can&&!this.on){
    this.on=true;
    this.err="";
    this.bad=0
  }}
};
const langOf=dir=>dir==="de"?"tr-TR":"de-DE";

export { PHONE, NOMIC, ear, langOf };
