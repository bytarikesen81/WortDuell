import { QUESTION_CATEGORIES, QUESTION_RECORDS, isGap } from "./questions.js";
import { LEVEL_CATEGORIES, VOCABULARY_CATEGORIES, VOCABULARY_RECORDS } from "./vocabulary.js";
// Store multiple categories in canonical CATEGORY_NAMES order, separated by a plus sign.
const splitCategories = categoryKey => categoryKey ? categoryKey.split("+") : [];
const isQuestionSelection = categoryKey => !!categoryKey && splitCategories(categoryKey).every(category => Object.hasOwn(QUESTION_CATEGORIES, category)), isLevelSelection = categoryKey => !!categoryKey && splitCategories(categoryKey).every(category => Object.hasOwn(LEVEL_CATEGORIES, category));
const CATEGORY_NAMES = [...Object.keys(VOCABULARY_CATEGORIES), ...Object.keys(QUESTION_CATEGORIES)];
const getSingleCategoryPool = category => isQuestionSelection(category) ? QUESTION_RECORDS.filter(record => record.category === category) : category === "Genel" ? VOCABULARY_RECORDS.filter(record => isLevelSelection(record.category)) : VOCABULARY_RECORDS.filter(record => record.category === category);
// Ask a shared vocabulary expression only once across a mixed selection.
const getCategoryPool = categoryKey => {
    const categories = splitCategories(categoryKey), seenKeys = new Set();
    return categories.length < 2 ? getSingleCategoryPool(categoryKey) : categories.flatMap(getSingleCategoryPool).filter(record => {
        const category = record.question ? record.category + record.question : record.germanAnswers[0];
        return seenKeys.has(category) ? false : seenKeys.add(category);
    });
};
const getPoolDescription = categoryKey => getCategoryPool(categoryKey).length + (isQuestionSelection(categoryKey) ? " soru" : splitCategories(categoryKey).some(isQuestionSelection) ? " kelime ve soru" : " kelime");
const combineCategories = categories => CATEGORY_NAMES.filter(categoryKey => categories.includes(categoryKey)).join("+");
const isValidCategorySelection = categoryKey => typeof categoryKey === "string" && categoryKey.length > 0 && categoryKey.length < 300 && combineCategories(splitCategories(categoryKey)) === categoryKey && !(splitCategories(categoryKey).includes("Genel") && splitCategories(categoryKey).filter(isLevelSelection).length > 1);
const getCommonCategories = (categories, item) => combineCategories(splitCategories(categories).filter(category => splitCategories(item).includes(category)));
// Toggle a category. The combined level pool cannot be selected with individual levels.
const toggleCategory = (selection, categoryKey) => {
    let categories = splitCategories(selection);
    if (categories.includes(categoryKey))
        categories = categories.filter(category => category !== categoryKey);
    else {
        if (isLevelSelection(categoryKey))
            categories = categories.filter(category => !isLevelSelection(category) || (categoryKey !== "Genel" && category !== "Genel"));
        categories.push(categoryKey);
    }
    return combineCategories(categories) || null;
};
const getCategoryLabel = categoryKey => {
    const categories = splitCategories(categoryKey), label = categories.join(" + ");
    return categories.length < 3 || label.length < 27 ? label : categories[0] + " + " + (categories.length - 1) + " kategori";
};
// German expression shown in answer history and correct-answer feedback.
const getGermanDisplayText = record => !record.question ? record.germanAnswers.join(" / ") : isGap(record.category) ? record.question.replace("___", record.germanAnswers[0]).replace(/^./, candidate => candidate.toLocaleUpperCase("de")) : record.question + (record.category === "Zıt anlam" ? " ↔ " : " = ") + record.germanAnswers.slice(0, 3).join(", ");
export { splitCategories, isQuestionSelection, isLevelSelection, CATEGORY_NAMES, getCategoryPool, getPoolDescription, isValidCategorySelection, getCommonCategories, toggleCategory, getCategoryLabel, getGermanDisplayText };
