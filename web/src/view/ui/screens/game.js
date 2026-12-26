import { $, screenState, show, seats, el } from "../renderer.js";
import { renderEnd } from "./results.js";
import { parca, ad } from "../../../model/vocab/categories.js";
import { boya } from "../components/cards.js";

let session, ear, bip, PHONE, voice, langOf, mine, chat;
function bindGame(actions) {
  ({ session, ear, bip, PHONE, voice, langOf, mine, chat } = actions);
}

const sure=t=>(Math.ceil(t/100)/10).toFixed(1).replace(".",",");
function heard(t,live){
  $("heard").textContent=t;
  $("heard").className="heard"+(live?" live":"")
}
function render(){
  if(!session.S)return;
  if(session.S.phase==="end"){
    if(screenState.shownPhase!=="end"){
      screenState.shownPhase="end";
      ear.stop();
      bip.bitti();
      renderEnd();
      if(PHONE)voice.sync()
    }
    return
  }
  show("game");
  if(session.S.phase==="count"&&screenState.shownPhase!=="count"&&PHONE)voice.sync();
  if(session.S.phase==="count"&&!ear.lang)ear.use(langOf(session.S.dir==="mix"?"de":session.S.dir));
  $("game").className="game"+(session.S.names.length<2?" solo":"");
  document.body.dataset.turn=session.S.turn;
  seats().forEach((L,i)=>{
    L.hidden=i>=session.S.names.length;
    if(L.hidden)return;
    const t=Math.max(0,session.S.time[i]),low=t<10000;
    L.querySelector(".cam span").textContent=session.S.names[i][0].toLocaleUpperCase("tr");
    L.querySelector(".who b").textContent=session.S.names[i];
    L.querySelector(".who small").textContent=session.S.score[i]+" doğru";
    const c=L.querySelector(".clock");
    c.firstChild.textContent=sure(t);
    c.style.setProperty("--r",t/1000/session.S.sec);
    L.classList.toggle("on",session.S.turn===i);
    L.classList.toggle("low",low);
  });
  // Karışık seçimde etiket, o anki sorunun kategorisini gösterir
  const card=$("ort"),kt=session.S.phase!=="count"&&session.S.q&&parca(session.S.lv).length>1?session.S.q.l:session.S.lv;
  if(card.dataset.k!==ad(kt)){
    card.dataset.k=ad(kt);
    boya(card,kt)
  }
  if(session.S.phase==="count"){
    const n=Math.max(1,Math.ceil(session.S.cnt/1000));
    if(screenState.shownPhase!=="count"||screenState.shownN!==n)bip.say();
    screenState.shownN=n;
    screenState.shownPhase="count";
    screenState.shownQ=-1;
    card.className="frage cnt";
    $("word").className="w0";
    $("word").textContent=n;
    $("ask").textContent=session.S.names.length>1?session.S.names[session.S.turn]+" başlıyor":"Hazır ol";
    $("last").textContent="";
    heard("");
    $("ans").inert=true;
    return;
  }
  screenState.shownPhase="play";
  const key=session.S.qid+(session.S.cover?.5:0);
  if(screenState.shownQ===key)return;
  screenState.shownQ=key;
  if(session.S.cover)bip.pas();else if(session.S.qid>1&&session.S.last&&session.S.last.ok)bip.dogru();
  if(session.S.cover){
    ear.mute();
    card.className="frage cov";
    $("ask").textContent="Cevap"+(session.S.cover.sub?"\n"+session.S.cover.sub:"");
    $("word").textContent=session.S.cover.text;
    $("word").lang=session.S.q.dir==="de"?"tr":"de";
    $("word").className="w0"+(session.S.cover.text.length>13?" long":"");
    $("last").textContent="";
    heard("Yeni kelime geliyor");
    $("txt").value="";
    $("ans").inert=true;
    $("ans").style.opacity=.4;
    return;
  }
  const de=session.S.q.dir==="de";
  $("word").textContent=session.S.q.text.replace("___","\u00a0___\u00a0");
  $("word").lang=de||session.S.q.k?"de":"tr";
  $("word").className="w0"+(session.S.q.text.length>13?" long":"");
  $("ask").textContent=session.S.q.k?({"Zıt anlam":"Zıt anlamlısı ne?","Eş anlam":"Eş anlamlısı ne?"}[session.S.q.k]||session.S.q.tr+"\nBoşluğa ne gelir?"):de?"Türkçesi ne?":"Almancası ne?"+(session.S.art&&session.S.q.noun?" Artikeliyle söyle.":"");
  card.className="frage";
  const l=$("last");
  l.textContent="";
  if(session.S.last&&session.S.last.ok)l.append("Doğru",el("b",session.S.last.de),session.S.last.tr);
  $("txt").value="";
  $("ans").classList.remove("no");
  $("keys").hidden=de;
  const m=mine();
  $("ans").inert=!m;
  $("ans").style.opacity=m?1:.4;
  if(m){
    heard(ear.hint(),ear.on);
    chat.sira();
    if(matchMedia("(pointer:fine)").matches&&!chat.yaziyor())$("txt").focus({preventScroll:true});
    if(PHONE&&voice.tek)voice.sync();
    ear.listen(langOf(session.S.q.dir),session.S.qid);
  }else{
    heard(session.S.names[session.S.turn]+" cevaplıyor");
    ear.mute();
    if(PHONE)voice.sira()
  }
}

export { heard, render, bindGame };
