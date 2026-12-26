import { initialState } from "./state.js";
import { advanceClock } from "./timer.js";
import { pool, shown } from "../vocab/categories.js";
import { isGap } from "../vocab/questions.js";
import { right, pasDedi } from "../validation/validator.js";
import { scoreAnswer } from "./scoring.js";

const shuffle=a=>{
  for(let i=a.length-1;i>0;i--){
    const j=Math.random()*(i+1)|0;
    [a[i],a[j]]=[a[j],a[i]]
  }
  return a
};
function createEngine(names, mode, cfg) {
  const S = initialState(names, mode, cfg);
  let deck = [], cur;
  function advance(ms) {
    const action = advanceClock(S,ms);
    if (action === 'next') next();
    if (action === 'finish') finish(!!S.cover);
  }
  function next(){
    if(!deck.length)deck=shuffle([...pool(cfg.lv)]);
    cur=deck.pop();
    if(cur.q){
      S.q={dir:"tr",text:cur.q,k:cur.lv,l:cur.lv,tr:isGap(cur.lv)?cur.tr[0]:""};
      S.qid++;
      return
    }
    const dir=cfg.dir==="mix"?(Math.random()<.5?"de":"tr"):cfg.dir;
    S.q={dir,l:cur.lv,text:dir==="de"?cur.de[0]:cur.tr[0],noun:/^(der|die|das) /.test(cur.de[0])};
    S.qid++;
  }
  function log(ok){
    S.last={de:shown(cur),tr:cur.tr.join(", ")+(cur.not?` (${cur.not})`:""),ok,who:S.turn};
  }
  // Bilinemeyince gösterilen cevap (pas geçince kartta, maç bitince "Son cevap"ta)
  const cevap=()=>S.q.dir==="de"?cur.tr.slice(0,2).join(", "):cur.q?cur.de.slice(0,3).join(" / "):cur.de.join(" / ");
  // pas: "pas" sözü geçme sayılsın mı (yazınca hep, sesle yalnızca ayar açıksa)
  // ses: cevap mikrofondan geldi
  function submit(who,qid,texts,final,pas,ses){
    if(!S||S.cover||S.phase!=="play"||who!==S.turn||qid!==S.qid)return;
    if(texts.some(t=>right(t,cur,S.q.dir,cfg.art,ses))){
      log(true);
      scoreAnswer(S);
      next();
    }else if(pas!==false&&final&&pasDedi(texts))pass(who,qid);
  }
  // Pas: doğru cevap 3 saniye kartta kalır, o sırada süre akmaya devam eder. Sayaçtan ayrıca düşülmez.
  function pass(who,qid){
    if(!S||S.cover||S.phase!=="play"||who!==S.turn||qid!==S.qid)return;
    log(false);
    S.cover={ms:3000,text:cevap(),sub:cur.q?cur.not||cur.tr[0]:""};

  }
  function finish(logged){
    S.time[S.turn]=0;
    S.ans=cevap();
    if(!logged)log(false);
    S.phase="end";
  }
  return {state:S, advance, submit, pass};
}
export { createEngine };
