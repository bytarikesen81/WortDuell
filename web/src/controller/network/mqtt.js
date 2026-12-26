import { kitap } from "./loader.js";
import { TOPIC } from "./presence.js";
import { hat, HAT } from "./relay.js";

async function connectBrokers(){
  while(!window.mqtt)try{await kitap("mqtt@5.10.1/dist/mqtt.min.js")}catch(e){await new Promise(r=>setTimeout(r,3000))}
  ["wss://broker.emqx.io:8084/mqtt","wss://broker.hivemq.com:8884/mqtt"].forEach((u,n)=>{
    const c=mqtt.connect(u,{
      clientId:"wd"+n+this.id,
      clean:true,
      connectTimeout:9000,
      reconnectPeriod:2500,
      will:{topic:TOPIC,payload:JSON.stringify({i:this.id,x:1}),qos:0}
    });
    c.on("connect",()=>{
      c.subscribe(TOPIC,()=>{
        this.pub({h:1});
        this.ui()
      });
      for(const a of hat.adr)c.subscribe(HAT+a,{qos:1})
    });
    c.on("message",(t,b)=>t===TOPIC?this.got(b):hat.got(t,b,c));
    c.on("error",()=>{});
    c.on("close",()=>this.ui());
    this.cl.push(c);
  });
}
export { connectBrokers };
