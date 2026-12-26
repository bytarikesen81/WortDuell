import { WORDS, EKTR, EKDE } from "../vocab/vocabulary.js";
import { norm, has } from "./normalizer.js";
import { ASKS, isGap } from "../vocab/questions.js";
import { benzer, duzelt } from "./phonetics.js";

function answers(w,dir,art){
  if(dir==="de"){ // Türkçe cevap: aynı Almanca kelimenin bütün karşılıkları
    return [...new Set(WORDS.filter(x=>x.de.some(d=>w.de.includes(d))).flatMap(x=>x.tr).concat(w.de.flatMap(d=>EKTR.get(d)||[])))].map(s=>norm(s,"tr"));
  }
  const out=new Set(); // Almanca cevap: aynı Türkçe anlama gelen bütün kelimeler
  for(const x of [...WORDS,{tr:w.tr,de:EKDE.get(w.tr[0])||[]}])if(x.tr.includes(w.tr[0]))for(const d of x.de){
    out.add(norm(d,"de"));
    const bare=d.replace(/^(der|die|das|sich) /,"");
    if(bare!==d&&(!art||d.startsWith("sich ")))out.add(norm(bare,"de"));
  }
  return [...out];
}
// Bağlaçları peş peşe sayan kazanmasın: doğru kelimeden hemen önce iki ayrı yanlış bağlaç varsa sayılmaz.
// Daha önce ne dendiği önemli değil; doğrusunu bir kez daha söylemek her zaman yeter.
const BAG={};for(const w of ASKS)if(isGap(w.lv))for(const d of w.de)(BAG[w.lv]=BAG[w.lv]||new Set()).add(norm(d,"de"));
function rightQ(text,w,ses){
  const t=norm(text,"de").split(" "),ok=[...w.de,...w.ek||[]].flatMap(d=>[d,d.replace(/^(der|die|das|sich) /,"")]).map(d=>norm(d,"de"));
  if(!isGap(w.lv))return ok.some(c=>has(t.join(" "),c))||(!!ses&&benzer(t.join(" "),ok,"de"));
  for(const x of norm(w.q,"de").split(" ")){
    const i=t.indexOf(x);
    if(i>=0)t.splice(i,1)
  }
  const B=BAG[w.lv];
  return ok.some(c=>{
    const s=ses?duzelt(t,c,ok,B):t;
    for(let i=0;i<s.length;i++){
      let j="",k=i;
      while(k<s.length&&j.length<c.length)j+=s[k++];
      if(j===c&&new Set(s.slice(0,i).filter(x=>B.has(x)).slice(-2).filter(x=>!c.includes(x))).size<2)return true;
    }
    return false;
  });
}
const right=(text,w,dir,art,ses)=>{
  if(w.q)return rightQ(text,w,ses);
  const l=dir==="de"?"tr":"de",t=norm(text,l),ok=answers(w,dir,art);
  return ok.some(c=>has(t,c))||(!!ses&&benzer(t,ok,l))
};
// "pas", "weiter", "elma… pas geç": sondaki söze bakılır (Almanca dinlerken "Pass", "passt" diye duyulabiliyor)
const isPass=t=>/(^| )(pas|pass|passe|passt|weiter)( (gec|gech|getsch|get))?$/.test(norm(t.replace(/ß/g,"ss"),"tr"));
// "pas pas" iki kez söylenince böyle de yazılabiliyor; tek başına bunlar pas sayılmaz
const CIFT=new Set("pas pass passt pasif bas bass spaß was".split(" "));
const ciftPas=t=>{
  const k=t.toLocaleLowerCase("tr").replace(/[.,!?…]/g,"").trim().split(/\s+/);
  return k.length>1&&k.every(x=>CIFT.has(x))
};
// Tarayıcının ilk tahminine bakılır; öteki tahminler yalnızca iki kelimelikse ("pas geç", "pas pas") sayılır
const pasDedi=l=>isPass(l[0]||"")||l.slice(0,3).some(t=>ciftPas(t)||(/\s(ge|get)\S*$/i.test(t)&&isPass(t)));


export { answers, right, pasDedi };
