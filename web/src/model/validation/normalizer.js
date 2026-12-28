/* Answer normalization and matching. */
function normalizeText(text, language) {
    text = text.toLocaleLowerCase(language);
    if (language === "de")
        text = text.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/['’]/g, "");
    else if (language === "tr")
        text = text.replace(/ı/g, "i").replace(/['’]/g, "");
    else if (language === "en")
        text = text.replace(/['’‘ʼ]/g, "");
    return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
// Match complete words, allowing joined and separated spellings.
function containsWholeExpression(text, candidate) {
    const words = text.split(" "), compactCandidate = candidate.replace(/ /g, "");
    if (!compactCandidate)
        return false;
    for (let startIndex = 0; startIndex < words.length; startIndex++) {
        let joinedWords = "";
        for (let endIndex = startIndex; endIndex < words.length && joinedWords.length < compactCandidate.length; endIndex++) {
            joinedWords += words[endIndex];
            if (joinedWords === compactCandidate)
                return true;
        }
    }
    return false;
}
export { normalizeText, containsWholeExpression };
