import { questionRecords, extraQuestions, groups } from "./vocabulary.js";

const ASKS = questionRecords.map(w => {
  const ek = extraQuestions[w.lv]?.[w.q];
  return ek ? {...w, ek} : w;
});
const SORULAR = groups(ASKS);
// Boşluk doldurmalı kategoriler
const isGap=k=>k==="Bağlaçlar"||k==="Verben mit Präposition";

export { ASKS, SORULAR, isGap };
