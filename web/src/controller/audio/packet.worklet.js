registerProcessor("paket",class extends AudioWorkletProcessor{
constructor(){
  super();
  this.b=new Float32Array(960);
  this.n=0
}
process(i){
  const s=i[0][0];
  if(s)for(let k=0;k<s.length;k++){
    this.b[this.n++]=s[k];
    if(this.n===960){
      this.port.postMessage(this.b.slice());
      this.n=0
    }
  }
  return true
}
})
