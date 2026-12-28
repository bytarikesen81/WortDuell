import { getTranslationLanguage } from '../../../localization/language-modes.js';
import { CATEGORY } from '../../../model/vocab/category-ids.js';
import { translate } from '../../../localization/translate.js';
import { splitCategories, isQuestionSelection, isLevelSelection } from "../../../model/vocab/categories.js";
import { screenState, showScreen, getElement, getPlayerSeats, createElement } from "../renderer.js";
import { setCategoryGroup } from "./home.js";
import { animateDirectionChange, applyCategoryColors, getCategoryDescription, getCategoryLabel, getPoolDescription } from "../components/cards.js";
let session, copyInvite;
function bindRoomScreen(actions) { ({ session, copyInvite } = actions); }
function getSelectionHint(selection) {
    const count = splitCategories(selection).length;
    return count > 1 ? translate('mixedHint', undefined, { count, pool: getPoolDescription(selection) }) : translate('selectionHint');
}
function renderRoomScreen() {
    const gameConfig = session.roomState.gameConfig, isOwner = session.localPlayerIndex !== 1, isFull = session.roomState.playerNames.every(Boolean), isSolo = session.roomState.playerNames.length < 2, isQuestionMode = !!gameConfig.category && isQuestionSelection(gameConfig.category);
    if (gameConfig.category !== screenState.renderedCategory) {
        screenState.renderedCategory = gameConfig.category;
        const isLevelGroup = document.body.dataset.categoryGroup === "levels";
        if (gameConfig.category && !splitCategories(gameConfig.category).some(category => isLevelSelection(category) === isLevelGroup))
            setCategoryGroup(isLevelGroup ? "k" : "s");
    }
    showScreen("gameScreen", "room");
    getElement("gameScreen").className = "game-layout room-setup" + (isSolo ? " solo" : "");
    getPlayerSeats().forEach((seat, playerIndex) => {
        seat.hidden = playerIndex >= session.roomState.playerNames.length;
        if (seat.hidden)
            return;
        seat.classList.remove("active", "low-time");
        const playerName = session.roomState.playerNames[playerIndex], initial = seat.querySelector(".avatar span");
        initial.textContent = "";
        if (playerName)
            initial.textContent = playerName[0].toLocaleUpperCase(getTranslationLanguage());
        else {
            const invite = createElement("div", null, "invite"), inviteButton = createElement("button", translate('inviteFriend'), "button highlighted");
            inviteButton.onclick = copyInvite;
            invite.append(createElement("b", session.roomState.code), inviteButton);
            initial.append(invite);
        }
        seat.querySelector(".player-details b").textContent = playerName || (session.roomState.departedPlayerName ? translate('left', undefined, { name: session.roomState.departedPlayerName }) : translate('emptySeat'));
        seat.querySelector(".player-details small").textContent = isSolo ? "" : translate('wins', undefined, { count: session.roomState.wins[playerIndex] });
    });
    document.querySelectorAll("#roomDirections button").forEach(inviteButton => { inviteButton.setAttribute("aria-pressed", inviteButton.dataset.direction === gameConfig.direction); });
    document.querySelectorAll("#roomCategories button").forEach(inviteButton => { inviteButton.setAttribute("aria-pressed", splitCategories(gameConfig.category).includes(inviteButton.dataset.category)); });
    const categoryCount = splitCategories(gameConfig.category).length;
    getElement("roomSelectionHint").textContent = getSelectionHint(gameConfig.category);
    animateDirectionChange(getElement("roomCategories"), gameConfig.direction);
    const preview = getElement("categoryPreview");
    applyCategoryColors(preview, gameConfig.category);
    preview.querySelector(".direction-indicator").hidden = isQuestionMode || !gameConfig.category;
    if (gameConfig.category)
        animateDirectionChange(preview, isQuestionMode ? "tr" : gameConfig.direction, isQuestionMode);
    else
        delete preview.dataset.direction;
    preview.querySelector("span").textContent = getCategoryLabel(gameConfig.category);
    preview.classList.toggle("topic-card", categoryCount > 1 || (!!gameConfig.category && !isLevelSelection(gameConfig.category)));
    getElement("roomTitle").textContent = gameConfig.category ? (gameConfig.category === CATEGORY.ALL_LEVELS || categoryCount > 1 || !isLevelSelection(gameConfig.category) ? getCategoryLabel(gameConfig.category) : gameConfig.category + " " + getCategoryDescription(gameConfig.category)) : translate('chooseCategory');
    const selectionNotice = gameConfig.category && session.roomState.selectedBy && isFull ? translate('selectedBy', undefined, { name: session.roomState.selectedBy }) : "";
    getElement("roomDescription").textContent = !isFull ? (session.roomState.departedPlayerName ? translate('leftRoom', undefined, { name: session.roomState.departedPlayerName }) : "") + translate('sendInvite') : !gameConfig.category ? (session.roomState.mode === "online" || session.roomState.mode === "random" ? translate('bothChoose') : translate('chooseAndStart')) : isOwner ? selectionNotice + translate('startWhenReady') : selectionNotice + translate('hostStarts', undefined, { name: session.roomState.playerNames[0] });
    getElement("durationSelect").value = gameConfig.durationSeconds;
    getElement("requireArticle").checked = gameConfig.requireArticle;
    getElement("articleRequirementOption").hidden = isQuestionMode || gameConfig.direction === "de";
    getElement("roomDirections").hidden = isQuestionMode;
    getElement("clearCategoriesButton").hidden = !gameConfig.category;
    getElement("startButton").hidden = !isOwner;
    getElement("startButton").disabled = !gameConfig.category || !isFull;
}
function lobby(title, code, description) {
    showScreen("connectionScreen");
    getElement("connectionTitle").textContent = title;
    getElement("connectionCode").textContent = code;
    getElement("connectionDescription").textContent = description;
}
export { getSelectionHint, renderRoomScreen, lobby, bindRoomScreen };
