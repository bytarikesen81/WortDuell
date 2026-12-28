export const CATEGORY = Object.freeze({
    A1: 'A1', A2: 'A2', B1: 'B1', B2: 'B2', C1: 'C1',
    ALL_LEVELS: 'allLevels',
    FOOD: 'food',
    ANIMALS: 'animals',
    LIFE_IN_GERMANY: 'lifeInGermany',
    ENGINEERING: 'engineering',
    TEST_DAF: 'testDaf',
    ANTONYMS: 'antonyms',
    SYNONYMS: 'synonyms',
    CONJUNCTIONS: 'conjunctions',
    PREPOSITIONAL_VERBS: 'prepositionalVerbs'
});

// Published JSON and network values are independent of the UI catalogs.
const LEGACY_KEYS = new Map([
    [CATEGORY.ALL_LEVELS, 'Genel'],
    [CATEGORY.FOOD, 'Yemekler'],
    [CATEGORY.ANIMALS, 'Hayvanlar'],
    [CATEGORY.LIFE_IN_GERMANY, "Almanya'da yaşam"],
    [CATEGORY.ENGINEERING, 'Mühendislik'],
    [CATEGORY.TEST_DAF, 'TestDaF'],
    [CATEGORY.ANTONYMS, 'Zıt anlam'],
    [CATEGORY.SYNONYMS, 'Eş anlam'],
    [CATEGORY.CONJUNCTIONS, 'Bağlaçlar'],
    [CATEGORY.PREPOSITIONAL_VERBS, 'Verben mit Präposition']
]);
const IDS_BY_LEGACY_KEY = new Map(Array.from(LEGACY_KEYS, ([id, key]) => [key, id]));

export function getCategoryId(key) {
    return IDS_BY_LEGACY_KEY.get(key) ?? key;
}

export function convertCategorySelection(selection, shouldSerialize) {
    if (typeof selection !== 'string')
        return selection;
    return selection.split('+').map(key => shouldSerialize ? LEGACY_KEYS.get(key) ?? key : getCategoryId(key)).join('+');
}
