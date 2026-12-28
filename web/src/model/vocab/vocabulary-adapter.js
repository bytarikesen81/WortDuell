import { LANGUAGE_MODES, activeLanguageMode } from '../../localization/language-modes.js';
import { CATEGORY, getCategoryId } from './category-ids.js';

async function loadJson(path) {
    const url = new URL('../../../data/' + path + '.json', import.meta.url);
    if (url.protocol === 'file:' && typeof process !== 'undefined') {
        const { readFile } = await import('node:fs/promises');
        return JSON.parse(await readFile(url, 'utf8'));
    }
    const response = await fetch(url);
    if (!response.ok)
        throw new Error('Failed to load ' + path + ' (' + response.status + ')');
    return response.json();
}

function deserializeRecord(record, answerField) {
    const category = getCategoryId(record.lv);
    if (!Object.values(CATEGORY).includes(category))
        throw new Error('Unknown vocabulary category: ' + record.lv);
    if (!Array.isArray(record.de) || !Array.isArray(record[answerField]))
        throw new Error('Invalid vocabulary answers for ' + category + ': expected de and ' + answerField);
    const result = { category, germanAnswers: record.de, translationAnswers: record[answerField] };
    if (Object.hasOwn(record, 'q')) result.question = record.q;
    if (Object.hasOwn(record, 'not')) result.note = record.not;
    return result;
}

export async function loadVocabulary(mode = activeLanguageMode, readJson = loadJson) {
    if (!Object.hasOwn(LANGUAGE_MODES, mode))
        throw new Error('Unsupported vocabulary mode: ' + mode);
    const { root, answerField, alternatives } = LANGUAGE_MODES[mode].vocabulary;
    const [levels, topics, questions, translations, german, questionAlternatives] = await Promise.all([
        'vocabulary/levels', 'vocabulary/topics', 'questions/questions',
        'alternatives/' + alternatives, 'alternatives/german', 'alternatives/questions'
    ].map(path => readJson(root + path)));
    const normalize = record => deserializeRecord(record, answerField);
    const alternativesByCategory = new Map(Object.entries(questionAlternatives)
        .map(([key, entries]) => [getCategoryId(key), entries]));
    return {
        levels: levels.map(normalize),
        topics: topics.map(normalize),
        questions: questions.map(record => {
            const question = normalize(record);
            const additionalAnswers = alternativesByCategory.get(question.category)?.[question.question];
            if (additionalAnswers) question.additionalAnswers = additionalAnswers;
            return question;
        }),
        translationAlternatives: new Map(Object.entries(translations)),
        germanAlternatives: new Map(Object.entries(german))
    };
}
