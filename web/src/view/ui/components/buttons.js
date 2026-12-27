import { getElement, createElement } from "../renderer.js";
const ICONS = {
    speaker: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
    mutedSpeaker: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>',
    microphone: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    mutedMicrophone: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M4 3l16 18"/>',
    chat: '<path d="M4 4.500h16v12H11.500L7 20.500v-4H4z"/><path d="M8 8.800h8M8 12.200h5"/>',
    shuffle: '<path d="M3 7h3c5 0 7 10 12 10h3M3 17h3c2 0 3.400-1.600 4.600-3.600M13.500 9.700C14.700 8.100 16 7 18 7h3M18.500 4.500L21 7l-2.500 2.500M18.500 14.500L21 17l-2.500 2.500"/>',
    players: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500a6 6 0 0 1 3.500 5.500"/>'
};
const getIconMarkup = iconName => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[iconName] + '</svg>';
function renderIconButton(elementId, icon, label, pressed, isCompact) {
    const button = getElement(elementId);
    button.innerHTML = getIconMarkup(icon);
    button.append(createElement("span", label, isCompact ? "wide" : ""));
    button.setAttribute("aria-label", label);
    button.title = label;
    if (pressed != null)
        button.setAttribute("aria-pressed", pressed);
}
export { ICONS, getIconMarkup, renderIconButton };
