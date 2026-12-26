import { isQ, ad, KAT, isLv, parca } from "../../../model/vocab/categories.js";
import { show, $, el, screenState } from "../renderer.js";
import { boya, INFO, cevir } from "../components/cards.js";
import { cokYazi } from "./lobby.js";

let find, live;
function bindSelection(actions) { ({ find, live } = actions); }

const DIR={de:"DE → TR",tr:"TR → DE",mix:"Karışık"};
const topicName=(k,d)=>k==="*"?"Fark etmez":isQ(k)?ad(k):ad(k)+", "+DIR[d];
function openPick(){
  show("pick");
  drawPick()
}
function pickHead(){
  $("pT").textContent=find.busy?find.busy.n+" ile bağlanılıyor":find.on?"Rakip aranıyor":"Hangi kategoride yarışacaksın?";
  $("pP").textContent=find.on?`Kategori: ${topicName(find.k,find.d)}. ${Math.floor((Date.now()-find.since)/1000)} saniyedir bekliyorsun.`:"Bir ya da birden fazla kategori seç, sonra rakip ara. Bekleyen varsa katılmak isteyip istemediğin sorulur.";
}
function drawPick(){
  pickHead();
  const g=new Map();
  for(const o of live.waiting().sort((a,b)=>a.t-b.t)){
    const key=o.k+"|"+o.d;
    g.set(key,[...(g.get(key)||[]),o.n])
  }
  const mk=find.on?find.k+"|"+find.d:null;
  if(mk&&!g.has(mk))g.set(mk,[]);
  const sig=JSON.stringify([...g])+mk;
  if($("queue").dataset.sig!==sig){
    $("queue").dataset.sig=sig;
    $("queue").textContent="";
    for(const [key,ns] of g){
      const n=ns.length;
      const [k,d]=key.split("|"),me=key===mk,b=boya(el("button",null,"card"+(me?" me":"")+(k==="*"?" w":KAT.includes(k)&&isLv(k)?"":" t")),k);
      b.append(el("b",k==="*"?"Alle":ad(k)),el("span",k==="*"?"Fark etmez":isQ(k)?INFO[k]||"Karışık sorular":DIR[d]),el("small",me?(n===1?`Sen ve ${ns[0]}`:n?`Sen ve ${n} kişi`:"Sen arıyorsun"):n===1?ns[0]+" bekliyor":`${ns[0]} ve ${n-1} kişi bekliyor`));
      if(!me)b.onclick=()=>find.pick(k,d);
      $("queue").append(b);
    }
    if(!g.size)$("queue").append(el("p","Şu an bekleyen yok. Bir kategori seç, ilk sen bekle; açtığın herkese burada görünür."));
  }
  cevir($("pLvs"),screenState.pickDir);
  document.querySelectorAll("#pDirs button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.d===screenState.pickDir));
  document.querySelectorAll("#pLvs button").forEach(b=>b.setAttribute("aria-pressed",parca(screenState.pickSet).includes(b.dataset.k)));
  const ayni=find.on&&find.k===screenState.pickSet&&(isQ(find.k)||find.d===screenState.pickDir);
  $("bSilP").hidden=!screenState.pickSet;
  $("cokP").textContent=cokYazi(screenState.pickSet);
  $("bGo").disabled=!screenState.pickSet||ayni;
  $("bGo").textContent=ayni?"Aranıyor":screenState.pickSet?ad(screenState.pickSet)+" ile rakip ara":"Kategori seç, sonra ara";
}

export { DIR, topicName, openPick, pickHead, drawPick, bindSelection };
