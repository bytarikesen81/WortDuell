let net, chat, session;
function bindRenderer(actions) { ({ net, chat, session } = actions); }

const $=id=>document.getElementById(id);
const el=(t,txt,cls)=>{
  const e=document.createElement(t);
  if(txt!=null)e.textContent=txt;
  if(cls)e.className=cls;
  return e
};
/* ---------- Ekran ---------- */
const SCREENS=["home","pick","lobby","game","end"];
const seats=()=>document.querySelectorAll("#game .seat");
function show(id,s=id){
  const on=!!net.conn;
  $("bHear").hidden=$("bTalk").hidden=!on||(id!=="game"&&id!=="end");
  chat.goster(on&&(id==="game"||id==="end"));
  if(!$(id).hidden&&document.body.dataset.s===s)return;
  SCREENS.forEach(x=>$(x).hidden=x!==id);
  document.body.dataset.s=s;
  $("bYaz").hidden=$("bTry").hidden=id!=="home";
  $("bQuit").hidden=id==="home"||id==="lobby"||id==="pick";
  $("bInv").hidden=s!=="room"||!session.Rm||!session.Rm.code;
  if(s!=="game")delete document.body.dataset.turn;
  if(id!=="end")delete document.body.dataset.win;
  scrollTo(0,0);
}
const screenState={shownQ:-1,shownPhase:"",shownN:0,shownLv:null,pickDir:"de",pickSet:null};
export { $, el, seats, show, screenState, bindRenderer };
