import { el } from "../../view/ui/renderer.js";

/* ---------- Online oda (PeerJS) ---------- */
// Kitaplıklar iki ayrı adresten denenir: biri açılmaz ya da takılırsa öbürüne geçilir
const kitap=async f=>{
  for(const u of["https://unpkg.com/","https://cdn.jsdelivr.net/npm/"])
  try{
    return await new Promise((ok,no)=>{
      const s=el("script"),son=g=>()=>{
        clearTimeout(t);
        if(g===no)s.remove();
        g()
      },t=setTimeout(son(no),7000);
      s.src=u+f;
      s.onload=son(ok);
      s.onerror=son(no);
      document.head.append(s)
    })
  }catch(e){}
  throw new Error("yok");
};

export { kitap };
