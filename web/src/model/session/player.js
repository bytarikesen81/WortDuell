const sanitizePlayerName = (name, fallbackName, maxLength = 18) => (typeof name === "string" && name.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, maxLength)) || fallbackName;
export { sanitizePlayerName };
