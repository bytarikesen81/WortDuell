import { createElement } from "../../view/ui/renderer.js";
/* Load online transport libraries. */
// Try a second CDN if the first fails or times out.
const loadExternalScript = async (scriptPath) => {
    for (const cdnBase of ["https://unpkg.com/", "https://cdn.jsdelivr.net/npm/"])
        try {
            return await new Promise((resolve, reject) => {
                const script = createElement("script"), complete = callback => () => {
                    clearTimeout(timeoutId);
                    if (callback === reject)
                        script.remove();
                    callback();
                }, timeoutId = setTimeout(complete(reject), 7000);
                script.src = cdnBase + scriptPath;
                script.onload = complete(resolve);
                script.onerror = complete(reject);
                document.head.append(script);
            });
        }
        catch (event) { }
    throw new Error("External script is unavailable");
};
export { loadExternalScript };
