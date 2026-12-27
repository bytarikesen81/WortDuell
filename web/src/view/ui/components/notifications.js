import { getElement } from "../renderer.js";
let notificationTimerId = 0;
function showNotification(message) {
    getElement("notification").textContent = message;
    getElement("notification").hidden = false;
    clearTimeout(notificationTimerId);
    notificationTimerId = setTimeout(() => getElement("notification").hidden = true, 5000);
}
export { showNotification };
