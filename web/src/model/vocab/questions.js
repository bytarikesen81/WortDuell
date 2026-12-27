import { questionRecords, questionAlternatives, groupCategories } from "./vocabulary.js";
const QUESTION_RECORDS = questionRecords.map(record => {
    const additionalAnswers = questionAlternatives[record.category]?.[record.question];
    return additionalAnswers ? { ...record, additionalAnswers } : record;
});
const QUESTION_CATEGORIES = groupCategories(QUESTION_RECORDS);
// Categories with gap-fill questions.
const isGap = key => key === "Bağlaçlar" || key === "Verben mit Präposition";
export { QUESTION_RECORDS, QUESTION_CATEGORIES, isGap };
