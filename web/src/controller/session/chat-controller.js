import { chatView } from "../../view/ui/chat.js";
import { $, el } from "../../view/ui/renderer.js";
import { net } from "../network/peer.js";
import { nick } from "../../model/session/player.js";
import { session } from "./runtime.js";

/* ---------- Sohbet ----------
Mesajlar oyunla aynı bağlantıdan gider, hiçbir yerde saklanmaz. Yalnızca düz yazı olarak gösterilir.
"sohbet" mesajı bu sürümde sohbet olduğunu söyler: rakibin sayfası eskiyse düğme hiç çıkmaz. */
const chat={
  var:false,
  sus:false,
  yeni:0,
  son:0,
  gelen:[],
  t:0,
  ...chatView,
  yolla(){
    const i=$("chatI"),m=i.value.trim().slice(0,200),n=Date.now();
    if(!m||!net.conn||n-this.son<500)return;
    this.son=n;
    net.send({t:"chat",m});
    this.ekle(m,"ben");
    i.value="";
  },
  al(d){
    if(d.t==="sohbet"){
      if(!this.var){
        this.var=true;
        net.send({t:"sohbet"});
        this.goster(["game","end"].some(x=>!$(x).hidden))
      }
      return
    }
    if(d.t!=="chat"||this.sus)return;
    const m=nick(typeof d.m==="string"?d.m.slice(0,200):"","",200),n=Date.now();
    if(!m)return;
    // Arka arkaya yağdırana sınır: 5 saniyede en çok 12 mesaj
    this.gelen=this.gelen.filter(x=>n-x<5000);
    if(this.gelen.length>=12)return;
    this.gelen.push(n);
    this.ekle(m);
    if(!$("chat").hidden)return;
    this.yeni++;
    this.ui();
    const p=$("chatP");
    p.textContent="";
    p.append(el("b",((session.Rm&&session.Rm.names[1-session.me])||"Rakibin")+": "),m);
    p.hidden=$("bChat").hidden;
    clearTimeout(this.t);
    this.t=setTimeout(()=>p.hidden=true,4500);
  }
};

export { chat };
