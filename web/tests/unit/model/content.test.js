import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS,EKTR,EKDE } from '../../../src/model/vocab/vocabulary.js';
import { ASKS } from '../../../src/model/vocab/questions.js';
import { pool,KAT } from '../../../src/model/vocab/categories.js';
import { right,pasDedi } from '../../../src/model/validation/validator.js';
test('Kayıtlar ve kategoriler eksiksiz',()=>{
  assert.equal(WORDS.length,1820); assert.equal(ASKS.length,311); assert.equal(KAT.length,15);
  assert.equal(new Set(WORDS.map(w=>w.de[0])).size,1704);
  for(const k of KAT) assert.ok(pool(k).length>0);
  assert.ok(EKTR.size && EKDE.size && ASKS.some(w=>w.ek));
});
test('Karma havuz Almanca başlıkları tekilleştirir',()=>{
  const rows=pool('A1+A2+B1+Yemekler');
  assert.equal(rows.length,new Set(rows.map(w=>w.de[0])).size);
});
test('Artikel, yazılı cevap ve çeviri yönü',()=>{
  const w=WORDS.find(w=>w.de[0]==='der Dienstag');
  assert.ok(right('SALI',w,'de',false,false));
  assert.ok(right('Dienstag',w,'tr',false,false));
  assert.ok(!right('Dienstag',w,'tr',true,false));
  assert.ok(right('der Dienstag',w,'tr',true,false));
  assert.ok(!right('unrelated',w,'tr',false,false));
});
test('Pas komutu ve tekrarlı sesli pas',()=>{
  assert.ok(pasDedi(['pas geç']));assert.ok(pasDedi(['pass pass']));assert.ok(!pasDedi(['was']));
});
test('Dört soru kategorisinin cevapları işlenir',()=>{
  for(const k of new Set(ASKS.map(w=>w.lv))) {
    const w=ASKS.find(x=>x.lv===k);
    assert.ok(right(w.de[0],w,'tr',false,false),k);
  }
});
