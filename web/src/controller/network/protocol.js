// Compatibility boundary: preserve legacy wire fields, message types, and stored keys.
const MESSAGE_FIELDS = {t:'type',s:'gameState',r:'roomState',o:'options',m:'text',q:'searchCriteria',qid:'questionId',texts:'answerTexts',final:'isFinal',pas:'allowPass',ses:'isSpeechInput',names:'playerNames',f:'frames'};
const CONFIG_FIELDS = {lv:'category',dir:'direction',sec:'durationSeconds',art:'requireArticle',tog:'toggleCategory'};
const STATE_FIELDS = {names:'playerNames',time:'remainingTimeMs',turn:'activePlayerIndex',score:'scores',last:'lastAnswer',q:'question',qid:'questionId',cnt:'countdownMs',lv:'category',sec:'durationSeconds',dir:'direction',art:'requireArticle',cover:'answerReveal',ans:'finalAnswer'};
const ROOM_FIELDS = {names:'playerNames',cfg:'gameConfig',by:'selectedBy',left:'departedPlayerName',gone:'disconnectedPlayerName'};
const QUESTION_FIELDS = {dir:'direction',k:'category',l:'sourceCategory',tr:'turkishAnswers',noun:'isNoun'};
const ANSWER_FIELDS = {de:'germanAnswers',tr:'turkishAnswers',ok:'isCorrect',who:'playerIndex'};
const REVEAL_FIELDS = {ms:'remainingMs',sub:'description'};
const SEARCH_FIELDS = {k:'category',d:'direction',t:'startedAt',p:'peerId',n:'name'};
const PRESENCE_FIELDS = {i:'id',q:'searchCriteria',x:'isLeaving',h:'isHello'};
const RELAY_FIELDS = {c:'connectionId',o:'operation',k:'publicKey',p:'peerId',d:'ciphertext'};
const VOICE_FIELDS = {hear:'canHearOpponent',talk:'shouldTransmitAudio'};
const MESSAGE_TYPES = {hi:'hello',rnd:'randomMatch',cfg:'config',ans:'answer',say:'notification',again:'rematch',ses:'audio',sohbet:'chatCapability',son:'close'};
const PHASES = {count:'countdown',play:'playing',end:'ended'};
const adaptedConnections = new WeakSet();
function mapValue(value,mapping,shouldSerialize) {
 if(!shouldSerialize) return Object.hasOwn(mapping,value)?mapping[value]:value;
 return Object.entries(mapping).find(([,internal])=>internal===value)?.[0]??value;
}
function mapFields(value,mapping,shouldSerialize,nested={}) {
 if(!value||typeof value!=='object'||Array.isArray(value))return value;
 return Object.fromEntries(Object.entries(value).map(([field,entry])=>{
  const wireField=shouldSerialize?mapValue(field,mapping,true):field;
  const resultField=shouldSerialize?wireField:mapValue(field,mapping,false);
  return [resultField,Object.hasOwn(nested,wireField)?nested[wireField](entry,shouldSerialize):entry];
 }));
}
function mapSearch(value,shouldSerialize){return mapFields(value,SEARCH_FIELDS,shouldSerialize)}
function mapConfig(value,shouldSerialize){return mapFields(value,CONFIG_FIELDS,shouldSerialize)}
function mapState(value,shouldSerialize){return mapFields(value,STATE_FIELDS,shouldSerialize,{
 phase:(phase,serialize)=>mapValue(phase,PHASES,serialize),
 q:(question,serialize)=>mapFields(question,QUESTION_FIELDS,serialize),
 last:(answer,serialize)=>mapFields(answer,ANSWER_FIELDS,serialize),
 cover:(reveal,serialize)=>mapFields(reveal,REVEAL_FIELDS,serialize)
})}
function mapRoom(value,shouldSerialize){return mapFields(value,ROOM_FIELDS,shouldSerialize,{cfg:mapConfig})}
function mapMessage(value,shouldSerialize){return mapFields(value,MESSAGE_FIELDS,shouldSerialize,{t:(type,serialize)=>mapValue(type,MESSAGE_TYPES,serialize),s:mapState,r:mapRoom,o:mapConfig,q:mapSearch})}
function serializeMessage(message){return mapMessage(message,true)}
function deserializeMessage(message){return mapMessage(message,false)}
function serializePresence(message){return mapFields(message,PRESENCE_FIELDS,true,{q:mapSearch})}
function deserializePresence(message){return mapFields(message,PRESENCE_FIELDS,false,{q:mapSearch})}
function serializeRelayEnvelope(envelope){return mapFields(envelope,RELAY_FIELDS,true)}
function deserializeRelayEnvelope(envelope){return mapFields(envelope,RELAY_FIELDS,false)}
function serializeVoicePreferences(preferences){return mapFields(preferences,VOICE_FIELDS,true)}
function deserializeVoicePreferences(preferences){return mapFields(preferences,VOICE_FIELDS,false)}
// PeerJS and the MQTT fallback expose the same legacy transport interface.
function adaptConnection(channel){
 if(!channel||adaptedConnections.has(channel))return channel;
 const sendWireMessage=channel.send.bind(channel),subscribe=channel.on.bind(channel);
 channel.send=message=>sendWireMessage(serializeMessage(message));
 channel.on=(eventName,listener)=>subscribe(eventName,eventName==='data'?wireMessage=>listener(deserializeMessage(wireMessage)):listener);
 adaptedConnections.add(channel);
 return channel;
}
export {serializeMessage,deserializeMessage,serializePresence,deserializePresence,serializeRelayEnvelope,deserializeRelayEnvelope,serializeVoicePreferences,deserializeVoicePreferences,adaptConnection};
