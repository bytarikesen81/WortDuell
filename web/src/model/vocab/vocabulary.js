async function loadJson(file) {
    const url = new URL('../../../data/' + file + '.json', import.meta.url);
    if (url.protocol === 'file:' && typeof process !== 'undefined') {
        const { readFile } = await import('node:fs/promises');
        return JSON.parse(await readFile(url, 'utf8'));
    }
    const response = await fetch(url);
    if (!response.ok)
        throw new Error('Failed to load ' + file + ' (' + response.status + ')');
    return response.json();
}
// Keep the on-disk vocabulary schema compatible with the original application.
function deserializeRecord(record) {
    const result = {
        category: record.lv,
        germanAnswers: record.de,
        turkishAnswers: record.tr
    };
    if (Object.hasOwn(record, 'q')) result.question = record.q;
    if (Object.hasOwn(record, 'not')) result.note = record.not;
    return result;
}
const [levelRecords, topicRecords, turkishAlternatives, germanAlternatives, questionAlternatives, rawQuestionRecords] = await Promise.all([
    'vocabulary/levels', 'vocabulary/topics', 'alternatives/turkish',
    'alternatives/german', 'alternatives/questions', 'questions/questions'
].map(loadJson));
const levels = levelRecords.map(deserializeRecord);
const topics = topicRecords.map(deserializeRecord);
const questionRecords = rawQuestionRecords.map(deserializeRecord);
const VOCABULARY_RECORDS = [...levels, ...topics];
const TURKISH_ALTERNATIVES = new Map(Object.entries(turkishAlternatives));
const GERMAN_ALTERNATIVES = new Map(Object.entries(germanAlternatives));
const groupCategories = rows => Object.fromEntries(rows.map(record => [record.category, true]));
const LEVEL_CATEGORIES = groupCategories(levels);
const VOCABULARY_CATEGORIES = groupCategories(VOCABULARY_RECORDS);
export { questionAlternatives, questionRecords, VOCABULARY_RECORDS, TURKISH_ALTERNATIVES, GERMAN_ALTERNATIVES, groupCategories, LEVEL_CATEGORIES, VOCABULARY_CATEGORIES };
