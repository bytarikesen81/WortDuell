import { VOCABULARY_RECORDS, TRANSLATION_ALTERNATIVES, GERMAN_ALTERNATIVES } from "../vocab/vocabulary.js";
import { QUESTION_RECORDS } from "../vocab/questions.js";
import { normalizeText } from "./normalizer.js";
// Alternative recognition results for short conjunctions; never apply these to typed answers.
const RECOGNITION_VARIANTS = {
    als: "aus also alls alles alts alt hals alz elz",
    dass: "das",
    denn: "den dan dann dahn dem denen",
    wenn: "wen wem van wan wann wahn",
    wann: "wenn wen wem van wan wahn",
    weil: "weill weyl while weile weiss",
    ob: "op opp opa ab hopp",
    da: "dar daa ta",
    seit: "seid zeit",
    seitdem: "seidem",
    statt: "stadt",
    anstatt: "anstadt",
    bis: "biss bist",
    wie: "vie wi die sie nie",
    wo: "woh vo",
    je: "jeh ye yeah jedes",
    um: "uhm hum",
    ehe: "eher ehre",
    oder: "order ode",
    doch: "dog dock",
    noch: "nach nog",
    zwar: "war swar",
    sonst: "sons sunst",
    und: "unt hund",
    damit: "dammit",
    ohne: "one",
    dann: "dan den denn dahn dem denen",
    sobald: "bald",
    falls: "fals fall",
    umso: "umsonst",
    desto: "testo",
    auf: "auch hauf aufs",
    an: "ann ahn am",
    in: "ihn inn im",
    fuer: "vier fur fuehr",
    ueber: "uber",
    von: "vonn vom fon",
    mit: "mitt",
    vor: "for fohr",
    nach: "nah noch",
    zu: "zuh zum zur",
    aus: "haus",
    bei: "beim bye",
    gegen: "gegend"
};
for (const stem in RECOGNITION_VARIANTS)
    RECOGNITION_VARIANTS[stem] = new Set(RECOGNITION_VARIANTS[stem].split(" "));
// Compute edit distance, capped at the requested limit plus one.
function calculateEditDistance(firstText, secondText, maxDistance) {
    if (Math.abs(firstText.length - secondText.length) > maxDistance)
        return maxDistance + 1;
    let previousRow = Array.from({ length: secondText.length + 1 }, (_, index) => index);
    for (let index = 1; index <= firstText.length; index++) {
        const currentRow = [index];
        for (let column = 1; column <= secondText.length; column++)
            currentRow[column] = Math.min(previousRow[column] + 1, currentRow[column - 1] + 1, previousRow[column - 1] + (firstText[index - 1] !== secondText[column - 1]));
        previousRow = currentRow;
    }
    return Math.min(previousRow[secondText.length], maxDistance + 1);
}
const isWithinEditDistance = (firstText, secondText, maxDistance) => calculateEditDistance(firstText, secondText, maxDistance) <= maxDistance;
/* Recognition may spell speech phonetically. Reject a fuzzy match when another known answer is at least as close. */
const PHONETIC_TRANSFORMS = {
    tr: text => text.replace(/h/g, "").replace(/p/g, "b").replace(/t/g, "d").replace(/[kq]/g, "g").replace(/[fw]/g, "v").replace(/j/g, "c").replace(/z/g, "s").replace(/y/g, "i").replace(/x/g, "gs").replace(/(.)\1+/g, "$1"),
    de: text => text.replace(/sch/g, "S").replace(/ch/g, "X").replace(/ph/g, "f").replace(/ae/g, "e").replace(/oe/g, "O").replace(/(^|[^aeq])ue/g, "$1U").replace(/ie/g, "i").replace(/e[iy]|ay/g, "ai").replace(/h/g, "")
        .replace(/v/g, "f").replace(/tz/g, "z").replace(/c?k|c/g, "k").replace(/d/g, "t").replace(/b/g, "p").replace(/g/g, "k").replace(/y/g, "i").replace(/(.)\1+/g, "$1")
};
// Preserve grammatical distinctions: negation, suffixes, verb voice, and German prefixes.
const GRAMMATICAL_SIGNATURES = {
    tr: text => {
        const match = text.match(/^(.*?)(m[ae])?(?:etm[ae]k|olmak|m[ae]k)$/);
        return match ? "f" + (match[2] ? "-" : "") + PHONETIC_TRANSFORMS.tr(text.replace(/m[ae]k$/, "")).slice(-1) : /[^aeiou]?s[iu]z(lik|luk)?$/.test(text) ? "siz" : "";
    },
    de: text => (text.match(/^(un|ein|aus|auf|an|ab|be|ver|er|ent|zer|vor|nach|mit|zu|um|unter|ueber|wieder|weg|hin|her|ge)(?=.{3})/) || [""])[0] + (/(los|frei|voll|in)$/.exec(text) || [""])[0]
};
const getConsonantStem = text => {
    const match = text.match(/^(.{3,})(etmek|olmak)$/), stem = match && PHONETIC_TRANSFORMS.tr(match[1]);
    return stem && stem.replace(/[aeiou]/g, "").length > 1 ? stem.slice(0, 2) + stem.slice(2).replace(/[aeiou]/g, "") + match[2] : "";
};
let cachedRecords;
let knownAnswerCache = {};
function getKnownAnswers(language) {
    if (cachedRecords !== VOCABULARY_RECORDS) {
        cachedRecords = VOCABULARY_RECORDS;
        knownAnswerCache = {};
    }
    if (!knownAnswerCache[language]) {
        const knownTexts = new Set();
        for (const candidate of [...[...VOCABULARY_RECORDS, ...QUESTION_RECORDS].flatMap(record => language !== "de" ? (record.question ? [] : record.translationAnswers) : [...record.germanAnswers, ...record.additionalAnswers || []]), ...[...(language !== "de" ? TRANSLATION_ALTERNATIVES : GERMAN_ALTERNATIVES).values()].flat()])
            knownTexts.add(normalizeText(language === "de" ? candidate.replace(/^(der|die|das|sich) /, "") : candidate, language).replace(/ /g, ""));
        knownAnswerCache[language] = { set: knownTexts, phoneticForms: [...knownTexts].map(candidate => [candidate, PHONETIC_TRANSFORMS[language](candidate)]) };
    }
    return knownAnswerCache[language];
}
function isPhoneticallySimilar(text, acceptedAnswers, language) {
    // English uses normalized whole expressions and explicit alternatives only.
    if (!Object.hasOwn(PHONETIC_TRANSFORMS, language))
        return false;
    const words = text.split(" ").slice(-14), knownAnswers = getKnownAnswers(language), ARTICLE_PREFIX = /^(der|die|das|sich) /, compactAnswer = compactCandidate => (language === "de" ? compactCandidate.replace(ARTICLE_PREFIX, "") : compactCandidate).replace(/ /g, ""), acceptedSet = new Set(acceptedAnswers.map(compactAnswer));
    const joinWords = (index, maxDistance) => words.slice(index, index + maxDistance).join(""), otherAnswerRanges = [];
    for (let maxDistance = 2; maxDistance < 5; maxDistance++)
        for (let index = 0; index + maxDistance <= words.length; index++) {
            const candidate = joinWords(index, maxDistance);
            if (knownAnswers.set.has(candidate) && !acceptedSet.has(candidate))
                otherAnswerRanges.push([index, index + maxDistance]);
        }
    return acceptedAnswers.some(fullAnswer => {
        const article = language === "de" && (fullAnswer.match(ARTICLE_PREFIX) || [])[1], compactCandidate = compactAnswer(fullAnswer), wordCount = (article ? fullAnswer.replace(ARTICLE_PREFIX, "") : fullAnswer).split(" ").length, phoneticCandidate = PHONETIC_TRANSFORMS[language](compactCandidate);
        const stem = language === "tr" ? compactCandidate.replace(/(etmek|olmak|yapmak|m[ae]k)$/, "") : compactCandidate, tolerance = stem.length <= (language === "tr" ? 4 : 5) || phoneticCandidate.length < 5 ? 0 : stem.length <= 7 ? 1 : 2;
        if (phoneticCandidate.length < 3)
            return false;
        for (let maxDistance = 1; maxDistance <= wordCount + 1; maxDistance++)
            for (let index = 0; index + maxDistance <= words.length; index++) {
                if (article && words[index - 1] !== article)
                    continue; // Do not apply phonetic tolerance after an incorrect article.
                if (otherAnswerRanges.some(([firstText, secondText]) => firstText <= index && index + maxDistance <= secondText))
                    continue;
                let candidate = joinWords(index, maxDistance);
                if (knownAnswers.set.has(candidate) && !acceptedSet.has(candidate))
                    continue;
                if (language === "de")
                    candidate = candidate.replace(/^f(er|or)(?=.{3})/, "v$1");
                else if (language === "tr" && /m[ae]k$/.test(compactCandidate) && /m[ae]$/.test(candidate))
                    candidate += "k"; // Preserve the existing recognition corrections for German prefixes and Turkish verb endings.
                if (candidate.length < 3 || /\d/.test(candidate) || /^(pas+|passt|weiter)$/.test(candidate) || knownAnswers.set.has(candidate) && !acceptedSet.has(candidate) || GRAMMATICAL_SIGNATURES[language](candidate) !== GRAMMATICAL_SIGNATURES[language](compactCandidate))
                    continue;
                // Allow the existing vowel-insertion variants of Turkish compound verbs.
                if (language === "tr" && getConsonantStem(candidate) && getConsonantStem(candidate) === getConsonantStem(compactCandidate))
                    return true;
                const allowedDistance = maxDistance === wordCount ? tolerance : Math.max(0, tolerance - 1), phoneticInput = PHONETIC_TRANSFORMS[language](candidate), distance = Math.min(calculateEditDistance(phoneticInput, phoneticCandidate, allowedDistance), calculateEditDistance(candidate, compactCandidate, allowedDistance));
                if (distance <= allowedDistance && !knownAnswers.phoneticForms.some(([knownText, phoneticText]) => !acceptedSet.has(knownText) && (calculateEditDistance(phoneticInput, phoneticText, distance) <= distance && calculateEditDistance(candidate, knownText, 9) <= calculateEditDistance(candidate, compactCandidate, 9))))
                    return true;
            }
        return false;
    });
}
// Correct speech recognition variants without replacing another known conjunction or preposition.
function correctRecognitionResult(words, compactCandidate, acceptedAnswers, categoryAnswers) {
    if (words.includes(compactCandidate))
        return words;
    const maxDistance = compactCandidate.length < 3 ? 0 : compactCandidate.length < 8 ? 1 : 2, shouldCorrect = candidate => !acceptedAnswers.includes(candidate) && ((RECOGNITION_VARIANTS[compactCandidate] && RECOGNITION_VARIANTS[compactCandidate].has(candidate)) || (maxDistance > 0 && candidate.length > 2 && !categoryAnswers.has(candidate) && isWithinEditDistance(candidate, compactCandidate, maxDistance))), phoneticText = [];
    for (let index = 0; index < words.length; index++) {
        if (shouldCorrect(words[index]))
            phoneticText.push(compactCandidate);
        else if (compactCandidate.length > 5 && index + 1 < words.length && words[index].length > 1 && words[index + 1].length > 1 && isWithinEditDistance(words[index] + words[index + 1], compactCandidate, 1)) {
            phoneticText.push(compactCandidate);
            index++;
        }
        else
            phoneticText.push(words[index]);
    }
    return phoneticText;
}
export { isPhoneticallySimilar, correctRecognitionResult };
