/**
 * Safety helpers: disclaimers, emergency detection, and PII minimisation
 * before content is sent to the model.
 */
const CHAT_DISCLAIMER = "This information is educational and is not a medical diagnosis. Please consult a qualified healthcare professional for personal medical advice.";
const REPORT_DISCLAIMER = "This is an AI-generated explanation, not a medical diagnosis. Please review your report with a qualified doctor.";
const EMERGENCY_NOTICE = "If you or someone else may be experiencing a medical emergency, contact your local emergency services or go to the nearest emergency department immediately.";

const CHAT_DISCLAIMERS = {
    en: "This information is educational and is not a medical diagnosis. Please consult a qualified healthcare professional for personal medical advice.",
    hi: "यह जानकारी केवल शैक्षणिक उद्देश्य के लिए है और चिकित्सीय निदान नहीं है। कृपया व्यक्तिगत चिकित्सा सलाह के लिए किसी योग्य डॉक्टर से परामर्श लें।",
    mr: "ही माहिती केवळ शैक्षणिक हेतूसाठी असून हे वैद्यकीय निदान नाही. कृपया वैयक्तिक वैद्यकीय सल्ल्यासाठी तज्ज्ञ डॉक्टरांशी संपर्क साधा."
};

const EMERGENCY_NOTICES = {
    en: "If you or someone else may be experiencing a medical emergency, contact your local emergency services (112 / 108) or go to the nearest emergency department immediately.",
    hi: "यदि आप या कोई अन्य चिकित्सीय आपातकाल (Medical Emergency) का सामना कर रहे हैं, तो तुरंत आपातकालीन सेवाओं (112 / 108) पर कॉल करें या नजदीकी अस्पताल के आपातकालीन विभाग में जाएं।",
    mr: "जर तुम्हाला किंवा इतर कोणाला वैद्यकीय आणीबाणीचा (Medical Emergency) त्रास होत असेल, तर त्वरित आपत्कालीन सेवांशी (112 / 108) संपर्क साधा किंवा जवळच्या रुग्णालयात जा."
};

const EMERGENCY_PATTERNS = [
    /chest pain|छाती में दर्द|छातीत दुखणे/i,
    /can'?t breathe|cannot breathe|difficulty breathing|shortness of breath|struggling to breathe|सांस लेने में तकलीफ|दम फूलना|श्वास घेण्यास त्रास/i,
    /heart attack|stroke|हार्ट अटैक|हार्ट अटॅक|पक्षाघात|स्ट्रोक/i,
    /face (is )?droop|slurred speech|चेहरा लटकना|तोतली आवाज/i,
    /unconscious|passed out|unresponsive|fainted|बेहोश|बेशुद्ध/i,
    /seizure|दौरे|फिट्स|आचके/i,
    /severe bleeding|bleeding (heavily|a lot)|won'?t stop bleeding|खून बहना|रक्तस्त्राव/i,
    /suicid|kill (myself|me)|end my life|self[- ]harm|आत्महत्या/i,
    /overdose|poison(ed|ing)?|जहर|विष/i,
    /anaphyla|throat (is )?(closing|swelling)|गला घोंटना|गळा सुजणे/i
];

function detectEmergency(text = "") {
    return EMERGENCY_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Redact common direct identifiers. Clinical values are left intact.
 */
function redactIdentifiers(text = "") {
    return String(text)
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email redacted]")
        // Phone numbers: optional +country code, then 10-13 digits with single space/dash separators.
        // Lab ranges like "150000 - 450000" are not matched (spaced dash breaks the digit chain).
        .replace(/(?:\+\d{1,3}[\s-]?)?\b\d(?:[\s-]?\d){9,12}\b/g, "[phone redacted]")
        // Long ID-like digit runs (Aadhaar, SSN-like, card numbers)
        .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/g, "[id redacted]")
        .replace(/\b\d{3}-\d{2}-\d{4}\b/g, "[id redacted]");
}

/**
 * Sanitize an uploaded filename for storage/display (no paths, no control chars).
 */
function sanitizeFileName(name = "report") {
    const base = String(name).split(/[\\/]/).pop() || "report";
    const cleaned = base
        .normalize("NFKD")
        .replace(/[^\w.\- ]+/g, "")
        .replace(/\s+/g, " ")
        .replace(/^\.+/, "")
        .trim()
        .slice(0, 120);
    return cleaned || "report";
}

module.exports = {
    CHAT_DISCLAIMER,
    CHAT_DISCLAIMERS,
    REPORT_DISCLAIMER,
    EMERGENCY_NOTICE,
    EMERGENCY_NOTICES,
    detectEmergency,
    redactIdentifiers,
    sanitizeFileName
};
