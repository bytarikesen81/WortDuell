import { loadVocabulary } from './vocabulary-adapter.js';

const groupCategories = rows => Object.fromEntries(rows.map(record => [record.category, true]));
export let isVocabularyAvailable = false;
export let QUESTION_CATEGORIES;
export let AVAILABLE_CATEGORY_IDS;
let VOCABULARY_RECORDS, questionRecords, TRANSLATION_ALTERNATIVES, GERMAN_ALTERNATIVES;
let LEVEL_CATEGORIES, VOCABULARY_CATEGORIES;

function installVocabulary(data) {
    VOCABULARY_RECORDS = data ? [...data.levels, ...data.topics] : [];
    questionRecords = data?.questions ?? [];
    TRANSLATION_ALTERNATIVES = data?.translationAlternatives ?? new Map();
    GERMAN_ALTERNATIVES = data?.germanAlternatives ?? new Map();
    LEVEL_CATEGORIES = groupCategories(data?.levels ?? []);
    VOCABULARY_CATEGORIES = groupCategories(VOCABULARY_RECORDS);
    QUESTION_CATEGORIES = groupCategories(questionRecords);
    AVAILABLE_CATEGORY_IDS = [...Object.keys(VOCABULARY_CATEGORIES), ...Object.keys(QUESTION_CATEGORIES)];
    isVocabularyAvailable = VOCABULARY_RECORDS.length > 0;
}

export async function reloadVocabulary() {
    installVocabulary(null);
    try {
        installVocabulary(await loadVocabulary());
    } catch {
        // Keep this pair empty when its files are unavailable.
    }
}

await reloadVocabulary();

export { questionRecords, VOCABULARY_RECORDS, TRANSLATION_ALTERNATIVES, GERMAN_ALTERNATIVES, groupCategories, LEVEL_CATEGORIES, VOCABULARY_CATEGORIES };
