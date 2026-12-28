import { activeLanguageMode, DEFAULT_LANGUAGE_MODE, LANGUAGE_MODES } from '../../localization/language-modes.js';
import { convertCategorySelection } from '../../model/vocab/category-ids.js';
import { isValidIncomingMessage } from './message-validation.js';
// Compatibility boundary: preserve legacy wire fields, message types, and stored keys.
const MESSAGE_FIELDS = {lp:'languagePair',t:'type',s:'gameState',r:'roomState',o:'options',m:'text',q:'searchCriteria',qid:'questionId',texts:'answerTexts',final:'isFinal',pas:'allowPass',ses:'isSpeechInput',names:'playerNames',f:'frames'};
const CONFIG_FIELDS = {lv:'category',dir:'direction',sec:'durationSeconds',art:'requireArticle',tog:'toggleCategory'};
const STATE_FIELDS = {lp:'languagePair',names:'playerNames',time:'remainingTimeMs',turn:'activePlayerIndex',score:'scores',last:'lastAnswer',q:'question',qid:'questionId',cnt:'countdownMs',lv:'category',sec:'durationSeconds',dir:'direction',art:'requireArticle',cover:'answerReveal',ans:'finalAnswer'};
const ROOM_FIELDS = {lp:'languagePair',names:'playerNames',cfg:'gameConfig',by:'selectedBy',left:'departedPlayerName',gone:'disconnectedPlayerName'};
const QUESTION_FIELDS = {dir:'direction',k:'category',l:'sourceCategory',noun:'isNoun'};
const ANSWER_FIELDS = {de:'germanAnswers',ok:'isCorrect',who:'playerIndex'};
const REVEAL_FIELDS = {ms:'remainingMs',sub:'description'};
const SEARCH_FIELDS = {lp:'languagePair',k:'category',d:'direction',t:'startedAt',p:'peerId',n:'name'};
const PRESENCE_FIELDS = {lp:'languagePair',i:'id',q:'searchCriteria',x:'isLeaving',h:'isHello'};
const RELAY_FIELDS = {c:'connectionId',o:'operation',k:'publicKey',p:'peerId',d:'ciphertext'};
const VOICE_FIELDS = {hear:'canHearOpponent',talk:'shouldTransmitAudio'};
const MESSAGE_TYPES = {hi:'hello',rnd:'randomMatch',cfg:'config',ans:'answer',say:'notification',again:'rematch',ses:'audio',sohbet:'chatCapability',son:'close'};
const PHASES = {count:'countdown',play:'playing',end:'ended'};
const adaptedConnections = new WeakSet();
function mapValue(value,mapping,shouldSerialize) {
 if(!shouldSerialize) return typeof value === 'string' && Object.hasOwn(mapping,value)?mapping[value]:value;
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
// Missing metadata identifies a legacy TR-DE packet. Explicit declarations must agree.
function getLanguagePair(packet) {
    if (!packet || typeof packet !== 'object' || Array.isArray(packet)) return null;
    const room = packet.roomState ?? packet.r;
    const state = packet.gameState ?? packet.s;
    const aliases = [
        [packet, 'r', 'roomState'], [packet, 's', 'gameState'], [packet, 'q', 'searchCriteria'],
        [packet, 'o', 'options'], [room, 'cfg', 'gameConfig'], [state, 'q', 'question'], [state, 'last', 'lastAnswer']
    ];
    if (aliases.some(([value, short, long]) => value && Object.hasOwn(value, short) && Object.hasOwn(value, long)))
        return null;
    const fields = [packet, packet.searchCriteria ?? packet.q, room, room?.gameConfig ?? room?.cfg,
        state, state?.question ?? state?.q, state?.lastAnswer ?? state?.last, packet.options ?? packet.o];
    let pair;
    for (const field of fields) {
        if (!field || typeof field !== 'object') continue;
        for (const key of ['lp', 'languagePair']) {
            if (!Object.hasOwn(field, key)) continue;
            const value = field[key];
            if (typeof value !== 'string' || !Object.hasOwn(LANGUAGE_MODES, value) ||
                (pair !== undefined && value !== pair)) return null;
            pair = value;
        }
    }
    pair ??= DEFAULT_LANGUAGE_MODE;
    const answerField = LANGUAGE_MODES[pair].vocabulary.answerField;
    for (const answer of [state?.question ?? state?.q, state?.lastAnswer ?? state?.last]) {
        if (!answer || typeof answer !== 'object') continue;
        const keys = ['tr', 'en', 'translationAnswers'].filter(key => Object.hasOwn(answer, key));
        if (keys.length > 1 || (keys.length && keys[0] !== 'translationAnswers' && keys[0] !== answerField))
            return null;
    }
    return pair;
}
function isCompatiblePacket(packet) {
    return packet?.type !== 'languageMismatch' && getLanguagePair(packet) === activeLanguageMode;
}
function mapSearch(value,shouldSerialize){return mapFields(value,SEARCH_FIELDS,shouldSerialize,{k:convertCategorySelection})}
function mapConfig(value,shouldSerialize){return mapFields(value,CONFIG_FIELDS,shouldSerialize,{lv:convertCategorySelection,tog:convertCategorySelection})}
function mapState(value,shouldSerialize,answerField){return mapFields(value,STATE_FIELDS,shouldSerialize,{
 lv:convertCategorySelection,
 phase:(phase,serialize)=>mapValue(phase,PHASES,serialize),
 q:(question,serialize)=>mapFields(question,{...QUESTION_FIELDS,[answerField]:'translationAnswers'},serialize,{k:convertCategorySelection,l:convertCategorySelection}),
 last:(answer,serialize)=>mapFields(answer,{...ANSWER_FIELDS,[answerField]:'translationAnswers'},serialize),
 cover:(reveal,serialize)=>mapFields(reveal,REVEAL_FIELDS,serialize)
})}
function mapRoom(value,shouldSerialize){return mapFields(value,ROOM_FIELDS,shouldSerialize,{cfg:mapConfig})}
function mapMessage(value, shouldSerialize) {
    const pair = getLanguagePair(value);
    if (!pair) return shouldSerialize ? null : { type: 'languageMismatch' };
    const answerField = LANGUAGE_MODES[pair].vocabulary.answerField;
    return mapFields(value, MESSAGE_FIELDS, shouldSerialize, {
        t: (type, serialize) => mapValue(type, MESSAGE_TYPES, serialize),
        s: (state, serialize) => mapState(state, serialize, answerField),
        r: mapRoom, o: mapConfig, q: mapSearch
    });
}
function serializeMessage(message){return mapMessage(message,true)}
function deserializeMessage(message){return mapMessage(message,false)}
function serializePresence(message){return getLanguagePair(message) ? mapFields(message,PRESENCE_FIELDS,true,{q:mapSearch}) : null;}
function deserializePresence(message){
    return getLanguagePair(message) ? mapFields(message,PRESENCE_FIELDS,false,{q:mapSearch}) : null;
}
function serializeRelayEnvelope(envelope){return mapFields(envelope,RELAY_FIELDS,true)}
function deserializeRelayEnvelope(envelope){return mapFields(envelope,RELAY_FIELDS,false)}
function serializeVoicePreferences(preferences){return mapFields(preferences,VOICE_FIELDS,true)}
function deserializeVoicePreferences(preferences){return mapFields(preferences,VOICE_FIELDS,false)}
// PeerJS and the MQTT fallback expose the same legacy transport interface.
function adaptConnection(channel){
 if(!channel||adaptedConnections.has(channel))return channel;
 const sendWireMessage=channel.send.bind(channel),subscribe=channel.on.bind(channel);
 const languagePair = activeLanguageMode;
 channel.send=message=>{
  if (Object.hasOwn(message, 'languagePair') && message.languagePair !== languagePair) return;
  const packet = serializeMessage({...message, languagePair});
  if (packet) return sendWireMessage(packet);
 };
 // Keep the legacy codec lossless. Only complete messages reach transport listeners.
 channel.on = (eventName, listener) => subscribe(eventName, eventName === 'data' ? wireMessage => {
    if (!wireMessage || typeof wireMessage !== 'object' || Array.isArray(wireMessage)) return;
    if (Object.hasOwn(wireMessage, 't') && Object.hasOwn(wireMessage, 'type')) return;
    const message = deserializeMessage(wireMessage);
    if (!isCompatiblePacket(message)) return listener({ type: 'languageMismatch' });
    if (isValidIncomingMessage(message)) return listener(message);
 } : listener);
 adaptedConnections.add(channel);
 return channel;
}
export {getLanguagePair,isCompatiblePacket,serializeMessage,deserializeMessage,serializePresence,deserializePresence,serializeRelayEnvelope,deserializeRelayEnvelope,serializeVoicePreferences,deserializeVoicePreferences,adaptConnection};
