import { createElement, getElement, screenState } from "../renderer.js";
import { CATEGORY_NAMES, isLevelSelection, isQuestionSelection, toggleCategory, getPoolDescription } from "../../../model/vocab/categories.js";
import { createCategoryCard, createDirectionIndicator, applyCategoryColors, TOPIC_CATEGORIES } from "../components/cards.js";
import { renderMatchmakingScreen, DIRECTION_LABELS } from "./selection.js";
let updateRoomConfig, session, hostRoom;
function bindHomeScreen(actions) { ({ updateRoomConfig, session, hostRoom } = actions); }
// Share level/topic tabs between home, room, and matchmaking screens.
function setCategoryGroup(group) {
    document.body.dataset.categoryGroup = group;
    document.querySelectorAll(".category-tabs button").forEach(button => button.setAttribute("aria-pressed", button.dataset.categoryGroup === group));
}
function renderHomeScreen() {
    document.querySelectorAll(".category-tabs").forEach(container => [["levels", "Seviyeler"], ["topics", "Konular"]].forEach(([group, label]) => {
        const button = createElement("button");
        button.type = "button";
        button.dataset.categoryGroup = group;
        button.append(createElement("b", label));
        button.onclick = () => setCategoryGroup(group);
        container.append(button);
    }));
    setCategoryGroup("levels");
    for (const category of CATEGORY_NAMES) {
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
    CATEGORY_NAMES.filter(isLevelSelection).flatMap(category => [[category, "de"], [category, "tr"]]).forEach(([category, direction], index) => {
        const button = applyCategoryColors(createElement("button", null, "tile level-category"), category);
        button.type = "button";
        button.style.setProperty("--animation-index", index);
        button.dataset.direction = direction;
        button.setAttribute("aria-label", category + ", " + DIRECTION_LABELS[direction]);
        button.append(createElement("b", category), createDirectionIndicator());
        getElement("categoryBoard").append(button);
    });
    [...TOPIC_CATEGORIES, null].forEach((category, index) => {
        const button = applyCategoryColors(createElement("button", null, "tile topic-category topic-card" + (category ? "" : " wildcard")), category);
        button.type = "button";
        button.style.setProperty("--animation-index", index);
        button.append(createElement("b", category || "Rastgele"), createElement("small", category ? getPoolDescription(category) : "Bana sen seç"));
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
