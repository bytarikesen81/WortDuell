import { connectBrokers } from "./mqtt.js";
import { gecerli, isQ } from "../../model/vocab/categories.js";
import { nick } from "../../model/session/player.js";
import { find } from "./matchmaking.js";
import { $, el } from "../../view/ui/renderer.js";
import { btn } from "../../view/ui/components/buttons.js";
import { drawPick } from "../../view/ui/screens/selection.js";

/* ---------- Canlı: kaç kişi açık, kim rakip bekliyor ----------
Sunucumuz yok; herkese açık iki MQTT aracısı üzerinden küçük mesajlar gider.
Mesajda rastgele numara, rakip aranıyorsa ayrıca ad, seviye, yön ve bağlantı kimliği vardır. */
const rid=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>(x%36).toString(36)).join("");
const TOPIC="wortduell-tr-de/v1/canli";
const live={
  id:rid(12),
  q:null,
  seen:new Map(),
  cl:[],
  async start(){
    await connectBrokers.call(this);
    setInterval(()=>{
      this.pub();
      const n=Date.now();
      for(const [i,v] of this.seen)if(n-v.at>70000)this.seen.delete(i);
      this.ui()
    },8000);
  },
  get ok(){return this.cl.some(c=>c.connected)},
  pub(o){
    const m=JSON.stringify({i:this.id,q:this.q,...o});
    this.cl.forEach(c=>{if(c.connected)c.publish(TOPIC,m)})
  },
  got(b){
    let m;
    try{
      if(b.length>400)return;
      m=JSON.parse(b.toString())
    }catch(e){return}
    if(!m||typeof m.i!=="string"||!/^[a-z0-9]{12}$/.test(m.i)||m.i===this.id)return;
    if(m.x)this.seen.delete(m.i);
    else{
      if(this.seen.size>3000&&!this.seen.has(m.i))return;
      const q=m.q,good=q&&(q.k==="*"||gecerli(q.k))&&["de","tr","mix"].includes(q.d)&&typeof q.t==="number"&&/^wortduell-q-[a-z0-9]{16}$/.test(q.p);
      this.seen.set(m.i,{at:Date.now(),q:good?{k:q.k,d:isQ(q.k)?"tr":q.d,t:q.t,p:q.p,n:nick(q.n,"Oyuncu")}:null});
      if(m.h)setTimeout(()=>this.pub(),Math.random()*700);
    }
    this.ui();
    find.go();
  },
  waiting(){return [...this.seen].filter(([,v])=>v.q).map(([i,v])=>({i,...v.q}))},
  ui(){
    $("online").hidden=!this.ok;
    const on=$("online").lastElementChild;
    on.textContent=this.seen.size+1+" kişi";
    on.append(el("span"," çevrimiçi","gen"));
    const n=this.waiting().length,t=n?` (${n} kişi bekliyor)`:"";
    btn("bFind","kisi","Rastgele rakip bul"+t);
    btn("bAny","kar","Fark etmez"+t);
    if(!$("pick").hidden)drawPick();
  }
};


export { rid, TOPIC, live };
