function initialState(names,mode,cfg){
  return {
    mode,
    phase:"count",
    names,
    time:names.map(()=>cfg.sec*1000),
    turn:names.length>1?Math.random()*2|0:0,
    score:names.map(()=>0),
    last:null,
    q:null,
    qid:0,
    cnt:3000,
    lv:cfg.lv,
    sec:cfg.sec,
    dir:cfg.dir,
    art:cfg.art
  };
}

export { initialState };
