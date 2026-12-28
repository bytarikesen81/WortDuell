import { questionRecords as QUESTION_RECORDS, QUESTION_CATEGORIES } from "./vocabulary.js";
import { CATEGORY } from "./category-ids.js";
// Categories with gap-fill questions.
const isGap = key => key === CATEGORY.CONJUNCTIONS || key === CATEGORY.PREPOSITIONAL_VERBS;
export { QUESTION_RECORDS, QUESTION_CATEGORIES, isGap };
