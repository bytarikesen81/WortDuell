import { net } from "../network/peer.js";
import { b64, unb64 } from "../network/relay.js";
import { $ } from "../../view/ui/renderer.js";
import { voice } from "./voice.js";

/* ---------- Yedek hattan konuşma ----------
Mikrofon Opus'la sıkıştırılır (20 ms'lik parçalar), beşi bir pakette gider. Kimse konuşmuyorken paket gitmez. */
const sesHat={
  x:null,
  hazir:null,
  tur:0,
  dur:null,
  dec:null,
  out:null,
  ne:0,
  ts:0,
  var:()=>typeof AudioEncoder==="function"&&typeof AudioDecoder==="function"&&typeof AudioWorkletNode==="function",
  ac(){
    if(!this.x)this.x=new AudioContext({sampleRate:48000,latencyHint:"interactive"});
    if(this.x.state!=="running")this.x.resume().catch(()=>{});
    return this.x;
  },
  async gonder(s,c){
    this.sus();
    if(!this.var())return;
    const tur=++this.tur,x=this.ac();
    if(!this.hazir){
      const u=new URL("./packet.worklet.js",import.meta.url);
      this.hazir=x.audioWorklet.addModule(u);
      this.hazir.catch(()=>{this.hazir=null})
    }
    await this.hazir;
    if(tur!==this.tur||net.conn!==c)return;
    let kutu=[],once=null,sessiz=99,taban=.004,ts=0;
    const enc=new AudioEncoder({
      error:e=>console.error(e),
      output:k=>{
        const u=new Uint8Array(k.byteLength);
        k.copyTo(u);
        kutu.push(b64(u));
        if(kutu.length<5)return;
        const p=kutu;
        kutu=[];
        // Konuşma başlayınca bir önceki paket de gider, ilk hece kesilmesin
        if(sessiz<45){
          if(once){
            c.send({t:"ses",f:once});
            once=null
          }
          c.send({t:"ses",f:p})
        }else once=p;
      }
    });
    enc.configure({codec:"opus",sampleRate:48000,numberOfChannels:1,bitrate:20000});
    const kay=x.createMediaStreamSource(s),d=new AudioWorkletNode(x,"paket",{channelCount:1,channelCountMode:"explicit"}),g=x.createGain();
    g.gain.value=0;
    kay.connect(d).connect(g).connect(x.destination);
    d.port.onmessage=e=>{
      if(tur!==this.tur||enc.state!=="configured")return;
      const b=e.data;
      let t=0;
      for(const v of b)t+=v*v;
      t=Math.sqrt(t/b.length);
      taban=t<taban?Math.max(.0008,taban*.9+t*.1):Math.min(.01,taban*1.002); // ortamın kendi gürültüsü
      if(t>Math.max(.003,taban*2.2))sessiz=0;else sessiz++;
      const a=new AudioData({format:"f32-planar",sampleRate:48000,numberOfFrames:b.length,numberOfChannels:1,timestamp:ts,data:b});
      ts+=20000;
      enc.encode(a);
      a.close();
    };
    this.dur=()=>{
      d.port.onmessage=null;
      kay.disconnect();
      d.disconnect();
      g.disconnect();
      if(enc.state!=="closed")enc.close()
    };
  },
  // Hoparlör bağlanınca hazırlanır, ilk kelime kaçmasın
  kur(){
    const x=this.ac(),a=$("rival");
    if(!this.out){
      this.out=x.createMediaStreamDestination();
      a.srcObject=this.out.stream;
      a.muted=!voice.hear
    }
    if(a.paused)a.play().catch(()=>{});
    return x;
  },
  sus(){
    this.tur++;
    if(this.dur){
      this.dur();
      this.dur=null
    }
  },
  al(m){
    if(!Array.isArray(m.f)||!this.var())return;
    const x=this.kur();
    if(!this.dec||this.dec.state==="closed"){
      this.dec=new AudioDecoder({
        error:e=>console.error(e),
        output:a=>{
          const out=this.out,n=a.numberOfFrames,b=x.createBuffer(1,n,a.sampleRate);
          a.copyTo(b.getChannelData(0),{planeIndex:0,format:"f32-planar"});
          a.close();
          if(!out)return;
          const t=x.currentTime;
          if(this.ne<t+.01)this.ne=t+.14; // paketler düzensiz gelir: küçük pay bırak
          if(this.ne>t+.8)return; // çok biriktiyse at, gecikme büyümesin
          const q=x.createBufferSource();
          q.buffer=b;
          q.connect(out);
          q.start(this.ne);
          this.ne+=b.duration;
        }
      });
      this.dec.configure({codec:"opus",sampleRate:48000,numberOfChannels:1});
    }
    for(const f of m.f.slice(0,10))if(typeof f==="string"&&f.length<2000)try{
      this.dec.decode(new EncodedAudioChunk({type:"key",timestamp:this.ts+=20000,data:unb64(f)}))
    }catch(e){}
  },
  kapat(){
    this.sus();
    if(this.dec&&this.dec.state!=="closed")this.dec.close();
    this.dec=this.out=null;
    this.ne=0;
    if(this.x)this.x.suspend().catch(()=>{})
  }
};

export { sesHat };
