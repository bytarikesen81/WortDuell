/* ---------- Cevap kontrolü ---------- */
function norm(s,lang){
  s=s.toLocaleLowerCase(lang);
  if(lang==="de")s=s.replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss").replace(/['’]/g,"");
  else s=s.replace(/ı/g,"i").replace(/['’]/g,"");
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
}
// Aranan ifade, söylenen cümlede tam kelimeler halinde geçiyor mu? (bitişik/ayrı yazım fark etmez)
function has(text,cand){
  const t=text.split(" "),c=cand.replace(/ /g,"");
  if(!c)return false;
  for(let i=0;i<t.length;i++){
    let j="";
    for(let k=i;k<t.length&&j.length<c.length;k++){
      j+=t[k];
      if(j===c)return true
    }
  }
  return false;
}

export { norm, has };
