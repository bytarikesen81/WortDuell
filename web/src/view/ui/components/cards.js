import { CATEGORY } from '../../../model/vocab/category-ids.js';
import { translate } from '../../../localization/translate.js';
import { AVAILABLE_CATEGORY_IDS, isLevelSelection, splitCategories, getCategoryPool, isQuestionSelection } from "../../../model/vocab/categories.js";
import { ICONS } from "./buttons.js";
import { createElement } from "../renderer.js";
/* Home-screen category cards. */
const CATEGORY_DESCRIPTIONS = {
    A1: 'beginner',
    A2: 'elementary',
    B1: 'intermediate',
    B2: 'upperIntermediate',
    C1: 'advanced',
    [CATEGORY.ALL_LEVELS]: 'allMixed',
    [CATEGORY.FOOD]: 'foodDescription',
    [CATEGORY.ANIMALS]: 'animalDescription',
    [CATEGORY.LIFE_IN_GERMANY]: 'lifeDescription',
    [CATEGORY.ENGINEERING]: 'engineeringDescription',
    [CATEGORY.TEST_DAF]: 'examDescription',
    [CATEGORY.ANTONYMS]: "groß → klein",
    [CATEGORY.SYNONYMS]: "beginnen → anfangen",
    [CATEGORY.CONJUNCTIONS]: 'fillGaps',
    [CATEGORY.PREPOSITIONAL_VERBS]: "warten auf, denken an"
};

function getCategoryLabel(selection) {
    const labels = splitCategories(selection).map(category =>
        AVAILABLE_CATEGORY_IDS.includes(category) ? translate(category) : category);
    const label = labels.join(' + ');
    return labels.length < 3 || label.length < 27 ? label :
        translate('moreCategories', undefined, { first: labels[0], count: labels.length - 1 });
}

function getCategoryDescription(category) {
    return Object.hasOwn(CATEGORY_DESCRIPTIONS, category) ?
        translate(CATEGORY_DESCRIPTIONS[category]) : translate('mixedQuestions');
}

function getPoolDescription(selection) {
    const count = getCategoryPool(selection).length;
    const key = isQuestionSelection(selection) ? 'questionCount' :
        splitCategories(selection).some(isQuestionSelection) ? 'mixedCount' : 'wordCount';
    return translate(key, undefined, { count });
}
/* Each category defines a background and shadow. Level cards use light text; topic cards use dark text. */
const CATEGORY_COLORS = {
    A1: ["#12803f", "#0a4f27"],
    A2: ["#0b7585", "#064a55"],
    B1: ["#3b48ff", "#1c259f"],
    B2: ["#7a2fd0", "#4c1690"],
    C1: ["#cf3315", "#8f2009"],
    [CATEGORY.ALL_LEVELS]: ["#44354d", "#221a28"],
    [CATEGORY.FOOD]: ["#ff9136", "#b3530c"],
    [CATEGORY.ANIMALS]: ["#a9d83c", "#648519"],
    [CATEGORY.LIFE_IN_GERMANY]: ["#ff7490", "#b2375a"],
    [CATEGORY.ENGINEERING]: ["#b7c5d3", "#6f7f8f"],
    [CATEGORY.TEST_DAF]: ["#fff06a", "#b39a12"],
    [CATEGORY.ANTONYMS]: ["#5fc3ff", "#1f7ab3"],
    [CATEGORY.SYNONYMS]: ["#b79dff", "#6c4ec0"],
    [CATEGORY.CONJUNCTIONS]: ["#4cdab1", "#15866a"],
    [CATEGORY.PREPOSITIONAL_VERBS]: ["#f29bea", "#a5489d"]
};
const createCategoryGradient = categories => "linear-gradient(90deg," + categories.map((category, index) => `${CATEGORY_COLORS[category][0]} ${index * 100 / categories.length}% ${(index + 1) * 100 / categories.length}%`).join(",") + ") 0 100%/100% 9px no-repeat,#44354d";
const PROFICIENCY_LEVELS = ["A1", "A2", "B1", "B2", "C1"];
function applyCategoryColors(card, category) {
    const hasMultipleCategories = splitCategories(category).length > 1, colors = CATEGORY_COLORS[hasMultipleCategories ? CATEGORY.ALL_LEVELS : category], style = card.style;
    if (!colors) {
        for (const property of ["--category-color", "--category-shadow", "--category-text", "--category-background"])
            style.removeProperty(property);
        return card;
    }
    style.setProperty("--category-color", colors[0]);
    style.setProperty("--category-shadow", colors[1]);
    style.setProperty("--category-text", hasMultipleCategories || isLevelSelection(category) ? "#fff" : "var(--ink)");
    if (hasMultipleCategories || category === CATEGORY.ALL_LEVELS)
        style.setProperty("--category-background", createCategoryGradient(splitCategories(category).flatMap(entry => entry === CATEGORY.ALL_LEVELS ? PROFICIENCY_LEVELS : [entry])));
    else
        style.removeProperty("--category-background");
    return card;
}
const CATEGORY_ICONS = {
    [CATEGORY.FOOD]: '<path d="M6 3v6a3 3 0 0 0 6 0V3M9 3v18M18 21V3c-2.500 1.500-3.500 5-3.500 10H18"/>',
    [CATEGORY.ANIMALS]: '<circle cx="5.500" cy="11" r="1.700"/><circle cx="9.500" cy="6" r="1.700"/><circle cx="14.500" cy="6" r="1.700"/><circle cx="18.500" cy="11" r="1.700"/><path d="M12 11.500c-3 0-5.500 3-5.500 5.500 0 3 3.500 2.500 5.500 2.500s5.500.500 5.500-2.500c0-2.500-2.500-5.500-5.500-5.500z"/>',
    [CATEGORY.LIFE_IN_GERMANY]: '<path d="M3.500 11.500L12 4l8.500 7.500M6 10v10h12V10M10 20v-5.500h4V20"/>',
    [CATEGORY.ENGINEERING]: '<circle cx="12" cy="12" r="6.500"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3.500M12 18.500V22M2 12h3.500M18.500 12H22M5 5l2.400 2.400M16.600 16.600L19 19M5 19l2.400-2.400M16.600 7.400L19 5"/>',
    [CATEGORY.TEST_DAF]: '<path d="M12 4L2 9l10 5 10-5zM6 11.500V16c3 2.700 9 2.700 12 0v-4.500M22 9v6"/>',
    [CATEGORY.ANTONYMS]: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
    [CATEGORY.SYNONYMS]: '<path d="M5 9h14M5 15h14"/>',
    [CATEGORY.CONJUNCTIONS]: '<path d="M10 7H7.500a5 5 0 0 0 0 10H10M14 7h2.500a5 5 0 0 1 0 10H14M8.500 12h7"/>',
    [CATEGORY.PREPOSITIONAL_VERBS]: '<path d="M12 5v14M5 12h14"/>',
    [CATEGORY.ALL_LEVELS]: ICONS.shuffle
};
const createDirectionIndicator = () => {
    const indicator = createElement("em", null, "direction-indicator");
    indicator.setAttribute("aria-hidden", "true");
    indicator.append(createElement("i", null, "german-flag"), createElement("u"), createElement("i", null, "turkish-flag"));
    return indicator;
};
// Animate direction changes, including changes made by the opponent.
function animateDirectionChange(container, direction, skipAnimation) {
    const previousDirection = container.dataset.direction;
    if (previousDirection === direction)
        return;
    container.dataset.direction = direction;
    if (!previousDirection || skipAnimation || matchMedia("(prefers-reduced-motion:reduce)").matches)
        return;
    if (container.id === "categoryPreview") {
        container.firstElementChild.animate([{ transform: "rotateX(30deg) rotateZ(3deg) rotateY(-100deg)" }, { transform: "rotateX(30deg) rotateZ(3deg)" }], { duration: 480, easing: "cubic-bezier(.2,1.5,.4,1)" });
        return;
    }
    [...container.children].filter(card => card.offsetParent && card.querySelector(".direction-indicator")).forEach((card, index) => card.animate([{ transform: "perspective(600px) rotateY(-95deg)" }, { transform: "perspective(600px) rotateY(0deg)" }], { duration: 420, delay: index * 50, easing: "cubic-bezier(.2,1.5,.4,1)", fill: "backwards" }));
}
// Build a category card with a label, description, count, and corner symbol.
function createCategoryCard(category, className) {
    const card = applyCategoryColors(createElement("button", null, "card " + className + (isLevelSelection(category) ? "" : " topic-card")), category), symbol = createElement("span", null, "category-symbol");
    symbol.setAttribute("aria-hidden", "true");
    if (CATEGORY_ICONS[category])
        symbol.innerHTML = '<svg viewBox="0 0 24 24">' + CATEGORY_ICONS[category] + "</svg>";
    else {
        const levelIndex = ["A1", "A2", "B1", "B2", "C1"].indexOf(category);
        for (let index = 0; index < 5; index++) {
            const levelBar = createElement("i", null, index <= levelIndex ? "filled-level" : "");
            levelBar.style.height = 8 + index * 4 + "px";
            symbol.append(levelBar);
        }
    }
    card.append(createElement("b", getCategoryLabel(category)), createElement("span", getCategoryDescription(category)), createElement("small", getPoolDescription(category)), symbol);
    return card;
}
export { getCategoryLabel, getCategoryDescription, getPoolDescription, applyCategoryColors, createDirectionIndicator, animateDirectionChange, createCategoryCard };
