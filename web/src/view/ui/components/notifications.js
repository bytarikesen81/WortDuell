import { $ } from "../renderer.js";

let toastT=0;
function toast(t){
  $("toast").textContent=t;
  $("toast").hidden=false;
  clearTimeout(toastT);
  toastT=setTimeout(()=>$("toast").hidden=true,5000)
}

export { toast };
