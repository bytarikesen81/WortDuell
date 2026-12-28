import { translate } from '../../../localization/translate.js';
import { isQuestionSelection, AVAILABLE_CATEGORY_IDS, isLevelSelection, splitCategories } from "../../../model/vocab/categories.js";
import { showScreen, getElement, createElement, screenState } from "../renderer.js";
import { applyCategoryColors, getCategoryDescription, getCategoryLabel, animateDirectionChange } from "../components/cards.js";
import { getSelectionHint } from "./lobby.js";
let matchmaking, presence;
function bindMatchmakingScreen(actions) { ({ matchmaking, presence } = actions); }
const DIRECTION_KEYS = { de: 'fromGerman', tr: 'toGerman', mix: 'mixed' };
const getDirectionLabel = direction => translate(DIRECTION_KEYS[direction]);
const getSelectionDescription = (category, direction) => category === "*" ? translate('anyCategory') : isQuestionSelection(category) ? getCategoryLabel(category) : getCategoryLabel(category) + ", " + getDirectionLabel(direction);
function openMatchmakingScreen() {
    showScreen("matchmakingScreen");
    renderMatchmakingScreen();
}
function renderMatchmakingHeading() {
    getElement("matchmakingTitle").textContent = matchmaking.pendingConnection ? translate('connectingTo', undefined, { name: matchmaking.pendingConnection.name }) : matchmaking.isSearching ? translate('searching') : translate('chooseCompetition');
    getElement("matchmakingDescription").textContent = matchmaking.isSearching ? translate('searchStatus', undefined, {
        category: getSelectionDescription(matchmaking.category, matchmaking.direction),
        seconds: Math.floor((Date.now() - matchmaking.searchStartedAt) / 1000)
    }) : translate('searchInstructions');
}
function renderMatchmakingScreen() {
    renderMatchmakingHeading();
    const groups = new Map();
    for (const opponent of presence.getWaitingPlayers().sort((items, button) => items.type - button.type)) {
        const selectionKey = opponent.category + "|" + opponent.direction;
        groups.set(selectionKey, [...(groups.get(selectionKey) || []), opponent.name]);
    }
    const ownSelectionKey = matchmaking.isSearching ? matchmaking.category + "|" + matchmaking.direction : null;
    if (ownSelectionKey && !groups.has(ownSelectionKey))
        groups.set(ownSelectionKey, []);
    const signature = JSON.stringify([...groups]) + ownSelectionKey;
    if (getElement("waitingPlayers").dataset.signature !== signature) {
        getElement("waitingPlayers").dataset.signature = signature;
        getElement("waitingPlayers").textContent = "";
        for (const [selectionKey, playerNames] of groups) {
            const playerCount = playerNames.length;
            const [category, direction] = selectionKey.split("|"), isOwnSearch = selectionKey === ownSelectionKey, button = applyCategoryColors(createElement("button", null, "card" + (isOwnSearch ? " own-search" : "") + (category === "*" ? " wildcard" : AVAILABLE_CATEGORY_IDS.includes(category) && isLevelSelection(category) ? "" : " topic-card")), category);
            const details = category === "*" ? translate('anyCategory') :
                isQuestionSelection(category) ? getCategoryDescription(category) : getDirectionLabel(direction);
            const name = playerNames[0];
            const waiting = isOwnSearch
                ? (playerCount === 1 ? translate('youAndPlayer', undefined, { name }) :
                    playerCount ? translate('youAndOthers', undefined, { count: playerCount }) : translate('youSearching'))
                : (playerCount === 1 ? translate('playerWaiting', undefined, { name }) :
                    translate('groupWaiting', undefined, { name, count: playerCount - 1 }));
            button.append(createElement("b", category === "*" ? translate('wildcard') : getCategoryLabel(category)),
                createElement("span", details), createElement("small", waiting));
            if (!isOwnSearch)
                button.onclick = () => matchmaking.selectOpponent(category, direction);
            getElement("waitingPlayers").append(button);
        }
        if (!groups.size)
            getElement("waitingPlayers").append(createElement("p", translate('nobodyWaiting')));
    }
    animateDirectionChange(getElement("matchmakingCategories"), screenState.selectedDirection);
    document.querySelectorAll("#matchmakingDirections button").forEach(button => {
        button.setAttribute("aria-pressed", button.dataset.direction === screenState.selectedDirection);
        button.disabled = matchmaking.isSearching;
    });
    document.querySelectorAll("#matchmakingCategories button").forEach(button => {
        button.setAttribute("aria-pressed", splitCategories(screenState.selectedCategories).includes(button.dataset.category));
        button.disabled = matchmaking.isSearching;
    });
    getElement("clearMatchmakingCategoriesButton").hidden = !screenState.selectedCategories || matchmaking.isSearching;
    getElement("anyOpponentButton").disabled = matchmaking.isSearching;
    document.querySelectorAll("#matchmakingScreen .category-tabs button").forEach(button => button.disabled = matchmaking.isSearching);
    getElement("matchmakingSelectionHint").textContent = getSelectionHint(screenState.selectedCategories);
    getElement("searchButton").disabled = !matchmaking.isSearching && !screenState.selectedCategories;
    getElement("searchButton").textContent = matchmaking.isSearching ? translate('cancel') : screenState.selectedCategories ? translate('searchCategory', undefined, { category: getCategoryLabel(screenState.selectedCategories) }) : translate('chooseThenSearch');
}
export { getDirectionLabel, getSelectionDescription, openMatchmakingScreen, renderMatchmakingHeading, renderMatchmakingScreen, bindMatchmakingScreen };
