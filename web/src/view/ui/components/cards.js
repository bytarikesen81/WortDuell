import { KAT, isLv, parca, count } from "../../../model/vocab/categories.js";
import { ICON } from "./buttons.js";
import { el } from "../renderer.js";

/* ---------- Ana sayfa ---------- */
const INFO={
  A1:"Başlangıç",
  A2:"Temel",
  B1:"Orta",
  B2:"Orta üstü",
  C1:"İleri",
  Genel:"Hepsi karışık",
  "Yemekler":"Mutfak ve market",
  "Hayvanlar":"Evcil ve yabani",
  "Almanya'da yaşam":"Ev, resmi işler, üni",
  "Mühendislik":"Makine, elektrik, yazılım",
  "TestDaF":"Sınavda işe yarayan kelimeler",
  "Zıt anlam":"groß → klein",
  "Eş anlam":"beginnen → anfangen",
  "Bağlaçlar":"Boşluk doldurma",
  "Verben mit Präposition":"warten auf, denken an"
};
const KONU=KAT.filter(k=>!isLv(k));
/* Her kategorinin kendi rengi: [zemin, alt kenar]. Seviyeler koyu zemin üstüne beyaz, konular açık zemin üstüne koyu yazı. */
const RENK={
  A1:["#12803f","#0a4f27"],
  A2:["#0b7585","#064a55"],
  B1:["#3b48ff","#1c259f"],
  B2:["#7a2fd0","#4c1690"],
  C1:["#cf3315","#8f2009"],
  Genel:["#44354d","#221a28"],
  "Yemekler":["#ff9136","#b3530c"],
  "Hayvanlar":["#a9d83c","#648519"],
  "Almanya'da yaşam":["#ff7490","#b2375a"],
  "Mühendislik":["#b7c5d3","#6f7f8f"],
  "TestDaF":["#fff06a","#b39a12"],
  "Zıt anlam":["#5fc3ff","#1f7ab3"],
  "Eş anlam":["#b79dff","#6c4ec0"],
  "Bağlaçlar":["#4cdab1","#15866a"],
  "Verben mit Präposition":["#f29bea","#a5489d"]
};
const serit=a=>"linear-gradient(90deg,"+a.map((k,i)=>`${RENK[k][0]} ${i*100/a.length}% ${(i+1)*100/a.length}%`).join(",")+") 0 100%/100% 9px no-repeat,#44354d";
const SEVIYE=["A1","A2","B1","B2","C1"];
function boya(b,k){
  const cok=parca(k).length>1,r=RENK[cok?"Genel":k],s=b.style;
  if(!r){
    for(const p of["--c","--d","--t","--bg"])s.removeProperty(p);
    return b
  }
  s.setProperty("--c",r[0]);
  s.setProperty("--d",r[1]);
  s.setProperty("--t",cok||isLv(k)?"#fff":"var(--ink)");
  if(cok||k==="Genel")s.setProperty("--bg",serit(parca(k).flatMap(x=>x==="Genel"?SEVIYE:[x])));else s.removeProperty("--bg");
  return b;
}
const SIMGE={
  "Yemekler":'<path d="M6 3v6a3 3 0 0 0 6 0V3M9 3v18M18 21V3c-2.500 1.500-3.500 5-3.500 10H18"/>',
  "Hayvanlar":'<circle cx="5.500" cy="11" r="1.700"/><circle cx="9.500" cy="6" r="1.700"/><circle cx="14.500" cy="6" r="1.700"/><circle cx="18.500" cy="11" r="1.700"/><path d="M12 11.500c-3 0-5.500 3-5.500 5.500 0 3 3.500 2.500 5.500 2.500s5.500.500 5.500-2.500c0-2.500-2.500-5.500-5.500-5.500z"/>',
  "Almanya'da yaşam":'<path d="M3.500 11.500L12 4l8.500 7.500M6 10v10h12V10M10 20v-5.500h4V20"/>',
  "Mühendislik":'<circle cx="12" cy="12" r="6.500"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3.500M12 18.500V22M2 12h3.500M18.500 12H22M5 5l2.400 2.400M16.600 16.600L19 19M5 19l2.400-2.400M16.600 7.400L19 5"/>',
  "TestDaF":'<path d="M12 4L2 9l10 5 10-5zM6 11.500V16c3 2.700 9 2.700 12 0v-4.500M22 9v6"/>',
  "Zıt anlam":'<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
  "Eş anlam":'<path d="M5 9h14M5 15h14"/>',
  "Bağlaçlar":'<path d="M10 7H7.500a5 5 0 0 0 0 10H10M14 7h2.500a5 5 0 0 1 0 10H14M8.500 12h7"/>',
  "Verben mit Präposition":'<path d="M12 5v14M5 12h14"/>',
  Genel:ICON.kar
};
const yon=()=>{
  const e=el("em",null,"yon");
  e.setAttribute("aria-hidden","true");
  e.append(el("i",null,"fde"),el("u"),el("i",null,"ftr"));
  return e
};
// Yön değişince bayraklar yer değiştirir ve kartlar sırayla döner (rakip değiştirdiğinde de)
function cevir(box,d,dur){
  const eski=box.dataset.d;
  if(eski===d)return;
  box.dataset.d=d;
  if(!eski||dur||matchMedia("(prefers-reduced-motion:reduce)").matches)return;
  if(box.id==="block"){
    box.firstElementChild.animate([{transform:"rotateX(30deg) rotateZ(3deg) rotateY(-100deg)"},{transform:"rotateX(30deg) rotateZ(3deg)"}],{duration:480,easing:"cubic-bezier(.2,1.5,.4,1)"});
    return
  }
  [...box.children].filter(c=>c.offsetParent&&c.querySelector(".yon")).forEach((c,i)=>c.animate([{transform:"perspective(600px) rotateY(-95deg)"},{transform:"perspective(600px) rotateY(0deg)"}],{duration:420,delay:i*50,easing:"cubic-bezier(.2,1.5,.4,1)",fill:"backwards"}));
}
// Kategori kartı: renk, ad, açıklama, sayı ve köşe işareti
function kart(k,cls){
  const b=boya(el("button",null,"card "+cls+(isLv(k)?"":" t")),k),s=el("span",null,"sign");
  s.setAttribute("aria-hidden","true");
  if(SIMGE[k])s.innerHTML='<svg viewBox="0 0 24 24">'+SIMGE[k]+"</svg>";
  else{
    const n=["A1","A2","B1","B2","C1"].indexOf(k);
    for(let i=0;i<5;i++){
      const c=el("i",null,i<=n?"f":"");
      c.style.height=8+i*4+"px";
      s.append(c)
    }
  }
  b.append(el("b",k),el("span",INFO[k]),el("small",count(k)),s);
  return b;
}

export { INFO, KONU, boya, yon, cevir, kart };
