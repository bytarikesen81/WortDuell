import { live, rid } from "./presence.js";

/* ---------- Yedek hat ----------
Farklı internetlerdeki iki tarayıcı her zaman doğrudan bağlanamıyor. O zaman oyun mesajları canlı listenin
aracılarından geçer. Aracılar herkese açık olduğu için mesajlar iki oyuncu arasında şifrelenir (ECDH + AES-GCM).
PeerJS bağlantısıyla aynı biçimde kullanılır: on, send, close, open, peer. Konuşma sesi de buradan geçer (sesHat). */
const HAT="wortduell-tr-de/v1/hat/";
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))),unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const hat={
  adr:new Set(),
  kutu:"",
  dinle:null,
  m:new Map(),
  // Saat ve nabız sürekli yenilenir; geri kalan her mesaj teslim onaylı gider
  yolla(a,o,q=1,tek){
    const s=JSON.stringify(o);
    (tek&&tek.connected?[tek]:live.cl).forEach(c=>{if(c.connected)c.publish(HAT+a,s,{qos:q})})
  },
  abone(a){
    this.adr.add(a);
    live.cl.forEach(c=>{if(c.connected)c.subscribe(HAT+a,{qos:1})})
  },
  birak(a){
    if(this.adr.delete(a))live.cl.forEach(c=>{if(c.connected)c.unsubscribe(HAT+a)})
  },
  sus(){
    for(const c of [...this.m.values()])c.close();
    for(const a of [...this.adr])this.birak(a);
    this.kutu="";
    this.dinle=null
  },
  // Oda kuran ve rakip bekleyen kendi adresini dinler
  bekle(a,f){
    if(this.kutu)this.birak(this.kutu);
    this.kutu=a;
    this.dinle=f;
    this.abone(a)
  },
  // Katılan, bekleyenin adresine bağlanır
  ac(a,pid){
    const id=rid(16),c=this.yeni(id,a,a);
    this.abone("m-"+id);
    const cal=async()=>{
      if(c.open||c.bitti)return;
      const k=await c.pub();
      if(!c.open&&!c.bitti)this.yolla(a,{c:id,o:1,k,p:pid});
      setTimeout(cal,1200)
    };
    cal().catch(()=>{});
    c.on("close",()=>this.birak("m-"+id));
    return c;
  },
  got(t,b,cl){
    if(b.length>9000)return;
    let m;
    try{m=JSON.parse(b.toString())}catch(e){return}
    if(!m||typeof m.c!=="string"||!/^[a-z0-9]{16}$/.test(m.c))return;
    const ev=t===HAT+this.kutu;
    let c=this.m.get(m.c);
    if(typeof m.d==="string"){
      if(c)c.al(m.d,cl);
      return
    }
    if(m.o!==1||typeof m.k!=="string"||m.k.length>120)return;
    if(ev){
      const cevap=()=>c.pub().then(k=>this.yolla("m-"+m.c,{c:m.c,o:1,k})).catch(()=>{});
      if(c){
        if(c.open)cevap();
        return
      }
      if(!this.dinle||this.m.size>20)return;
      c=this.yeni(m.c,"m-"+m.c,typeof m.p==="string"?m.p.slice(0,64):"");
      const f=this.dinle;
      c.kur(m.k).then(()=>{
        if(c.bitti)return;
        c.open=true;
        f(c);
        cevap()
      }).catch(()=>c.son());
    }else if(c&&!c.open&&!c.kuruluyor){
      c.kuruluyor=true;
      c.kur(m.k).then(()=>{if(!c.bitti){
        c.open=true;
        c.emit("open")
      }}).catch(()=>c.son());
    }
  },
  yeni(id,hedef,peer){
    const E={name:"ECDH",namedCurve:"P-256"},S=crypto.subtle,h={},cift=S.generateKey(E,false,["deriveKey"]);
    let no=0,durum=-1,enb=-1,key=null,git=Promise.resolve(),gel=Promise.resolve();
    const gor=new Set();
    const c={
      peer,
      open:false,
      yavas:true,
      bitti:false,
      on(k,f){
        (h[k]=h[k]||[]).push(f);
        return c
      },
      emit(k,v){(h[k]||[]).forEach(f=>f(v))},
      async pub(){return b64(await S.exportKey("raw",(await cift).publicKey))},
      async kur(k){
        key=await S.deriveKey({name:"ECDH",public:await S.importKey("raw",unb64(k),E,false,[])},(await cift).privateKey,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])
      },
      send(m){
        if(!key||c.bitti)return;
        const n=no++,s=JSON.stringify([n,m]);
        git=git.then(async()=>{
          const iv=crypto.getRandomValues(new Uint8Array(12)),x=new Uint8Array(await S.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(s))),u=new Uint8Array(12+x.length);
          u.set(iv);
          u.set(x,12);
          hat.yolla(hedef,{c:id,d:b64(u)},m.t==="ping"||m.t==="state"||m.t==="ses"?0:1,m.t==="ses"?c.yol:null)
        }).catch(()=>{});
      },
      // İki aracıdan da gelir: ilk gelen sayılır, tekrarı atılır. Oda ve maç durumunun eskisi de atılır
      al(d,cl){
        gel=gel.then(async()=>{
          let v;
          try{
            const u=unb64(d);
            v=JSON.parse(new TextDecoder().decode(await S.decrypt({name:"AES-GCM",iv:u.slice(0,12)},key,u.slice(12))))
          }catch(e){return}
          const [n,m]=v;
          if(c.bitti||!m||gor.has(n)||n<enb-300)return;
          c.yol=cl; // rakibe hızlı ulaşan aracı: ses yalnız ondan gider
          gor.add(n);
          enb=Math.max(enb,n);
          if(gor.size>600)for(const x of gor)if(x<enb-300)gor.delete(x);
          if(m.t==="state"||m.t==="room"){
            if(n<durum)return;
            durum=n
          }
          if(m.t==="son")c.son();else c.emit("data",m);
        }).catch(e=>console.error(e));
      },
      close(){
        if(c.bitti)return;
        if(c.open)c.send({t:"son"});
        c.son()
      },
      son(){
        if(c.bitti)return;
        c.bitti=true;
        c.open=false;
        hat.m.delete(id);
        c.emit("close")
      }
    };
    this.m.set(id,c);
    return c;
  }
};

export { HAT, b64, unb64, hat };
