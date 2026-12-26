import { $ } from "../renderer.js";
import { topicName } from "../screens/selection.js";
import { toast } from "./notifications.js";

let find, live;
function bindDialogs(actions) { ({ find, live } = actions); }

// Rakip gidince: kendisi kapatana kadar ekranda kalır
function gitti(who,p){
  $("goneT").textContent=who+" ayrıldı";
  $("goneP").textContent=p;
  if(!$("gone").open)$("gone").showModal()
}
/* ---------- Katılmadan önce sorma ----------
Bekleyen birine basan kişiye sorulur; bekleyenin ayrıca onaylaması gerekmez. */
const ask={
  o:null,
  // o: bekleyen kişi (canlı listeden)
  // kendi: aranan kategoriler onunkiyle aynı değilse { k, d }; istemezse kendi araması başlar
  join(o,kendi){
    if(!find.ready(()=>this.join(o,kendi)))return;
    this.o=o;
    this.kendi=kendi||null;
    $("bNo").textContent=kendi?"Başkasını ara":"Vazgeç";
    $("reqT").firstChild.textContent=o.n;
    $("reqT").lastChild.textContent=`${o.k==="*"?"Seviyesi fark etmiyor":topicName(o.k,o.d)}. Oyuna katılmak istiyor musun?`;
    if(!$("req").open)$("req").showModal();
  },
  yes(){
    const o=this.o;
    if(!o)return;
    if(!live.waiting().some(x=>x.i===o.i))toast(o.n+" artık beklemiyor, sana başka rakip aranıyor.");
    find.start(o.k,o.d);
  },
  no(){
    const o=this.o,m=this.kendi;
    if(!o||!m)return;
    find.skip.set(o.i,Date.now()+6e5);
    find.start(m.k,m.d)
  },
  close(){
    this.o=null;
    if($("req").open)$("req").close()
  }
};

export { gitti, ask, bindDialogs };
