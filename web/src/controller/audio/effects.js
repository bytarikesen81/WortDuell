/* ---------- Kısa sesler: geri sayım, doğru, pas, süre bitti ---------- */
const bip={
  ctx:null,
  wake(){
    try{
      this.ctx=this.ctx||new (window.AudioContext||window.webkitAudioContext)();
      if(this.ctx.state!=="running")this.ctx.resume().catch(()=>{})
    }catch(e){}
  },
  ton(type,hz,sec){
    const c=this.ctx;
    if(!c||c.state!=="running")return;
    const o=c.createOscillator(),g=c.createGain(),t=c.currentTime;
    o.type=type;
    o.frequency.value=hz;
    g.gain.setValueAtTime(.07,t);
    g.gain.exponentialRampToValueAtTime(.001,t+sec);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t+sec);
  },
  say(){this.ton("sine",400,.08)},
  dogru(){this.ton("sine",880,.16)},
  pas(){this.ton("square",240,.2)},
  bitti(){this.ton("sawtooth",150,.7)}
};
// Tarayıcı sesi ancak sayfaya bir kez basılınca açar

export { bip };
