import { serializeRelayEnvelope, deserializeRelayEnvelope } from './protocol.js';
import { presence, createRandomId } from "./presence.js";

/* Fallback transport sends game messages through presence brokers when direct peer connectivity is unavailable. Web Crypto protects the payloads using ECDH and AES-GCM. The adapter exposes the PeerJS connection interface: on, send, close, open, and peer. Audio relay packets use the same channel. */
const RELAY_TOPIC_PREFIX="wortduell-tr-de/v1/hat/";
const encodeBase64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))),decodeBase64=serializedPayload=>Uint8Array.from(atob(serializedPayload),channel=>channel.charCodeAt(0));
const messageRelay={
  addresses:new Set(),
  inbox:"",
  onConnection:null,
  connections:new Map(),
  // Timer snapshots and heartbeats use best-effort delivery; other messages request delivery acknowledgement.
  publishEnvelope(address,envelope,qualityOfService=1,preferredClient){
    const serializedPayload=JSON.stringify(serializeRelayEnvelope(envelope));
    (preferredClient&&preferredClient.connected?[preferredClient]:presence.clients).forEach(channel=>{if(channel.connected)channel.publish(RELAY_TOPIC_PREFIX+address,serializedPayload,{qos:qualityOfService})})
  },
  subscribe(address){
    this.addresses.add(address);
    presence.clients.forEach(channel=>{if(channel.connected)channel.subscribe(RELAY_TOPIC_PREFIX+address,{qos:1})})
  },
  unsubscribe(address){
    if(this.addresses.delete(address))presence.clients.forEach(channel=>{if(channel.connected)channel.unsubscribe(RELAY_TOPIC_PREFIX+address)})
  },
  reset(){
    for(const channel of [...this.connections.values()])channel.close();
    for(const address of [...this.addresses])this.unsubscribe(address);
    this.inbox="";
    this.onConnection=null
  },
  // Hosts and waiting players subscribe to their own address.
  listenForConnections(address,listener){
    if(this.inbox)this.unsubscribe(this.inbox);
    this.inbox=address;
    this.onConnection=listener;
    this.subscribe(address)
  },
  // Joining players connect to the waiting address.
  openConnection(address,peerId){
    const id=createRandomId(16),channel=this.createConnection(id,address,address);
    this.subscribe("m-"+id);
    const retryHandshake=async()=>{
      if(channel.open||channel.isClosed)return;
      const publicKey=await channel.exportPublicKey();
      if(!channel.open&&!channel.isClosed)this.publishEnvelope(address,{connectionId:id,operation:1,publicKey,peerId:peerId});
      setTimeout(retryHandshake,1200)
    };
    retryHandshake().catch(()=>{});
    channel.on("close",()=>this.unsubscribe("m-"+id));
    return channel;
  },
  handleRelayMessage(topic,payload,broker){
    if(payload.length>9000)return;
    let message;
    try{message=deserializeRelayEnvelope(JSON.parse(payload.toString()))}catch(error){return}
    if(!message||typeof message.connectionId!=="string"||!/^[a-z0-9]{16}$/.test(message.connectionId))return;
    const isInbox=topic===RELAY_TOPIC_PREFIX+this.inbox;
    let channel=this.connections.get(message.connectionId);
    if(typeof message.ciphertext==="string"){
      if(channel)channel.receiveEncryptedMessage(message.ciphertext,broker);
      return
    }
    if(message.operation!==1||typeof message.publicKey!=="string"||message.publicKey.length>120)return;
    if(isInbox){
      const reply=()=>channel.exportPublicKey().then(publicKey=>this.publishEnvelope("m-"+message.connectionId,{connectionId:message.connectionId,operation:1,publicKey})).catch(()=>{});
      if(channel){
        if(channel.open)reply();
        return
      }
      if(!this.onConnection||this.connections.size>20)return;
      channel=this.createConnection(message.connectionId,"m-"+message.connectionId,typeof message.peerId==="string"?message.peerId.slice(0,64):"");
      const listener=this.onConnection;
      channel.establishKey(message.publicKey).then(()=>{
        if(channel.isClosed)return;
        channel.open=true;
        listener(channel);
        reply()
      }).catch(()=>channel.finishConnection());
    }else if(channel&&!channel.open&&!channel.isEstablishing){
      channel.isEstablishing=true;
      channel.establishKey(message.publicKey).then(()=>{if(!channel.isClosed){
        channel.open=true;
        channel.emit("open")
      }}).catch(()=>channel.finishConnection());
    }
  },
  createConnection(id,targetAddress,peer){
    const KEY_ALGORITHM={name:"ECDH",namedCurve:"P-256"},subtleCrypto=crypto.subtle,handlers={},keyPair=subtleCrypto.generateKey(KEY_ALGORITHM,false,["deriveKey"]);
    let sequenceNumber=0,latestStateSequence=-1,highestSequence=-1,key=null,outboundQueue=Promise.resolve(),inboundQueue=Promise.resolve();
    const receivedSequences=new Set();
    const channel={
      peer,
      open:false,
      isRelayed:true,
      isClosed:false,
      on(publicKey,listener){
        (handlers[publicKey]=handlers[publicKey]||[]).push(listener);
        return channel
      },
      emit(publicKey,decodedPacket){(handlers[publicKey]||[]).forEach(listener=>listener(decodedPacket))},
      async exportPublicKey(){return encodeBase64(await subtleCrypto.exportKey("raw",(await keyPair).publicKey))},
      async establishKey(publicKey){
        key=await subtleCrypto.deriveKey({name:"ECDH",public:await subtleCrypto.importKey("raw",decodeBase64(publicKey),KEY_ALGORITHM,false,[])},(await keyPair).privateKey,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])
      },
      send(message){
        if(!key||channel.isClosed)return;
        const sequence=sequenceNumber++,serializedPayload=JSON.stringify([sequence,message]);
        outboundQueue=outboundQueue.then(async()=>{
          const iv=crypto.getRandomValues(new Uint8Array(12)),encryptedBytes=new Uint8Array(await subtleCrypto.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(serializedPayload))),bytes=new Uint8Array(12+encryptedBytes.length);
          bytes.set(iv);
          bytes.set(encryptedBytes,12);
          messageRelay.publishEnvelope(targetAddress,{connectionId:id,ciphertext:encodeBase64(bytes)},message.t==="ping"||message.t==="state"||message.t==="ses"?0:1,message.t==="ses"?channel.preferredBroker:null)
        }).catch(()=>{});
      },
      // Deduplicate messages arriving from both brokers and discard older room or game snapshots.
      receiveEncryptedMessage(encryptedPayload,broker){
        inboundQueue=inboundQueue.then(async()=>{
          let decodedPacket;
          try{
            const bytes=decodeBase64(encryptedPayload);
            decodedPacket=JSON.parse(new TextDecoder().decode(await subtleCrypto.decrypt({name:"AES-GCM",iv:bytes.slice(0,12)},key,bytes.slice(12))))
          }catch(error){return}
          const [sequence,message]=decodedPacket;
          if(channel.isClosed||!message||receivedSequences.has(sequence)||sequence<highestSequence-300)return;
          channel.preferredBroker=broker; // Remember the fastest broker for outgoing audio.
          receivedSequences.add(sequence);
          highestSequence=Math.max(highestSequence,sequence);
          if(receivedSequences.size>600)for(const encryptedBytes of receivedSequences)if(encryptedBytes<highestSequence-300)receivedSequences.delete(encryptedBytes);
          if(message.t==="state"||message.t==="room"){
            if(sequence<latestStateSequence)return;
            latestStateSequence=sequence
          }
          if(message.t==="son")channel.finishConnection();else channel.emit("data",message);
        }).catch(error=>console.error(error));
      },
      close(){
        if(channel.isClosed)return;
        if(channel.open)channel.send({t:"son"});
        channel.finishConnection()
      },
      finishConnection(){
        if(channel.isClosed)return;
        channel.isClosed=true;
        channel.open=false;
        messageRelay.connections.delete(id);
        channel.emit("close")
      }
    };
    this.connections.set(id,channel);
    return channel;
  }
};

export { RELAY_TOPIC_PREFIX, encodeBase64, decodeBase64, messageRelay };
