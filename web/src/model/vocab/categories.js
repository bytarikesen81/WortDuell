import { CATEGORY, convertCategorySelection } from './category-ids.js';
import { QUESTION_CATEGORIES, QUESTION_RECORDS, isGap } from "./questions.js";
import { LEVEL_CATEGORIES, AVAILABLE_CATEGORY_IDS, VOCABULARY_RECORDS } from "./vocabulary.js";
// Store multiple categories in canonical AVAILABLE_CATEGORY_IDS order, separated by a plus sign.
const splitCategories = categoryKey => categoryKey ? categoryKey.split("+") : [];
const isQuestionSelection = categoryKey => !!categoryKey && splitCategories(categoryKey).every(category => Object.hasOwn(QUESTION_CATEGORIES, category)), isLevelSelection = categoryKey => !!categoryKey && splitCategories(categoryKey).every(category => Object.hasOwn(LEVEL_CATEGORIES, category));
const getSingleCategoryPool = category => isQuestionSelection(category) ? QUESTION_RECORDS.filter(record => record.category === category) : category === CATEGORY.ALL_LEVELS ? VOCABULARY_RECORDS.filter(record => isLevelSelection(record.category)) : VOCABULARY_RECORDS.filter(record => record.category === category);
// Ask a shared vocabulary expression only once across a mixed selection.
const getCategoryPool = categoryKey => {
    // Existing pool callers may still supply a selection from the original JSON.
    const categories = splitCategories(convertCategorySelection(categoryKey, false)), seenKeys = new Set();
    return categories.length < 2 ? getSingleCategoryPool(categories[0]) : categories.flatMap(getSingleCategoryPool).filter(record => {
        const category = record.question ? record.category + record.question : record.germanAnswers[0];
        return seenKeys.has(category) ? false : seenKeys.add(category);
    });
};
const combineCategories = categories => AVAILABLE_CATEGORY_IDS.filter(categoryKey => categories.includes(categoryKey)).join("+");
const isValidCategorySelection = categoryKey => typeof categoryKey === "string" && categoryKey.length > 0 && categoryKey.length < 300 && combineCategories(splitCategories(categoryKey)) === categoryKey && !(splitCategories(categoryKey).includes(CATEGORY.ALL_LEVELS) && splitCategories(categoryKey).filter(isLevelSelection).length > 1);
const getCommonCategories = (categories, item) => combineCategories(splitCategories(categories).filter(category => splitCategories(item).includes(category)));
// Toggle a category. The combined level pool cannot be selected with individual levels.
const toggleCategory = (selection, categoryKey) => {
    let categories = splitCategories(selection);
    if (categories.includes(categoryKey))
        categories = categories.filter(category => category !== categoryKey);
    else {
        if (isLevelSelection(categoryKey))
            categories = categories.filter(category => !isLevelSelection(category) || (categoryKey !== CATEGORY.ALL_LEVELS && category !== CATEGORY.ALL_LEVELS));
        categories.push(categoryKey);
    }
    return combineCategories(categories) || null;
};
// German expression shown in answer history and correct-answer feedback.
const getGermanDisplayText = record => !record.question ? record.germanAnswers.join(" / ") : isGap(record.category) ? record.question.replace("___", record.germanAnswers[0]).replace(/^./, candidate => candidate.toLocaleUpperCase("de")) : record.question + (record.category === CATEGORY.ANTONYMS ? " ↔ " : " = ") + record.germanAnswers.slice(0, 3).join(", ");
export { splitCategories, isQuestionSelection, isLevelSelection, AVAILABLE_CATEGORY_IDS, AVAILABLE_CATEGORY_IDS as CATEGORY_NAMES, getCategoryPool, isValidCategorySelection, getCommonCategories, toggleCategory, getGermanDisplayText };
