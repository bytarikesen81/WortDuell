import { translate } from '../../../localization/translate.js';
import { createElement, getElement, screenState } from "../renderer.js";
import { AVAILABLE_CATEGORY_IDS, isLevelSelection, isQuestionSelection, toggleCategory } from "../../../model/vocab/categories.js";
import { createCategoryCard, createDirectionIndicator, applyCategoryColors, getPoolDescription, getCategoryLabel } from "../components/cards.js";
import { renderMatchmakingScreen, getDirectionLabel } from "./selection.js";
let updateRoomConfig, session, hostRoom;
function bindHomeScreen(actions) { ({ updateRoomConfig, session, hostRoom } = actions); }
// Share level/topic tabs between home, room, and matchmaking screens.
function setCategoryGroup(group) {
    document.body.dataset.categoryGroup = group;
    document.querySelectorAll(".category-tabs button").forEach(button => button.setAttribute("aria-pressed", button.dataset.categoryGroup === group));
}
function renderHomeScreen() {
    for (const id of ['roomCategories', 'matchmakingCategories', 'categoryBoard'])
        getElement(id).replaceChildren();
    document.querySelectorAll('.category-tabs').forEach(container => container.replaceChildren());
    document.querySelectorAll(".category-tabs").forEach(container => [["levels", translate('levels')], ["topics", translate('topics')]].forEach(([group, label]) => {
        const button = createElement("button");
        button.type = "button";
        button.dataset.categoryGroup = group;
        button.append(createElement("b", label));
        button.onclick = () => setCategoryGroup(group);
        container.append(button);
    }));
    setCategoryGroup("levels");
    for (const category of AVAILABLE_CATEGORY_IDS) {
        const button = createCategoryCard(category, isLevelSelection(category) ? "level-category" : "topic-category");
        button.dataset.category = category;
        if (!isQuestionSelection(category))
            button.prepend(createDirectionIndicator());
        button.onclick = () => updateRoomConfig({ toggleCategory: category });
        getElement("roomCategories").append(button);
        const card = button.cloneNode(true);
        card.onclick = () => {
            screenState.selectedCategories = toggleCategory(screenState.selectedCategories, category);
            renderMatchmakingScreen();
        };
        getElement("matchmakingCategories").append(card);
    }
    AVAILABLE_CATEGORY_IDS.filter(isLevelSelection).flatMap(category => [[category, "de"], [category, "tr"]]).forEach(([category, direction], index) => {
        const button = applyCategoryColors(createElement("button", null, "tile level-category"), category);
        button.type = "button";
        button.style.setProperty("--animation-index", index);
        button.dataset.direction = direction;
        button.setAttribute("aria-label", getCategoryLabel(category) + ", " + getDirectionLabel(direction));
        button.append(createElement("b", getCategoryLabel(category)), createDirectionIndicator());
        getElement("categoryBoard").append(button);
    });
    if (!AVAILABLE_CATEGORY_IDS.length) return;
    [...AVAILABLE_CATEGORY_IDS.filter(category => !isLevelSelection(category)), null].forEach((category, index) => {
        const button = applyCategoryColors(createElement("button", null, "tile topic-category topic-card" + (category ? "" : " wildcard")), category);
        button.type = "button";
        button.style.setProperty("--animation-index", index);
        button.append(createElement("b", getCategoryLabel(category) || translate('random')), createElement("small", category ? getPoolDescription(category) : translate('chooseForMe')));
        getElement("categoryBoard").append(button);
    });
}
function renderLaunchPanel(panelId, isBack = false) {
    getElement("playerNameField").hidden = panelId !== "launchMain";
    for (const id of ["launchMain", "launchDuel", "launchJoin"]) {
        const panel = getElement(id);
        panel.hidden = id !== panelId;
        panel.classList.toggle("backward", isBack);
    }
    getElement("statusMessage").textContent = "";
    getElement(panelId).querySelector("input, button").focus();
}
export { setCategoryGroup, renderHomeScreen, bindHomeScreen, renderLaunchPanel };
