import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { WORDS } from '../../src/model/vocab/vocabulary.js';

// Simulate the DOM and the clock. No broker, audio device or remote peer is used.
const noop=()=>{};
class Element {
  dataset={}; children=[]; style={setProperty:noop, removeProperty:noop};
  classList={add:noop,remove:noop,toggle:noop}; parts=new Map(); value=''; hidden=false;
  append(...items){this.children.push(...items)}
  prepend(...items){this.children.unshift(...items)}
  cloneNode(){return Object.assign(new Element(),{dataset:{...this.dataset}})}
  querySelector(q){if(!this.parts.has(q))this.parts.set(q,new Element());return this.parts.get(q)}
  querySelectorAll(){return []}
  get lastChild(){return this.children.at(-1)??this.querySelector('last')}
  get lastElementChild(){return this.lastChild}
  get firstChild(){return this.children[0]??this.querySelector('first')}
  remove(){} setAttribute(){} insertAdjacentHTML(){} focus(){} select(){} close(){} showModal(){} scrollIntoView(){}
}
const html=await readFile(new URL('../../index.html',import.meta.url),'utf8');
const ids=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,new Element()]));
const get=id=>{assert.ok(ids.has(id),'Unknown HTML ID '+id);return ids.get(id)};
for(const id of ['pick','end','game','lobby','chat'])get(id).hidden=true;
const seats=[new Element(),new Element()];
const timers=new Map();
let time=0;
Object.assign(globalThis,{
  setTimeout:()=>0, window:globalThis, innerWidth:1280, scrollTo:noop, addEventListener:noop,
  mqtt:{connect:()=>({on:noop})}, location:new URL('http://localhost/'),
  matchMedia:()=>({matches:false}), ResizeObserver:class {observe(){}},
  performance:{now:()=>time},
  setInterval:(fn,delay)=>{timers.set(fn,delay);return fn},
  clearInterval:fn=>timers.delete(fn),
  document:{
    body:new Element(),createElement:()=>new Element(),getElementById:get,
    querySelector:()=>new Element(),
    querySelectorAll:q=>q.endsWith(' .seat')?seats:q==='#lvs button'?get('lvs').children:[]
  }
});
function step(ms) {
  time+=ms;
  const ticks=[...timers].filter(([,n])=>n===100);
  assert.equal(ticks.length,1);ticks[0][0]();
}
await import('../../src/controller/start.js');
const {session}=await import('../../src/controller/session/runtime.js');
const {fromGuest}=await import('../../src/controller/session/match-controller.js');
const event={preventDefault:noop};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function choose(){get('lvs').children.find(b=>b.dataset.k==='A1').onclick()}
test('DOM simülasyonu • kartlar, solo, pas, süre sonu ve rövanş',async()=>{
  assert.equal(get('lvs').children.length,15);
  get('bSolo').onclick();choose();get('bStart').onclick();await flush();
  step(3000);assert.equal(session.S.phase,'play');
  get('bPass').onclick();assert.ok(session.S.cover);
  step(3000);assert.equal(session.S.qid,2);
  step(42000);assert.equal(document.body.dataset.s,'end');
  get('bAgain').onclick();await flush();step(3000);
  assert.equal(session.S.qid,1);get('bQuit').onclick();assert.equal(session.S,null);
});
test('DOM simülasyonu • iki oyuncu, doğru yazılı cevap ve zaman dağılımı',async()=>{
  get('bLocal').onclick();get('fLocal').onsubmit(event);
  choose();get('bStart').onclick();await flush();step(3000);
  const s=session.S,i=s.turn;
  get('txt').value=WORDS.find(w=>w.de[0]===s.q.text).tr[0];
  time+=90;get('ans').onsubmit(event);step(10);
  assert.equal(s.score[i],1);assert.equal(s.time[i],44910);assert.equal(s.time[1-i],44990);
  step(45000);assert.equal(s.wins[i],1);get('bQuit').onclick();
});
test('Misafir ayar mesajı • geçersiz süre reddedilir',()=>{
  get('fLocal').onsubmit(event);
  fromGuest({t:'cfg',o:{sec:999}});assert.equal(session.Rm.cfg.sec,45);
  fromGuest({t:'cfg',o:{sec:60}});assert.equal(session.Rm.cfg.sec,60);get('bQuit').onclick();
});
test('Son anda gelen cevap süresi dolan oyuncuyu kurtarmaz',async()=>{
  get('fLocal').onsubmit(event);choose();get('bStart').onclick();await flush();step(3000);
  const s=session.S,i=s.turn;
  get('txt').value=WORDS.find(w=>w.de[0]===s.q.text).tr[0];
  time+=45001;get('ans').onsubmit(event);
  assert.equal(s.phase,'end');assert.equal(s.score[i],0);assert.equal(s.wins[1-i],1);
  get('bQuit').onclick();
});
test('Simüle edilen host, misafir ve sohbet mesajları',async()=>{
  const {net}=await import('../../src/controller/network/peer.js');
  const {fromHost}=await import('../../src/controller/session/match-controller.js');
  const messages=[];
  net.conn={open:true,send:m=>messages.push(m)};net.role='guest';session.me=1;
  fromHost({t:'room',r:{mode:'online',names:['A','B'],wins:[0,0],cfg:{lv:'A1',dir:'de',sec:30,art:false}}});
  fromHost({t:'state',s:{mode:'online',phase:'play',names:['A','B'],score:[0,0],time:[30000,30000],turn:1,qid:1,q:{dir:'de',text:'der Baum',l:'A1'},lv:'A1',sec:30}});
  get('txt').value='ağaç';get('ans').onsubmit(event);
  assert.ok(messages.some(m=>m.t==='ans'&&m.qid===1&&m.texts[0]==='ağaç'));
  fromHost({t:'sohbet'});get('chatI').value='Hallo';get('fChat').onsubmit(event);
  assert.ok(messages.some(m=>m.t==='chat'&&m.m==='Hallo'));
  net.conn=null;net.role=null;get('bQuit').onclick();
});
