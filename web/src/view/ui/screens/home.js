import { el, $, screenState } from "../renderer.js";
import { KAT, isLv, isQ, degis, count } from "../../../model/vocab/categories.js";
import { kart, yon, boya, KONU } from "../components/cards.js";
import { drawPick, DIR } from "./selection.js";

let setCfg, session, host;
function bindHome(actions) { ({ setCfg, session, host } = actions); }

// Seviyeler / Konular sekmesi: ana sayfada, odada ve rakip ararken aynı
function setGrp(g){
  document.body.dataset.g=g;
  document.querySelectorAll(".tabs button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.g===g))
}
function drawHome(){
  document.querySelectorAll(".tabs").forEach(p=>[["s","Seviyeler"],["k","Konular"]].forEach(([g,t])=>{
    const b=el("button");
    b.type="button";
    b.dataset.g=g;
    b.append(el("b",t));
    b.onclick=()=>setGrp(g);
    p.append(b)
  }));
  setGrp("s");
  for(const k of KAT){
    const b=kart(k,isLv(k)?"gs":"gk");
    b.dataset.k=k;
    if(!isQ(k))b.prepend(yon());
    b.onclick=()=>setCfg({tog:k});
    $("lvs").append(b);
    const c=b.cloneNode(true);
    c.onclick=()=>{
      screenState.pickSet=degis(screenState.pickSet,k);
      drawPick()
    };
    $("pLvs").append(c);
  }
  KAT.filter(isLv).flatMap(k=>[[k,"de"],[k,"tr"]]).forEach(([k,d],i)=>{
    const b=boya(el("button",null,"tile gs"),k);
    b.type="button";
    b.style.setProperty("--i",i);
    b.dataset.d=d;
    b.setAttribute("aria-label",k+", "+DIR[d]);
    b.append(el("b",k),yon());
    b.onclick=()=>{
      session.want={lv:k,dir:d};
      host()
    };
    $("board").append(b);
  });
  [...KONU,null].forEach((k,i)=>{
    const b=boya(el("button",null,"tile gk t"+(k?"":" w")),k);
    b.type="button";
    b.style.setProperty("--i",i);
    b.append(el("b",k||"Rastgele"),el("small",k?count(k):"Bana sen seç"));
    b.onclick=()=>{
      session.want={lv:k||KONU[Math.random()*KONU.length|0],dir:"de"};
      host()
    };
    $("board").append(b);
  });

}
export { setGrp, drawHome, bindHome };
