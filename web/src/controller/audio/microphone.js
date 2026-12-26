import { $ } from "../../view/ui/renderer.js";
import { ear, NOMIC } from "./recognition.js";

/* Mikrofon deneme penceresi */
const deneme={
  set(t,p){
    $("micT").textContent=t;
    $("micP").textContent=p
  },
  open(){
    $("micDlg").showModal();
    if(!ear.can)return this.set("Sesli cevap yok",NOMIC);
    ear.on=true;
    ear.err="";
    ear.bad=0;
    ear.sound=false;
    this.set("Mikrofon açılıyor","Tarayıcı izin isterse “İzin ver”e bas.");
    ear.test=(k,m)=>{
      clearTimeout(this.t);
      if(k==="fail")return this.set("Çalışmıyor",m);
      if(k==="text"){
        this.ok=true;
        return this.set("Çalışıyor","Duydum: “"+m+"”")
      }
      if(this.ok)return;
      if(k==="sound"){
        this.set("Ses geliyor","Yazıya çevriliyor…");
        this.t=setTimeout(()=>this.set("Ses geliyor ama yazıya çevrilmiyor",NOMIC),9000)
      }
      else if(!ear.sound){
        this.set("Dinliyorum","Bir şey söyle, mesela: merhaba.");
        this.t=setTimeout(()=>this.set("Ses gelmiyor","Mikrofonun açık mı, bilgisayarının ses ayarlarında doğru mikrofon seçili mi diye bak."),8000);
      }
    };
    this.t=setTimeout(()=>this.set("Mikrofon açılmadı","Tarayıcının izin sorusunu onayla. Soru çıkmadıysa oyunu Chrome ya da Edge ile aç."),9000);
    this.ok=false;
    ear.lang=null;
    ear.use("tr-TR");
  },
  close(){
    clearTimeout(this.t);
    ear.test=null;
    ear.stop()
  }
};

function captureAudio(){
  return navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
}
export { deneme, captureAudio };
