import { getAnswerLanguage, getTranslationLanguage } from "../../localization/language-modes.js";
import { VOCABULARY_RECORDS, TRANSLATION_ALTERNATIVES, GERMAN_ALTERNATIVES } from "../vocab/vocabulary.js";
import { normalizeText, containsWholeExpression } from "./normalizer.js";
import { QUESTION_RECORDS, isGap } from "../vocab/questions.js";
import { isPhoneticallySimilar, correctRecognitionResult } from "./phonetics.js";
function getAcceptedAnswers(record, direction, requireArticle) {
    const language = getAnswerLanguage(direction);
    if (language !== "de") {
        const translations = VOCABULARY_RECORDS
            .filter(entry => entry.germanAnswers.some(answer => record.germanAnswers.includes(answer)))
            .flatMap(entry => entry.translationAnswers);
        const alternatives = record.germanAnswers.flatMap(answer => TRANSLATION_ALTERNATIVES.get(answer) || []);
        return [...new Set([...translations, ...alternatives])].map(answer => normalizeText(answer, language));
    }
    const acceptedAnswers = new Set();
    for (const entry of [...VOCABULARY_RECORDS, { translationAnswers: record.translationAnswers, germanAnswers: GERMAN_ALTERNATIVES.get(record.translationAnswers[0]) || [] }])
        if (entry.translationAnswers.includes(record.translationAnswers[0]))
            for (const germanAnswer of entry.germanAnswers) {
                acceptedAnswers.add(normalizeText(germanAnswer, "de"));
                const bare = germanAnswer.replace(/^(der|die|das|sich) /, "");
                if (bare !== germanAnswer && (!requireArticle || germanAnswer.startsWith("sich ")))
                    acceptedAnswers.add(normalizeText(bare, "de"));
            }
    return [...acceptedAnswers];
}
// Reject enumeration of conjunctions when two distinct incorrect conjunctions immediately precede the answer.
// Earlier speech does not matter; repeating the correct answer remains sufficient.
function validateQuestionAnswer(text, record, isSpeechInput) {
    const words = normalizeText(text, "de").split(" "), acceptedAnswers = [...record.germanAnswers, ...record.additionalAnswers || []].flatMap(germanAnswer => [germanAnswer, germanAnswer.replace(/^(der|die|das|sich) /, "")]).map(germanAnswer => normalizeText(germanAnswer, "de"));
    if (!isGap(record.category))
        return acceptedAnswers.some(candidate => containsWholeExpression(words.join(" "), candidate)) || (!!isSpeechInput && isPhoneticallySimilar(words.join(" "), acceptedAnswers, "de"));
    for (const entry of normalizeText(record.question, "de").split(" ")) {
        const startIndex = words.indexOf(entry);
        if (startIndex >= 0)
            words.splice(startIndex, 1);
    }
    const categoryAnswers = new Set(QUESTION_RECORDS.filter(entry => entry.category === record.category)
        .flatMap(entry => entry.germanAnswers.map(answer => normalizeText(answer, "de"))));
    return acceptedAnswers.some(candidate => {
        const correctedWords = isSpeechInput ? correctRecognitionResult(words, candidate, acceptedAnswers, categoryAnswers) : words;
        for (let startIndex = 0; startIndex < correctedWords.length; startIndex++) {
            let joinedWords = "", endIndex = startIndex;
            while (endIndex < correctedWords.length && joinedWords.length < candidate.length)
                joinedWords += correctedWords[endIndex++];
            if (joinedWords === candidate && new Set(correctedWords.slice(0, startIndex).filter(entry => categoryAnswers.has(entry)).slice(-2).filter(entry => !candidate.includes(entry))).size < 2)
                return true;
        }
        return false;
    });
}
const validateAnswer = (text, record, direction, requireArticle, isSpeechInput) => {
    if (record.question)
        return validateQuestionAnswer(text, record, isSpeechInput);
    const language = getAnswerLanguage(direction), words = normalizeText(text, language), acceptedAnswers = getAcceptedAnswers(record, direction, requireArticle);
    return acceptedAnswers.some(candidate => containsWholeExpression(words, candidate)) || (!!isSpeechInput && isPhoneticallySimilar(words, acceptedAnswers, language));
};
// Inspect the final words for pass commands, including the existing German recognition variants.
const endsWithPassCommand = words => /(^| )(pas|pass|passe|passt|weiter)( (gec|gech|getsch|get))?$/.test(normalizeText(words.replace(/ß/g, "ss"), "tr"));
// Accept repeated pass variants while rejecting these tokens in isolation.
const REPEATED_PASS_TOKENS = new Set("pas pass passt pasif bas bass spaß was".split(" "));
const isRepeatedPassCommand = words => {
    const endIndex = words.toLocaleLowerCase("tr").replace(/[.,!?…]/g, "").trim().split(/\s+/);
    return endIndex.length > 1 && endIndex.every(entry => REPEATED_PASS_TOKENS.has(entry));
};
// Use the primary recognition alternative; consider other alternatives only for two-word pass commands.
function isPassCommand(answerTexts, language = getTranslationLanguage()) {
    const primary = answerTexts[0] || "";
    if (language === "en")
        return /(^| )(pass|skip|next)$/.test(normalizeText(primary, language));
    if (language === "de" && getTranslationLanguage() !== "tr")
        return /(^| )(weiter|pass|passt|passe|ueberspringen)$/.test(normalizeText(primary, language));
    // The original Turkish command set also applies during German turns in TR-DE.
    return endsWithPassCommand(primary) || answerTexts.slice(0, 3).some(words =>
        isRepeatedPassCommand(words) || (/\s(ge|get)\S*$/i.test(words) && endsWithPassCommand(words)));
}
export { getAcceptedAnswers, validateAnswer, isPassCommand };
