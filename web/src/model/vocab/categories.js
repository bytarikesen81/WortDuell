import { SORULAR, ASKS, isGap } from "./questions.js";
import { KELIMELER, LISTE, WORDS } from "./vocabulary.js";

// Birden fazla kategori seçilebilir; "A1+A2+B1" diye tutulur (hep KAT sırasıyla)
const parca=k=>k?k.split("+"):[];
const isQ=k=>!!k&&parca(k).every(x=>Object.hasOwn(SORULAR,x)),isLv=k=>!!k&&parca(k).every(x=>Object.hasOwn(KELIMELER,x));
const KAT=[...Object.keys(LISTE),...Object.keys(SORULAR)];
const havuz=lv=>isQ(lv)?ASKS.filter(w=>w.lv===lv):lv==="Genel"?WORDS.filter(w=>isLv(w.lv)):WORDS.filter(w=>w.lv===lv);
// Aynı kelime iki kategoride de varsa bir kez sorulur
const pool=k=>{
  const a=parca(k),g=new Set();
  return a.length<2?havuz(k):a.flatMap(havuz).filter(w=>{
    const x=w.q?w.lv+w.q:w.de[0];
    return g.has(x)?false:g.add(x)
  })
};
const count=k=>pool(k).length+(isQ(k)?" soru":parca(k).some(isQ)?" kelime ve soru":" kelime");
const birlesik=a=>KAT.filter(k=>a.includes(k)).join("+");
const gecerli=k=>typeof k==="string"&&k.length>0&&k.length<300&&birlesik(parca(k))===k&&!(parca(k).includes("Genel")&&parca(k).filter(isLv).length>1);
const ortak=(a,b)=>birlesik(parca(a).filter(x=>parca(b).includes(x)));
// Basılan kategoriyi ekler ya da çıkarır. "Genel" zaten bütün seviyeler, tek tek seviyelerle birlikte seçilmez.
const degis=(l,k)=>{
  let a=parca(l);
  if(a.includes(k))a=a.filter(x=>x!==k);else{
    if(isLv(k))a=a.filter(x=>!isLv(x)||(k!=="Genel"&&x!=="Genel"));
    a.push(k)
  }
  return birlesik(a)||null
};
const ad=k=>{
  const a=parca(k),s=a.join(" + ");
  return a.length<3||s.length<27?s:a[0]+" + "+(a.length-1)+" kategori"
};
// Listede ve "Doğru" yazısında görünen Almanca
const shown=w=>!w.q?w.de.join(" / "):isGap(w.lv)?w.q.replace("___",w.de[0]).replace(/^./,c=>c.toLocaleUpperCase("de")):w.q+(w.lv==="Zıt anlam"?" ↔ ":" = ")+w.de.slice(0,3).join(", ");


export { parca, isQ, isLv, KAT, pool, count, gecerli, ortak, degis, ad, shown };
