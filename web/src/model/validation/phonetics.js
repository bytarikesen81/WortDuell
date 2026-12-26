import { WORDS, EKTR, EKDE } from "../vocab/vocabulary.js";
import { ASKS } from "../vocab/questions.js";
import { norm } from "./normalizer.js";

// Sesle söylenince tarayıcının kısa bağlaçları yazabildiği başka haller (yazarak verilen cevapta geçmez)
const DUYUM={
  als:"aus also alls alles alts alt hals alz elz",
  dass:"das",
  denn:"den dan dann dahn dem denen",
  wenn:"wen wem van wan wann wahn",
  wann:"wenn wen wem van wan wahn",
  weil:"weill weyl while weile weiss",
  ob:"op opp opa ab hopp",
  da:"dar daa ta",
  seit:"seid zeit",
  seitdem:"seidem",
  statt:"stadt",
  anstatt:"anstadt",
  bis:"biss bist",
  wie:"vie wi die sie nie",
  wo:"woh vo",
  je:"jeh ye yeah jedes",
  um:"uhm hum",
  ehe:"eher ehre",
  oder:"order ode",
  doch:"dog dock",
  noch:"nach nog",
  zwar:"war swar",
  sonst:"sons sunst",
  und:"unt hund",
  damit:"dammit",
  ohne:"one",
  dann:"dan den denn dahn dem denen",
  sobald:"bald",
  falls:"fals fall",
  umso:"umsonst",
  desto:"testo",
  auf:"auch hauf aufs",
  an:"ann ahn am",
  in:"ihn inn im",
  fuer:"vier fur fuehr",
  ueber:"uber",
  von:"vonn vom fon",
  mit:"mitt",
  vor:"for fohr",
  nach:"nah noch",
  zu:"zuh zum zur",
  aus:"haus",
  bei:"beim bye",
  gegen:"gegend"
};
for(const k in DUYUM)DUYUM[k]=new Set(DUYUM[k].split(" "));
// İki kelime arasındaki harf farkı (n'den çoksa n+1)
function fark(a,b,n){
  if(Math.abs(a.length-b.length)>n)return n+1;
  let p=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const q=[i];
    for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));
    p=q
  }
  return Math.min(p[b.length],n+1);
}
const yakin=(a,b,n)=>fark(a,b,n)<=n;
/* Sesle verilen cevapta tarayıcı kelimeyi okunduğu gibi, biraz farklı yazabiliyor ("feshetmek" → "fes etmek").
Kelimeler okunuşlarına göre karşılaştırılır; söylenen başka bir kelimemize en az o kadar yakınsa sayılmaz. */
const OKU={
  tr:s=>s.replace(/h/g,"").replace(/p/g,"b").replace(/t/g,"d").replace(/[kq]/g,"g").replace(/[fw]/g,"v").replace(/j/g,"c").replace(/z/g,"s").replace(/y/g,"i").replace(/x/g,"gs").replace(/(.)\1+/g,"$1"),
  de:s=>s.replace(/sch/g,"S").replace(/ch/g,"X").replace(/ph/g,"f").replace(/ae/g,"e").replace(/oe/g,"O").replace(/(^|[^aeq])ue/g,"$1U").replace(/ie/g,"i").replace(/e[iy]|ay/g,"ai").replace(/h/g,"")
  .replace(/v/g,"f").replace(/tz/g,"z").replace(/c?k|c/g,"k").replace(/d/g,"t").replace(/b/g,"p").replace(/g/g,"k").replace(/y/g,"i").replace(/(.)\1+/g,"$1")
};
// Bir harfle anlamı tersine dönen ya da değişen yerler aynı kalmalı: olumsuzluk, -siz, fiil çatısı, Almanca ön ekler
const EK={
  tr:s=>{
    const f=s.match(/^(.*?)(m[ae])?(?:etm[ae]k|olmak|m[ae]k)$/);
    return f?"f"+(f[2]?"-":"")+OKU.tr(s.replace(/m[ae]k$/,"")).slice(-1):/[^aeiou]?s[iu]z(lik|luk)?$/.test(s)?"siz":""
  },
  de:s=>(s.match(/^(un|ein|aus|auf|an|ab|be|ver|er|ent|zer|vor|nach|mit|zu|um|unter|ueber|wieder|weg|hin|her|ge)(?=.{3})/)||[""])[0]+(/(los|frei|voll|in)$/.exec(s)||[""])[0]
};
const unlusuz=s=>{
  const f=s.match(/^(.{3,})(etmek|olmak)$/),k=f&&OKU.tr(f[1]);
  return k&&k.replace(/[aeiou]/g,"").length>1?k.slice(0,2)+k.slice(2).replace(/[aeiou]/g,"")+f[2]:""
};
const TANI={};
function tani(lang){ // bildiğimiz bütün cevaplar: [yazılışı, okunuşu]
  if(!TANI[lang]){
    const s=new Set();
    for(const x of [...[...WORDS,...ASKS].flatMap(w=>lang==="tr"?(w.q?[]:w.tr):[...w.de,...w.ek||[]]),...[...(lang==="tr"?EKTR:EKDE).values()].flat()])s.add(norm(lang==="de"?x.replace(/^(der|die|das|sich) /,""):x,lang).replace(/ /g,""));
    TANI[lang]={set:s,oku:[...s].map(x=>[x,OKU[lang](x)])}
  }
  return TANI[lang];
}
function benzer(text,ok,lang){
  const s=text.split(" ").slice(-14),T=tani(lang),ART=/^(der|die|das|sich) /,cikar=c=>(lang==="de"?c.replace(ART,""):c).replace(/ /g,""),okS=new Set(ok.map(cikar));
  const dizi=(i,n)=>s.slice(i,i+n).join(""),baska=[];
  for(let n=2;n<5;n++)for(let i=0;i+n<=s.length;i++){
    const x=dizi(i,n);
    if(T.set.has(x)&&!okS.has(x))baska.push([i,i+n])
  }
  return ok.some(tam=>{
    const art=lang==="de"&&(tam.match(ART)||[])[1],c=cikar(tam),kel=(art?tam.replace(ART,""):tam).split(" ").length,co=OKU[lang](c);
    const kok=lang==="tr"?c.replace(/(etmek|olmak|yapmak|m[ae]k)$/,""):c,tol=kok.length<=(lang==="tr"?4:5)||co.length<5?0:kok.length<=7?1:2;
    if(co.length<3)return false;
    for(let n=1;n<=kel+1;n++)for(let i=0;i+n<=s.length;i++){
      if(art&&s[i-1]!==art)continue; // artikel yanlışsa yakınlığa bakılmaz
      if(baska.some(([a,b])=>a<=i&&i+n<=b))continue;
      let x=dizi(i,n);
      if(T.set.has(x)&&!okS.has(x))continue;
      if(lang==="de")x=x.replace(/^f(er|or)(?=.{3})/,"v$1");else if(/m[ae]k$/.test(c)&&/m[ae]$/.test(x))x+="k"; // "fergessen", "istifa etme"
      if(x.length<3||/\d/.test(x)||/^(pas+|passt|weiter)$/.test(x)||T.set.has(x)&&!okS.has(x)||EK[lang](x)!==EK[lang](c))continue;
      // "fesih etmek" = feshetmek, "kayıp etmek" = kaybetmek: araya ünlü girmiş
      if(lang==="tr"&&unlusuz(x)&&unlusuz(x)===unlusuz(c))return true;
      const izin=n===kel?tol:Math.max(0,tol-1),xo=OKU[lang](x),d=Math.min(fark(xo,co,izin),fark(x,c,izin));
      if(d<=izin&&!T.oku.some(([y,o])=>!okS.has(y)&&(fark(xo,o,d)<=d&&fark(x,y,9)<=fark(x,c,9))))return true;
    }
    return false;
  });
}
// Sesle verilen cevapta yanlış yazılmış kelimeyi doğrusu say; başka bir bağlaç ya da edat olarak duyulanı elleme
function duzelt(t,c,ok,B){
  if(t.includes(c))return t;
  const n=c.length<3?0:c.length<8?1:2,es=x=>!ok.includes(x)&&((DUYUM[c]&&DUYUM[c].has(x))||(n>0&&x.length>2&&!B.has(x)&&yakin(x,c,n))),o=[];
  for(let i=0;i<t.length;i++){
    if(es(t[i]))o.push(c);
    else if(c.length>5&&i+1<t.length&&t[i].length>1&&t[i+1].length>1&&yakin(t[i]+t[i+1],c,1)){
      o.push(c);
      i++
    }
    else o.push(t[i]);
  }
  return o;
}

export { benzer, duzelt };
