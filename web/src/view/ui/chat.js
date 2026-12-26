import { $, el } from "./renderer.js";

const chatView={
  sifir(){
    this.var=this.sus=false;
    this.yeni=0;
    this.gelen=[];
    $("chatI").value="";
    $("chatL").textContent="";
    $("chatL").append(el("p","İlk mesajı sen yaz.","not"));
    this.kapat();
    this.ui()
  },
  goster(on){
    on=on&&this.var;
    if($("bChat").hidden===!on)return;
    $("bChat").hidden=!on;
    if(!on)this.kapat()
  },
  ui(){
    $("bChat").lastChild.textContent=this.yeni?this.yeni>9?"9+":this.yeni:"";
    const t="Sohbet"+(this.yeni?", "+this.yeni+" yeni mesaj":"");
    $("bChat").setAttribute("aria-label",t);
    $("bChat").title=t;
    $("bChat").setAttribute("aria-expanded",!$("chat").hidden);
    $("bSus").textContent=this.sus?"Geri aç":"Sustur";
  },
  ac(){
    $("chat").hidden=false;
    $("chatP").hidden=true;
    this.yeni=0;
    this.ui();
    $("chatL").scrollTop=1e6;
    $("chatI").focus({preventScroll:true})
  },
  kapat(){
    $("chat").hidden=$("chatP").hidden=true;
    $("bChat").setAttribute("aria-expanded",false)
  },
  yaziyor(){
    return !$("chat").hidden&&document.activeElement===$("chatI")&&!!$("chatI").value
  },
  // Dar ekranda kutu soruyu örter: sıra sana gelince kapanır, yazmaktaysan kapanmaz
  sira(){
    if(!$("chat").hidden&&!this.yaziyor()&&matchMedia("(max-width:860px)").matches)this.kapat()
  },
  ekle(m,cls){
    const l=$("chatL"),n=l.querySelector(".not");
    if(n)n.remove();
    l.append(el("p",m,cls));
    while(l.children.length>100)l.firstChild.remove();
    l.scrollTop=1e6;
  },
};
export { chatView };
