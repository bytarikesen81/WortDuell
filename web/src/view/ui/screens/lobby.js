import { parca, count, isQ, isLv, ad } from "../../../model/vocab/categories.js";
import { screenState, show, $, seats, el } from "../renderer.js";
import { setGrp } from "./home.js";
import { cevir, boya, INFO } from "../components/cards.js";

let session, copyInvite;
function bindLobby(actions) { ({ session, copyInvite } = actions); }

const cokYazi=l=>parca(l).length>1?parca(l).length+" kategori karışık, "+count(l)+". Çıkarmak için tekrar bas.":"Birden fazla seçebilirsin, sorular karışık gelir.";
function renderRoom(){
  const c=session.Rm.cfg,own=session.me!==1,full=session.Rm.names.every(Boolean),solo=session.Rm.names.length<2,qq=!!c.lv&&isQ(c.lv);
  if(c.lv!==screenState.shownLv){
    screenState.shownLv=c.lv;
    const g=document.body.dataset.g==="s";
    if(c.lv&&!parca(c.lv).some(x=>isLv(x)===g))setGrp(g?"k":"s")
  }
  show("game","room");
  $("game").className="game room"+(solo?" solo":"");
  $("bInv").textContent=innerWidth<861?session.Rm.code:session.Rm.code+" Daveti kopyala";
  $("bInv").setAttribute("aria-label",session.Rm.code+" daveti kopyala");
  seats().forEach((L,i)=>{
    L.hidden=i>=session.Rm.names.length;
    if(L.hidden)return;
    L.classList.remove("on","low");
    const n=session.Rm.names[i],s=L.querySelector(".cam span");
    s.textContent="";
    if(n)s.textContent=n[0].toLocaleUpperCase("tr");
    else{
      const d=el("div",null,"invite"),b=el("button","Arkadaşını çağır","btn y");
      b.onclick=copyInvite;
      d.append(el("b",session.Rm.code),b);
      s.append(d)
    }
    L.querySelector(".who b").textContent=n||(session.Rm.left?session.Rm.left+" ayrıldı":"Boş yer");
    L.querySelector(".who small").textContent=solo?"":session.Rm.wins[i]+" galibiyet";
  });
  document.querySelectorAll("#dirs button").forEach(b=>{b.setAttribute("aria-pressed",b.dataset.d===c.dir)});
  document.querySelectorAll("#lvs button").forEach(b=>{b.setAttribute("aria-pressed",parca(c.lv).includes(b.dataset.k))});
  const cok=parca(c.lv).length;
  $("cokT").textContent=cokYazi(c.lv);
  cevir($("lvs"),c.dir);
  const k=$("block");
  boya(k,c.lv);
  k.querySelector(".yon").hidden=qq||!c.lv;
  if(c.lv)cevir(k,qq?"tr":c.dir,qq);else delete k.dataset.d;
  k.querySelector("span").textContent=ad(c.lv);
  k.classList.toggle("t",cok>1||(!!c.lv&&!isLv(c.lv)));
  $("rT").textContent=c.lv?(c.lv==="Genel"||cok>1||!isLv(c.lv)?ad(c.lv):c.lv+" "+INFO[c.lv]):"Bir kategori seç";
  const by=c.lv&&session.Rm.by&&full?`Son seçimi ${session.Rm.by} yaptı. `:"";
  $("rP").textContent=!full?(session.Rm.left?session.Rm.left+" odadan ayrıldı. ":"")+"Daveti gönder; arkadaşın gelince başlarsınız.":!c.lv?(session.Rm.mode==="online"||session.Rm.mode==="random"?"Kategoriyi ikiniz de seçebilirsiniz.":"Aşağıdan kategoriye bas, sonra başlat."):own?by+"Hazırsanız başlat.":by+`Oyunu ${session.Rm.names[0]} başlatacak.`;
  $("sSec").value=c.sec;
  $("art").checked=c.art;
  $("artBox").hidden=qq||c.dir==="de";
  $("dirs").hidden=qq;
  $("bSil").hidden=!c.lv;
  $("bStart").hidden=!own;
  $("bStart").disabled=!c.lv||!full;
}
function lobby(t,code,p){
  show("lobby");
  $("lobT").textContent=t;
  $("lobCode").textContent=code;
  $("lobP").textContent=p
}

export { cokYazi, renderRoom, lobby, bindLobby };
