import { isQuestionSelection, getCategoryLabel, CATEGORY_NAMES, isLevelSelection, splitCategories } from "../../../model/vocab/categories.js";
import { showScreen, getElement, createElement, screenState } from "../renderer.js";
import { applyCategoryColors, CATEGORY_DESCRIPTIONS, animateDirectionChange } from "../components/cards.js";
import { getSelectionHint } from "./lobby.js";
let matchmaking, presence;
function bindMatchmakingScreen(actions) { ({ matchmaking, presence } = actions); }
const DIRECTION_LABELS = { de: "DE → TR", tr: "TR → DE", mix: "Karışık" };
const getSelectionDescription = (category, direction) => category === "*" ? "Fark etmez" : isQuestionSelection(category) ? getCategoryLabel(category) : getCategoryLabel(category) + ", " + DIRECTION_LABELS[direction];
function openMatchmakingScreen() {
    showScreen("matchmakingScreen");
    renderMatchmakingScreen();
}
function renderMatchmakingHeading() {
    getElement("matchmakingTitle").textContent = matchmaking.pendingConnection ? matchmaking.pendingConnection.name + " ile bağlanılıyor" : matchmaking.isSearching ? "Rakip aranıyor" : "Hangi kategoride yarışacaksın?";
    getElement("matchmakingDescription").textContent = matchmaking.isSearching ? `Kategori: ${getSelectionDescription(matchmaking.category, matchmaking.direction)}. ${Math.floor((Date.now() - matchmaking.searchStartedAt) / 1000)} saniyedir bekliyorsun.` : "Bir ya da birden fazla kategori seç, sonra rakip ara. Bekleyen varsa katılmak isteyip istemediğin sorulur.";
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
            const [category, direction] = selectionKey.split("|"), isOwnSearch = selectionKey === ownSelectionKey, button = applyCategoryColors(createElement("button", null, "card" + (isOwnSearch ? " own-search" : "") + (category === "*" ? " wildcard" : CATEGORY_NAMES.includes(category) && isLevelSelection(category) ? "" : " topic-card")), category);
            button.append(createElement("b", category === "*" ? "Alle" : getCategoryLabel(category)), createElement("span", category === "*" ? "Fark etmez" : isQuestionSelection(category) ? CATEGORY_DESCRIPTIONS[category] || "Karışık sorular" : DIRECTION_LABELS[direction]), createElement("small", isOwnSearch ? (playerCount === 1 ? `Sen ve ${playerNames[0]}` : playerCount ? `Sen ve ${playerCount} kişi` : "Sen arıyorsun") : playerCount === 1 ? playerNames[0] + " bekliyor" : `${playerNames[0]} ve ${playerCount - 1} kişi bekliyor`));
            if (!isOwnSearch)
                button.onclick = () => matchmaking.selectOpponent(category, direction);
            getElement("waitingPlayers").append(button);
        }
        if (!groups.size)
            getElement("waitingPlayers").append(createElement("p", "Şu an bekleyen yok. Bir kategori seç, ilk sen bekle; açtığın herkese burada görünür."));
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
    getElement("searchButton").textContent = matchmaking.isSearching ? "Vazgeç" : screenState.selectedCategories ? getCategoryLabel(screenState.selectedCategories) + " ile rakip ara" : "Kategori seç, sonra ara";
}
export { DIRECTION_LABELS, getSelectionDescription, openMatchmakingScreen, renderMatchmakingHeading, renderMatchmakingScreen, bindMatchmakingScreen };
