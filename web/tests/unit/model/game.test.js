import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../../../src/model/game/engine.js';
import { WORDS } from '../../../src/model/vocab/vocabulary.js';
import { winner } from '../../../src/model/game/scoring.js';
const make = (names=['A','B'])=>createEngine(names,names.length===1?'solo':'local',{lv:'A1',dir:'de',sec:30,art:false});
const correct = s=>WORDS.find(w=>w.de[0]===s.q.text).tr[0];
test('3 saniyelik geri sayım oyuncunun saatini tüketmez',()=>{
  const e=make(); e.advance(2999); assert.equal(e.state.q,null);
  e.advance(1); assert.equal(e.state.qid,1); assert.deepEqual(e.state.time,[30000,30000]);
});
test('Doğru cevap sırayı değiştirir, saatler ayrı kalır',()=>{
  const e=make(),s=e.state,i=s.turn;
  e.advance(3000); e.advance(90);
  e.submit(i,1,[correct(s)],true,true,false); e.advance(10);
  assert.equal(s.score[i],1); assert.equal(s.turn,1-i);
  assert.equal(s.time[i],29910); assert.equal(s.time[1-i],29990);
});
test('Eski veya yanlış oyuncuya ait mesaj puan kazandırmaz',()=>{
  const e=make(),s=e.state; e.advance(3000);
  for (const [i,id] of [[s.turn,0],[1-s.turn,1]]) e.submit(i,id,[correct(s)],true,true);
  assert.equal(s.qid,1); assert.deepEqual(s.score,[0,0]);
});
test('Pas üç saniye sürer ve sıra aynı oyuncuda kalır',()=>{
  const e=make(),s=e.state,i=s.turn;
  e.advance(3000);e.submit(i,1,['pas'],true,true);
  e.advance(2999);assert.equal(s.cover.ms,1);
  e.advance(1);assert.equal(s.cover,null);assert.equal(s.qid,2);
  assert.equal(s.time[i],27000);assert.equal(s.turn,i);
});
test('Süre bitince cevap kabul edilmez',()=>{
  const e=make(),s=e.state,i=s.turn;
  e.advance(3000);e.advance(30000);e.submit(i,1,[correct(s)],true,true);
  assert.equal(s.phase,'end'); assert.equal(winner(s),1-i);assert.equal(s.score[i],0);
});
test('Solo modunda puan artar ve sıra oyuncuda kalır',()=>{
  const e=make(['A']),s=e.state;e.advance(3000);
  e.submit(0,1,[correct(s)],true,true);
  assert.equal(s.score[0],1);assert.equal(s.turn,0);assert.equal(winner(s),null);
});
