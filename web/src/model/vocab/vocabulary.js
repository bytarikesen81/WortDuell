async function loadJSON(file) {
  const url = new URL('../../../data/' + file + '.json', import.meta.url);
  if (url.protocol === 'file:' && typeof process !== 'undefined') {
    const { readFile } = await import('node:fs/promises');
    return JSON.parse(await readFile(url, 'utf8'));
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(file + ' yüklenemedi (' + response.status + ')');
  return response.json();
}
const [levels, topics, tr, de, extraQuestions, questionRecords] = await Promise.all([
'vocabulary/levels', 'vocabulary/topics', 'alternatives/turkish',
'alternatives/german', 'alternatives/questions', 'questions/questions'
].map(loadJSON));
const WORDS = [...levels, ...topics];
const EKTR = new Map(Object.entries(tr));
const EKDE = new Map(Object.entries(de));
const groups = rows => Object.fromEntries(rows.map(w => [w.lv, true]));
const KELIMELER = groups(levels);
const LISTE = groups(WORDS);

export { extraQuestions, questionRecords, WORDS, EKTR, EKDE, groups, KELIMELER, LISTE };
