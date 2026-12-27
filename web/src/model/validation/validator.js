import { VOCABULARY_RECORDS, TURKISH_ALTERNATIVES, GERMAN_ALTERNATIVES } from "../vocab/vocabulary.js";
import { normalizeText, containsWholeExpression } from "./normalizer.js";
import { QUESTION_RECORDS, isGap } from "../vocab/questions.js";
import { isPhoneticallySimilar, correctRecognitionResult } from "./phonetics.js";
function getAcceptedAnswers(record, direction, requireArticle) {
    if (direction === "de") { // Turkish answers include every translation of the same German expression.
        return [...new Set(VOCABULARY_RECORDS.filter(entry => entry.germanAnswers.some(germanAnswer => record.germanAnswers.includes(germanAnswer))).flatMap(entry => entry.turkishAnswers).concat(record.germanAnswers.flatMap(germanAnswer => TURKISH_ALTERNATIVES.get(germanAnswer) || [])))].map(correctedWords => normalizeText(correctedWords, "tr"));
    }
    const acceptedAnswers = new Set(); // German answers include every expression sharing the primary Turkish meaning.
    for (const entry of [...VOCABULARY_RECORDS, { turkishAnswers: record.turkishAnswers, germanAnswers: GERMAN_ALTERNATIVES.get(record.turkishAnswers[0]) || [] }])
        if (entry.turkishAnswers.includes(record.turkishAnswers[0]))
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
const GAP_ANSWERS = {};
for (const record of QUESTION_RECORDS)
    if (isGap(record.category))
        for (const germanAnswer of record.germanAnswers)
            (GAP_ANSWERS[record.category] = GAP_ANSWERS[record.category] || new Set()).add(normalizeText(germanAnswer, "de"));
function validateQuestionAnswer(text, record, isSpeechInput) {
    const words = normalizeText(text, "de").split(" "), acceptedAnswers = [...record.germanAnswers, ...record.additionalAnswers || []].flatMap(germanAnswer => [germanAnswer, germanAnswer.replace(/^(der|die|das|sich) /, "")]).map(germanAnswer => normalizeText(germanAnswer, "de"));
    if (!isGap(record.category))
        return acceptedAnswers.some(candidate => containsWholeExpression(words.join(" "), candidate)) || (!!isSpeechInput && isPhoneticallySimilar(words.join(" "), acceptedAnswers, "de"));
    for (const entry of normalizeText(record.question, "de").split(" ")) {
        const startIndex = words.indexOf(entry);
        if (startIndex >= 0)
            words.splice(startIndex, 1);
    }
    const categoryAnswers = GAP_ANSWERS[record.category];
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
    const language = direction === "de" ? "tr" : "de", words = normalizeText(text, language), acceptedAnswers = getAcceptedAnswers(record, direction, requireArticle);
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
const isPassCommand = language => endsWithPassCommand(language[0] || "") || language.slice(0, 3).some(words => isRepeatedPassCommand(words) || (/\s(ge|get)\S*$/i.test(words) && endsWithPassCommand(words)));
export { getAcceptedAnswers, validateAnswer, isPassCommand };
