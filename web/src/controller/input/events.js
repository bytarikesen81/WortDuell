import { activeLanguageMode, isLanguageModeLocked } from '../../localization/language-modes.js';
import { initializeLocalization } from '../../view/ui/initialize-localization.js';
import { reloadVocabulary, isVocabularyAvailable } from '../../model/vocab/vocabulary.js';
import { translate } from '../../localization/translate.js';
import { audioEffects } from "../audio/effects.js";
import { speechRecognition } from "../audio/recognition.js";
import { canSubmitAnswer, session } from "../session/runtime.js";
import { showRecognitionFeedback } from "../../view/ui/screens/game.js";
import { chatController } from "../session/chat-controller.js";
import { getElement, createElement, screenState } from "../../view/ui/renderer.js";
import { joinDialog } from "../../view/ui/components/dialogs.js";
import { voiceChat } from "../audio/voice.js";
import { showNotification } from "../../view/ui/components/notifications.js";
import { renderIconButton } from "../../view/ui/components/buttons.js";
import { copyInvite, updateRoomConfig, openRoom, hostRoom, joinRoom } from "../session/room-controller.js";
import { matchmaking } from "../network/matchmaking.js";
import { renderMatchmakingHeading, openMatchmakingScreen, renderMatchmakingScreen } from "../../view/ui/screens/selection.js";
import { presence } from "../network/presence.js";
import { connection } from "../network/peer.js";
import { goHome, startMatch, restartSoloMatch } from "../game/game-controller.js";
import { renderHomeScreen, renderLaunchPanel } from "../../view/ui/screens/home.js";
import { AVAILABLE_CATEGORY_IDS, isLevelSelection } from "../../model/vocab/categories.js";
import { microphoneTest } from "../audio/microphone.js";
import { handlePostGameAction } from "../session/match-controller.js";
import { deserializeVoicePreferences, serializeVoicePreferences } from '../network/protocol.js';
function bindInputEvents() {
    for (const event of ["pointerdown", "keydown"])
        addEventListener(event, () => audioEffects.resumeContext(), true);
    // Restart stalled recognition after detected speech produces no text; German results normally arrive within one second.
    // Allow more time after repeated empty results because the connection may be slow.
    setInterval(() => {
        const recognizer = speechRecognition.recognizer;
        if (recognizer && recognizer.lastSoundAt && recognizer.continuous && !speechRecognition.testCallback && canSubmitAnswer() && Date.now() - Math.max(recognizer.lastSoundAt, speechRecognition.lastResultAt) > (recognizer.lang !== "de-DE" ? 7000 : recognizer.hasResult || speechRecognition.hasEmptyResult ? 4000 : 2000)) {
            speechRecognition.hasEmptyResult = !recognizer.hasResult;
            speechRecognition.restartSession();
        }
    }, 250);
    speechRecognition.isSupported = speechRecognition.isEnabled = !!speechRecognition.RecognitionConstructor;
    if (!speechRecognition.isSupported)
        speechRecognition.errorMessage = translate('speechUnavailable');
    /* Each player enables spoken pass commands on their own device. */
    // Start with spoken pass disabled; do not restore the previous preference.
    try {
        localStorage.removeItem("wd-pas");
    }
    catch (event) { }
    document.querySelectorAll(".spoken-pass").forEach(code => {
        code.checked = session.allowSpokenPass;
        code.closest("label").hidden = !speechRecognition.isSupported;
        code.onchange = () => {
            session.allowSpokenPass = code.checked;
            document.querySelectorAll(".spoken-pass").forEach(element => element.checked = session.allowSpokenPass);
            if (canSubmitAnswer()) {
                showRecognitionFeedback(speechRecognition.getInputHint(), speechRecognition.isEnabled);
                if (matchMedia("(pointer:fine)").matches && !chatController.isComposing())
                    getElement("answerInput").focus({ preventScroll: true });
            }
        };
    });
    getElement("confirmJoinButton").onclick = () => joinDialog.yes();
    getElement("cancelJoinButton").onclick = () => joinDialog.no();
    try {
        voiceChat.usesExclusiveMicrophone = sessionStorage.getItem("wd-tek") === "1";
    }
    catch (event) { }
    getElement("hearButton").onclick = () => {
        voiceChat.canHearOpponent = !voiceChat.canHearOpponent;
        voiceChat.updateControls();
    };
    getElement("talkButton").onclick = () => {
        voiceChat.shouldTransmitAudio = !voiceChat.shouldTransmitAudio;
        voiceChat.synchronize();
        if (voiceChat.shouldTransmitAudio && voiceChat.shouldReserveMicrophone())
            showNotification(translate('turnMicrophone'));
    };
    renderIconButton("chatButton", "chatPanel", translate('chat'), null, true);
    getElement("chatButton").append(createElement("i"));
    chatController.updateControls();
    getElement("chatButton").onclick = () => getElement("chatPanel").hidden ? chatController.openChat() : chatController.closeChat();
    getElement("chatPreview").onclick = () => chatController.openChat();
    getElement("closeChatButton").onclick = () => {
        chatController.closeChat();
        getElement("chatButton").focus();
    };
    getElement("chatPanel").onkeydown = event => {
        if (event.key === "Escape") {
            chatController.closeChat();
            getElement("chatButton").focus();
        }
    };
    getElement("muteChatButton").onclick = () => {
        chatController.isMuted = !chatController.isMuted;
        chatController.updateControls();
        showNotification(chatController.isMuted ? translate('mutedChat') : translate('unmutedChat'));
    };
    getElement("chatForm").onsubmit = event => {
        event.preventDefault();
        chatController.sendMessage();
    };
    voiceChat.updateControls();
    setInterval(() => {
        if (matchmaking.isSearching) {
            matchmaking.tryMatch();
            if (!getElement("matchmakingScreen").hidden)
                renderMatchmakingHeading();
        }
    }, 1000);
    voiceChat.preferences = { canHearOpponent: true, shouldTransmitAudio: true };
    try {
        const preferences = deserializeVoicePreferences(JSON.parse(localStorage.getItem("wd-ses")));
        if (preferences)
            for (const key of ["canHearOpponent", "shouldTransmitAudio"])
                if (typeof preferences[key] === "boolean")
                    voiceChat.preferences[key] = preferences[key];
    }
    catch (event) { }
    const updatePreferences = [];
    [
        ["hearPreference", "canHearOpponent", "speaker", "mutedSpeaker", 'muteOpponent', 'hearOpponent'],
        ["talkPreference", "shouldTransmitAudio", "microphone", "mutedMicrophone", 'muteSelf', 'unmuteSelf']
    ].forEach(([buttonId, key, enabledIcon, disabledIcon, enabledLabel, disabledLabel]) => {
        const updatePreferenceButton = () => {
            const isEnabled = voiceChat.preferences[key];
            renderIconButton(buttonId, isEnabled ? enabledIcon : disabledIcon, translate(isEnabled ? enabledLabel : disabledLabel), !isEnabled, true);
        };
        getElement(buttonId).onclick = () => {
            voiceChat.preferences[key] = !voiceChat.preferences[key];
            updatePreferenceButton();
            try {
                localStorage.setItem("wd-ses", JSON.stringify(serializeVoicePreferences(voiceChat.preferences)));
            }
            catch (event) { }
        };
        updatePreferences.push(updatePreferenceButton);
    });
    getElement("findOpponentButton").onclick = openMatchmakingScreen;
    getElement("anyOpponentButton").onclick = function fieldsetId() {
        if (!matchmaking.ensureReady(fieldsetId))
            return;
        const waitingPlayer = presence.getWaitingPlayers().sort((firstPlayer, button) => firstPlayer.startedAt - button.startedAt)[0];
        waitingPlayer ? joinDialog.join(waitingPlayer) : matchmaking.start("*", "de");
    };
    document.querySelectorAll("#matchmakingDirections button").forEach(button => button.onclick = () => {
        if (screenState.selectedDirection !== button.dataset.direction)
            screenState.selectedCategories = null;
        screenState.selectedDirection = button.dataset.direction;
        renderMatchmakingScreen();
    });
    getElement("clearMatchmakingCategoriesButton").onclick = () => {
        screenState.selectedCategories = null;
        renderMatchmakingScreen();
    };
    getElement("searchButton").onclick = () => {
        if (matchmaking.isSearching) {
            matchmaking.stop();
            speechRecognition.stop();
            connection.close();
            renderMatchmakingScreen();
            return;
        }
        if (screenState.selectedCategories)
            matchmaking.selectOpponent(screenState.selectedCategories, screenState.selectedDirection);
    };
    addEventListener("pagehide", () => {
        presence.searchCriteria = null;
        presence.publishPresence({ isLeaving: 1 });
        if (connection.peer)
            connection.peer.destroy();
    });
    addEventListener("pageshow", event => { if (event.persisted)
        location.reload(); });

    document.querySelectorAll("#roomDirections button").forEach(button => button.onclick = () => updateRoomConfig({ direction: button.dataset.direction }));
    getElement("durationSelect").onchange = () => updateRoomConfig({ durationSeconds: +getElement("durationSelect").value });
    getElement("requireArticle").onchange = () => updateRoomConfig({ requireArticle: getElement("requireArticle").checked });
    getElement("randomCategoryButton").onclick = () => {
        const categories = AVAILABLE_CATEGORY_IDS.filter(key => key !== session.roomState.gameConfig.category && isLevelSelection(key) === (document.body.dataset.categoryGroup === "levels"));
        updateRoomConfig({ category: categories[Math.random() * categories.length | 0] });
    };
    getElement("clearCategoriesButton").onclick = () => updateRoomConfig({ category: null });
    getElement("startButton").onclick = () => { if (session.roomState.gameConfig.category && session.roomState.playerNames.every(Boolean))
        startMatch(); };
    getElement("localGameButton").onclick = () => {
        getElement("firstPlayerName").value = getElement("firstPlayerName").value || getElement("onlinePlayerName").value;
        getElement("localPlayersDialog").showModal();
    };
    presence.start();
    getElement("cancelLocalPlayersButton").onclick = () => getElement("localPlayersDialog").close();
    getElement("localPlayersForm").onsubmit = event => {
        event.preventDefault();
        getElement("localPlayersDialog").close();
        session.localPlayerIndex = "both";
        openRoom([getElement("firstPlayerName").value.trim() || translate('playerOne'), getElement("secondPlayerName").value.trim() || translate('playerTwo')], "local");
    };
    const requirePlayerName = () => {
        if (!isVocabularyAvailable) return false;
        const nameInput = getElement("onlinePlayerName");
        const nameError = getElement("playerNameError");
        if (nameInput.value.trim()) {
            nameError.hidden = true;
            return true;
        }
        renderLaunchPanel("launchMain", true);
        nameError.hidden = false;
        nameInput.focus();
        return false;
    };
    getElement("onlinePlayerName").oninput = () => {
        if (getElement("onlinePlayerName").value.trim())
            getElement("playerNameError").hidden = true;
    };
    getElement("soloGameButton").onclick = () => {
        if (!requirePlayerName())
            return;
        session.localPlayerIndex = "both";
        openRoom([getElement("onlinePlayerName").value.trim() || translate('you')], "solo");
    };
    getElement("hostButton").onclick = () => hostRoom();
    getElement("duelMenuButton").onclick = () => { if (requirePlayerName()) renderLaunchPanel("launchDuel"); };
    getElement("joinMenuButton").onclick = () => { if (requirePlayerName()) renderLaunchPanel("launchJoin"); };
    getElement("duelBackButton").onclick = () => renderLaunchPanel("launchMain", true);
    getElement("joinBackButton").onclick = () => renderLaunchPanel("launchDuel", true);
    getElement("onlineForm").onsubmit = event => {
        event.preventDefault();
        if (!isVocabularyAvailable || getElement("launchJoin").hidden)
            return;
        const code = getElement("roomCode").value.trim().toLocaleUpperCase("en");
        if (!/^[A-Z]{5}$/.test(code)) {
            getElement("statusMessage").textContent = translate('invalidCode');
            return;
        }
        getElement("statusMessage").textContent = "";
        joinRoom(code);
    };
    getElement("microphoneTestButton").onclick = () => microphoneTest.open();
    getElement("testRecognition").onclick = () => microphoneTest.testRecognition();
    addEventListener("pagehide", () => {
        const dialog = getElement("microphoneDialog");
        if (dialog.open) {
            microphoneTest.close();
            dialog.close();
        }
    });
    getElement("retryRecognition").onclick = () => speechRecognition.retryForQuestion();
    getElement("microphoneDialog").onclose = () => microphoneTest.close();
    getElement("categorySelectionButton").onclick = () => handlePostGameAction("room", 0);
    getElement("quitButton").onclick = getElement("leaveButton").onclick = getElement("logoButton").onclick = () => goHome();
    getElement("restartSoloButton").onclick = restartSoloMatch;
    getElement("rematchButton").onclick = () => handlePostGameAction("rematch", 0);
    getElement("newOpponentButton").onclick = () => {
        connection.close();
        session.gameState = null;
        session.roomState = null;
        screenState.renderedPhase = "";
        screenState.renderedQuestionId = -1;
        openMatchmakingScreen();
        matchmaking.start(matchmaking.category, matchmaking.direction);
    };
    const updateHeroHeight = () => document.body.style.setProperty("--hero-height", document.querySelector(".hero").offsetHeight + document.querySelector("header").offsetHeight + "px");
    new ResizeObserver(updateHeroHeight).observe(document.querySelector(".hero"));
    if (location.protocol === "file:")
        getElement("statusMessage").textContent = translate('localPermission');
    const selector = getElement('languageMode');
    const status = getElement('vocabularyStatus');
    let isLoading = false;
    function updateAvailability() {
        const isBlocked = isLoading || !isVocabularyAvailable;
        status.hidden = !isBlocked;
        status.textContent = isBlocked ? translate(isLoading ? 'vocabularyLoading' : 'vocabularyUnavailable') : '';
        document.querySelectorAll('#launchJoin button[type=submit]').forEach(button => button.disabled = isBlocked);
        for (const id of ['soloGameButton', 'duelMenuButton', 'findOpponentButton', 'hostButton', 'joinMenuButton', 'localGameButton'])
            getElement(id).disabled = isBlocked;
    }
    function refreshHome() {
        selector.setAttribute('aria-checked', String(activeLanguageMode === 'EN-DE'));
        renderHomeScreen();
        renderIconButton("microphoneTestButton", "microphone", translate('testMicrophone'));
        getElement("microphoneTestButton").lastChild.className = "desktop-label";
        updatePreferences.forEach(update => update());
        voiceChat.updateControls();
        chatController.updateControls();
        presence.updateControls();
        updateAvailability();
    }
    selector.onclick = async () => {
        const mode = activeLanguageMode === 'EN-DE' ? 'TR-DE' : 'EN-DE';
        if (isLoading || isLanguageModeLocked || connection.role || connection.channel ||
            matchmaking.isSearching || matchmaking.pendingConnection) {
            return;
        }
        isLoading = selector.disabled = true;
        presence.publishPresence({ isLeaving: 1 });
        speechRecognition.stop();
        initializeLocalization(mode);
        presence.switchLanguage();
        screenState.selectedCategories = null;
        screenState.selectedDirection = 'de';
        screenState.renderedCategory = null;
        getElement('notification').hidden = true;
        getElement('statusMessage').textContent = '';
        getElement('inviteDescription').textContent = translate(invitedRoomCode ? 'invited' : 'introduction');
        if (location.protocol === 'file:') getElement('statusMessage').textContent = translate('localPermission');
        try { localStorage.setItem('wd-language-mode', mode); } catch { }
        const loading = reloadVocabulary();
        refreshHome();
        await loading;
        isLoading = selector.disabled = false;
        refreshHome();
    };
    const invitedRoomCode = new URLSearchParams(location.search).get("oda");
    refreshHome();
    if (invitedRoomCode) {
        renderLaunchPanel("launchJoin");
        getElement("roomCode").value = invitedRoomCode.slice(0, 5).toUpperCase();
        getElement("inviteDescription").textContent = translate('invited');
        getElement("onlineForm").scrollIntoView({ block: "center" });
    }
}
export { bindInputEvents };
