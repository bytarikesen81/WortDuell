import { splitCategories, getPoolDescription, isQuestionSelection, isLevelSelection, getCategoryLabel } from "../../../model/vocab/categories.js";
import { screenState, showScreen, getElement, getPlayerSeats, createElement } from "../renderer.js";
import { setCategoryGroup } from "./home.js";
import { animateDirectionChange, applyCategoryColors, CATEGORY_DESCRIPTIONS } from "../components/cards.js";
let session, copyInvite;
function bindRoomScreen(actions) { ({ session, copyInvite } = actions); }
const getSelectionHint = selection => splitCategories(selection).length > 1 ? splitCategories(selection).length + " kategori karışık, " + getPoolDescription(selection) + ". Çıkarmak için tekrar bas." : "Birden fazla seçebilirsin, sorular karışık gelir.";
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
    getElement("inviteButton").textContent = innerWidth < 861 ? session.roomState.code : session.roomState.code + " Daveti kopyala";
    getElement("inviteButton").setAttribute("aria-label", session.roomState.code + " daveti kopyala");
    getPlayerSeats().forEach((seat, playerIndex) => {
        seat.hidden = playerIndex >= session.roomState.playerNames.length;
        if (seat.hidden)
            return;
        seat.classList.remove("active", "low-time");
        const playerName = session.roomState.playerNames[playerIndex], initial = seat.querySelector(".avatar span");
        initial.textContent = "";
        if (playerName)
            initial.textContent = playerName[0].toLocaleUpperCase("tr");
        else {
            const invite = createElement("div", null, "invite"), inviteButton = createElement("button", "Arkadaşını çağır", "button highlighted");
            inviteButton.onclick = copyInvite;
            invite.append(createElement("b", session.roomState.code), inviteButton);
            initial.append(invite);
        }
        seat.querySelector(".player-details b").textContent = playerName || (session.roomState.departedPlayerName ? session.roomState.departedPlayerName + " ayrıldı" : "Boş yer");
        seat.querySelector(".player-details small").textContent = isSolo ? "" : session.roomState.wins[playerIndex] + " galibiyet";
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
    getElement("roomTitle").textContent = gameConfig.category ? (gameConfig.category === "Genel" || categoryCount > 1 || !isLevelSelection(gameConfig.category) ? getCategoryLabel(gameConfig.category) : gameConfig.category + " " + CATEGORY_DESCRIPTIONS[gameConfig.category]) : "Bir kategori seç";
    const selectionNotice = gameConfig.category && session.roomState.selectedBy && isFull ? `Son seçimi ${session.roomState.selectedBy} yaptı. ` : "";
    getElement("roomDescription").textContent = !isFull ? (session.roomState.departedPlayerName ? session.roomState.departedPlayerName + " odadan ayrıldı. " : "") + "Daveti gönder; arkadaşın gelince başlarsınız." : !gameConfig.category ? (session.roomState.mode === "online" || session.roomState.mode === "random" ? "Kategoriyi ikiniz de seçebilirsiniz." : "Aşağıdan kategoriye bas, sonra başlat.") : isOwner ? selectionNotice + "Hazırsanız başlat." : selectionNotice + `Oyunu ${session.roomState.playerNames[0]} başlatacak.`;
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
