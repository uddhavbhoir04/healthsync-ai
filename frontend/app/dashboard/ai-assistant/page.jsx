"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";
import MarkdownMessage from "@/components/healthcare/MarkdownMessage";
import {
  aiService,
  SUPPORTED_LANGUAGES,
  LANGUAGE_PROMPTS,
} from "@/services/ai.service";
import {
  Send,
  Plus,
  Trash2,
  Eraser,
  ShieldAlert,
  Bot,
  User,
  MessageSquare,
  BookOpen,
  RotateCcw,
  AlertTriangle,
  Pencil,
  Check,
  X,
  Menu,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Languages,
  Square,
  Sparkles,
  Headphones,
  PhoneCall,
  PhoneOff,
  Radio,
  HelpCircle,
  ChevronRight,
  ListFilter,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const formatTime = (value) =>
  value ? new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";

const formatDay = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
};

/**
 * Strips markdown symbols before sending text to speech synthesis so it sounds natural.
 */
function cleanTextForSpeech(markdown) {
  if (!markdown) return "";
  return markdown
    .replace(/\[OPTIONS:\s*[^\]]+\]/gi, "") // Remove options markup from spoken audio
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/#+\s+(.+)/g, "$1. ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/[-*+]\s+/g, "")
    .replace(/\|/g, " ")
    .replace(/\n\s*\n/g, ". ")
    .replace(/\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Prioritizes natural, human-like female voices across English, Hindi, and Marathi.
 * Avoids robotic synthesizers (Fred, Junior, Zarvox, etc.).
 */
function selectNaturalFemaleVoice(voices, langCode) {
  if (!voices || voices.length === 0) return null;

  const femaleKeywords = [
    "female", "woman", "swara", "aarohi", "veena", "heera", "samantha",
    "karen", "victoria", "moira", "jenny", "zira", "serena", "lekha",
    "kalpana", "ava", "susan", "fiona", "natural", "online"
  ];
  const roboticExclusions = ["fred", "junior", "albert", "ralph", "bad news", "zarvox", "trinoids", "whisper", "organ", "cellos"];

  let langVoices = [];
  if (langCode === "hi") {
    langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("hi"));
    if (langVoices.length === 0) {
      langVoices = voices.filter((v) => v.lang.toLowerCase().includes("in"));
    }
  } else if (langCode === "mr") {
    langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("mr"));
    if (langVoices.length === 0) {
      langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("hi"));
    }
    if (langVoices.length === 0) {
      langVoices = voices.filter((v) => v.lang.toLowerCase().includes("in"));
    }
  } else {
    // English
    langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  }

  const cleanVoices = langVoices.filter((v) => !roboticExclusions.some((r) => v.name.toLowerCase().includes(r)));

  // 1. Look for known natural female voices
  const femaleVoice = cleanVoices.find((v) => {
    const name = v.name.toLowerCase();
    return femaleKeywords.some((kw) => name.includes(kw));
  });
  if (femaleVoice) return femaleVoice;

  // 2. Return clean language voice
  if (cleanVoices.length > 0) return cleanVoices[0];

  return voices[0];
}

const SAFETY_NOTICES = {
  en: (
    <>
      <strong>Safety notice:</strong> This assistant provides general health education only. It does not diagnose
      conditions or prescribe treatment. For a medical emergency, contact your local emergency services (112 / 108) immediately.
    </>
  ),
  hi: (
    <>
      <strong>सुरक्षा सूचना:</strong> यह सहायक केवल सामान्य स्वास्थ्य शिक्षा प्रदान करता है। यह किसी बीमारी का निदान या दवा की सिफारिश नहीं करता। मेडिकल इमरजेंसी की स्थिति में तुरंत आपातकालीन सेवाओं (112 / 108) से संपर्क करें।
    </>
  ),
  mr: (
    <>
      <strong>सुरक्षा सूचना:</strong> हा सहाय्यक केवळ सामान्य आरोग्य माहिती आणि शिक्षणासाठी आहे. हे वैद्यकीय निदान किंवा उपचारांचा सल्ला देत नाही. वैद्यकीय आणीबाणीच्या परिस्थितीत त्वरित आपत्कालीन सेवांशी (112 / 108) संपर्क साधा.
    </>
  ),
};

const INPUT_PLACEHOLDERS = {
  en: "Type to reply in text, or click 🎙️ to talk (replies in voice)...",
  hi: "टाइप करें (टेक्स्ट में जवाब), या 🎙️ दबाकर बोलें (आवाज में जवाब)...",
  mr: "टाइप करा (टेक्स्ट उत्तर), किंवा 🎙️ दाबून बोला (आवाजात उत्तर)...",
};

function SourceList({ sources, retrievalMode }) {
  if (!sources?.length) return null;
  return (
    <div className="mt-2 pt-2 border-t border-slate-200/80 space-y-1.5">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        <BookOpen className="w-3 h-3" />
        <span>Sources</span>
        {retrievalMode === "keyword" && (
          <span
            className="ml-1 px-1.5 py-0.5 rounded-md bg-slate-200/70 text-slate-600 normal-case tracking-normal font-medium"
            title="Sources were found by keyword matching, not semantic vector search."
          >
            keyword search
          </span>
        )}
      </div>
      <ul className="space-y-1">
        {sources.map((source) => (
          <li key={source.documentId} className="text-[11px] text-slate-600 leading-snug">
            <span className="font-medium text-slate-700">{source.title}</span>
            <span className="text-slate-400"> — {source.reference}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TypingIndicator({ language }) {
  const label =
    language === "hi"
      ? "सहायक सोच रहा है..."
      : language === "mr"
      ? "सहाय्यक विचार करत आहे..."
      : "Assistant is thinking...";

  return (
    <div className="flex gap-3 max-w-md" aria-live="polite">
      <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 via-rose-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
        <Bot className="w-4 h-4" />
      </div>
      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-1.5 text-xs">
        <span className="w-2 h-2 rounded-full bg-rose-500 animate-bounce" />
        <span className="w-2 h-2 rounded-full bg-pink-500 animate-bounce [animation-delay:0.2s]" />
        <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:0.4s]" />
        <span className="text-[11px] font-medium text-slate-500 ml-1">{label}</span>
      </div>
    </div>
  );
}

function WelcomePanel({ language, onPick, disabled }) {
  const prompts = LANGUAGE_PROMPTS[language] || LANGUAGE_PROMPTS.en;

  const title =
    language === "hi"
      ? "नमस्ते! मैं आपकी स्वास्थ्य सहायक हूँ।"
      : language === "mr"
      ? "नमस्कार! मी आपली आरोग्य सहाय्यक आहे."
      : "Hello! How can I assist with your health today?";

  const subtitle =
    language === "hi"
      ? "टाइप करके पूछें तो टेक्स्ट में जवाब मिलेगा, बोलकर पूछें तो प्राकृतिक आवाज में जवाब मिलेगा। आप विकल्पों पर क्लिक करके भी जवाब चुन सकते हैं।"
      : language === "mr"
      ? "टाइप करून विचारल्यास मजकुरात उत्तर मिळेल, बोलून विचारल्यास मानवी आवाजात उत्तर मिळेल. पर्याय निवडूनही संवाद साधू शकता."
      : "Type for silent text replies, or speak for natural female voice answers. Interactive options and dropdowns help you answer questions easily.";

  return (
    <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-rose-500 via-pink-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-rose-500/20 mb-4 ring-4 ring-rose-50">
        <Bot className="w-7 h-7" />
      </div>
      <h2 className="text-base sm:text-lg font-bold text-slate-900">{title}</h2>
      <p className="text-xs text-slate-500 mt-1.5 max-w-md leading-relaxed">{subtitle}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-6 w-full max-w-lg">
        {prompts.map((prompt) => (
          <button
            key={prompt.title}
            type="button"
            disabled={disabled}
            onClick={() => onPick(prompt.query)}
            className="text-left px-3.5 py-3 rounded-2xl bg-white border border-slate-200 hover:border-rose-400 hover:bg-rose-50/40 text-xs text-slate-700 font-medium transition-all cursor-pointer disabled:opacity-50 shadow-2xs hover:shadow-xs flex items-center justify-between gap-2"
          >
            <span>{prompt.title}</span>
            <Sparkles className="w-3.5 h-3.5 text-rose-500 shrink-0 opacity-60" />
          </button>
        ))}
      </div>
    </div>
  );
}

export default function AIAssistantPage() {
  const [conversations, setConversations] = useState([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [inputPrompt, setInputPrompt] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [failedMessage, setFailedMessage] = useState(null);
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmAction, setConfirmAction] = useState(null);
  const [usage, setUsage] = useState(null);

  // Multi-Language & Voice States
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [isListening, setIsListening] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Live "Talk with AI" (Human-Like Voice Conversation) Mode
  const [isLiveVoiceOpen, setIsLiveVoiceOpen] = useState(false);
  const [liveVoiceStatus, setLiveVoiceStatus] = useState("idle"); // 'listening' | 'thinking' | 'speaking'
  const [liveVoiceUserTranscript, setLiveVoiceUserTranscript] = useState("");
  const [liveVoiceAiReply, setLiveVoiceAiReply] = useState("");
  const [liveVoiceOptions, setLiveVoiceOptions] = useState([]);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);
  const liveVoiceLoopActiveRef = useRef(false);
  const liveVoiceStatusRef = useRef("idle");
  const capturedVoiceTextRef = useRef("");

  // Sync ref for live voice status
  useEffect(() => {
    liveVoiceStatusRef.current = liveVoiceStatus;
  }, [liveVoiceStatus]);

  // Initialize language from localStorage
  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("healthsync_ai_lang");
      if (savedLang && ["en", "hi", "mr"].includes(savedLang)) {
        setSelectedLanguage(savedLang);
      }
    } catch {}
  }, []);

  const handleLanguageChange = (langCode) => {
    setSelectedLanguage(langCode);
    try {
      localStorage.setItem("healthsync_ai_lang", langCode);
    } catch {}

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
      setIsSpeaking(false);
    }

    const langName = SUPPORTED_LANGUAGES.find((l) => l.code === langCode)?.nativeName || langCode;
    toast.success(`Language set to ${langName}`);
  };

  const loadConversations = useCallback(async () => {
    try {
      const { conversations: list } = await aiService.listConversations();
      setConversations(list);
    } catch (error) {
      toast.error(error.message || "Could not load conversations");
    } finally {
      setIsLoadingConversations(false);
    }
  }, []);

  const loadUsage = useCallback(async () => {
    try {
      setUsage(await aiService.getMyUsage());
    } catch {}
  }, []);

  useEffect(() => {
    let cancelled = false;
    aiService
      .listConversations()
      .then(({ conversations: list }) => !cancelled && setConversations(list))
      .catch((error) => !cancelled && toast.error(error.message || "Could not load conversations"))
      .finally(() => !cancelled && setIsLoadingConversations(false));
    aiService
      .getMyUsage()
      .then((data) => !cancelled && setUsage(data))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping, failedMessage]);

  // Clean up speech recognition & synthesis when component unmounts
  useEffect(() => {
    return () => {
      liveVoiceLoopActiveRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  /**
   * Text-To-Speech (TTS) with Natural Female Human Voice
   */
  const speakText = useCallback(
    (text, messageId, langCode = selectedLanguage, onEndCallback = null) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        toast.error("Text-to-speech audio is not supported in this browser.");
        onEndCallback?.();
        return;
      }

      // If already speaking this message, toggle stop
      if (speakingMessageId === messageId && !onEndCallback) {
        window.speechSynthesis.cancel();
        setSpeakingMessageId(null);
        setIsSpeaking(false);
        return;
      }

      window.speechSynthesis.cancel();
      const plain = cleanTextForSpeech(text);
      if (!plain) {
        onEndCallback?.();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(plain);
      const targetLang = SUPPORTED_LANGUAGES.find((l) => l.code === langCode) || SUPPORTED_LANGUAGES[0];
      utterance.lang = targetLang.speechCode;

      // Select warm, natural human female voice
      const voices = window.speechSynthesis.getVoices();
      const femaleVoice = selectNaturalFemaleVoice(voices, targetLang.code);
      if (femaleVoice) {
        utterance.voice = femaleVoice;
      }

      // Natural, warm human feminine vocal modulation
      utterance.pitch = 1.08;
      utterance.rate = 0.94;

      utterance.onstart = () => {
        setSpeakingMessageId(messageId);
        setIsSpeaking(true);
      };
      utterance.onend = () => {
        setSpeakingMessageId(null);
        setIsSpeaking(false);
        onEndCallback?.();
      };
      utterance.onerror = (e) => {
        console.warn("Speech synthesis error:", e);
        setSpeakingMessageId(null);
        setIsSpeaking(false);
        onEndCallback?.();
      };

      window.speechSynthesis.speak(utterance);
    },
    [selectedLanguage, speakingMessageId]
  );

  const stopSpeaking = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
      setIsSpeaking(false);
    }
  };

  /**
   * Send a message to the AI.
   * If fromVoice is true, the assistant will automatically speak the response back with female voice!
   * If fromVoice is false (typed text), the assistant replies silently in text only.
   */
  const sendMessage = async (text, { fromVoice = false } = {}) => {
    stopSpeaking();
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListening(false);
    }

    const query = (text ?? inputPrompt).trim();
    if (!query || isTyping) return;

    const optimistic = {
      id: `local-${Date.now()}`,
      role: "USER",
      content: query,
      createdAt: new Date().toISOString(),
      fromVoice,
    };
    setMessages((prev) => [...prev, optimistic]);
    setInputPrompt("");
    setFailedMessage(null);
    setIsTyping(true);

    if (isLiveVoiceOpen) {
      setLiveVoiceStatus("thinking");
      setLiveVoiceUserTranscript(query);
    }

    try {
      const data = await aiService.sendMessage({
        conversationId: activeConvId,
        message: query,
        language: selectedLanguage,
      });

      const assistantMsg = {
        id: `assistant-${Date.now()}`,
        role: "ASSISTANT",
        content: data.message,
        options: data.options || [],
        sources: data.sources,
        retrievalMode: data.retrievalMode,
        emergency: data.emergency,
        language: data.language || selectedLanguage,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
      if (!activeConvId) {
        setActiveConvId(data.conversationId);
      }
      loadConversations();
      loadUsage();

      if (isLiveVoiceOpen) {
        setLiveVoiceAiReply(data.message);
        setLiveVoiceOptions(data.options || []);
        setLiveVoiceStatus("speaking");
      }

      // If the query came from voice, reply with female voice!
      if (fromVoice) {
        speakText(data.message, assistantMsg.id, data.language || selectedLanguage, () => {
          // In live voice mode, automatically reopen microphone for continuous conversation!
          if (liveVoiceLoopActiveRef.current) {
            setLiveVoiceStatus("listening");
            startSpeechRecognitionLoop();
          }
        });
      }
    } catch (error) {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setFailedMessage({ text: query, error: error.message || "The assistant is unavailable right now." });
      if (isLiveVoiceOpen) {
        setLiveVoiceStatus("idle");
        toast.error(error.message || "Could not reach assistant");
      }
      if (error.status === 404) {
        setActiveConvId(null);
        loadConversations();
      }
    } finally {
      setIsTyping(false);
    }
  };

  /**
   * Inline Voice Recognition for the Chat Input.
   * Listens while you speak; when you stop talking (silence), it automatically sends the voice query
   * and the assistant speaks back with female voice!
   */
  const toggleListening = () => {
    if (typeof window === "undefined") return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRec) {
      toast.error("Speech recognition is not supported in this browser. Please use Google Chrome, Edge, or Safari.");
      return;
    }

    if (isListening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      setIsListening(false);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = false; // Automatically finishes when speech pauses/stops
      rec.interimResults = true;
      const targetLang = SUPPORTED_LANGUAGES.find((l) => l.code === selectedLanguage) || SUPPORTED_LANGUAGES[0];
      rec.lang = targetLang.speechCode;

      capturedVoiceTextRef.current = "";

      rec.onstart = () => {
        setIsListening(true);
        toast.info(`Listening in ${targetLang.nativeName}... Speak now`, { duration: 2500 });
      };

      rec.onresult = (event) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        capturedVoiceTextRef.current = transcript;
        setInputPrompt(transcript);
      };

      rec.onerror = (event) => {
        console.warn("Speech recognition error:", event.error);
        setIsListening(false);
        if (event.error === "not-allowed") {
          toast.error("Microphone access was denied. Please allow microphone permissions in your browser settings.");
        } else if (event.error !== "no-speech") {
          toast.error(`Voice error: ${event.error}`);
        }
      };

      rec.onend = () => {
        setIsListening(false);
        const finalRecordedText = capturedVoiceTextRef.current.trim();
        // When speech naturally ends, automatically submit and reply with voice!
        if (finalRecordedText) {
          toast.success("Voice captured! Consulting assistant...", { duration: 2000 });
          sendMessage(finalRecordedText, { fromVoice: true });
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (err) {
      console.error("Failed to start voice recognition:", err);
      setIsListening(false);
      toast.error("Could not activate microphone. Please check browser permissions.");
    }
  };

  /**
   * Loop function for Live Voice Conversation Mode
   */
  const startSpeechRecognitionLoop = useCallback(() => {
    if (typeof window === "undefined" || !liveVoiceLoopActiveRef.current) return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const rec = new SpeechRec();
      rec.continuous = false;
      rec.interimResults = true;
      const targetLang = SUPPORTED_LANGUAGES.find((l) => l.code === selectedLanguage) || SUPPORTED_LANGUAGES[0];
      rec.lang = targetLang.speechCode;

      let recognizedSpeech = "";

      rec.onstart = () => {
        setLiveVoiceStatus("listening");
      };

      rec.onresult = (event) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        recognizedSpeech = transcript;
        setLiveVoiceUserTranscript(transcript);
      };

      rec.onerror = (event) => {
        console.warn("Live voice recognition error:", event.error);
        if (liveVoiceLoopActiveRef.current && event.error === "no-speech") {
          setTimeout(() => {
            if (liveVoiceLoopActiveRef.current && liveVoiceStatusRef.current === "listening") {
              startSpeechRecognitionLoop();
            }
          }, 400);
        } else {
          setLiveVoiceStatus("idle");
        }
      };

      rec.onend = () => {
        const spoken = recognizedSpeech.trim();
        if (spoken && liveVoiceLoopActiveRef.current) {
          sendMessage(spoken, { fromVoice: true });
        } else if (liveVoiceLoopActiveRef.current && liveVoiceStatusRef.current === "listening") {
          setTimeout(() => {
            if (liveVoiceLoopActiveRef.current && liveVoiceStatusRef.current === "listening") {
              startSpeechRecognitionLoop();
            }
          }, 400);
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch (err) {
      console.error("Live voice error:", err);
      setLiveVoiceStatus("idle");
    }
  }, [selectedLanguage]);

  const openLiveVoiceModal = () => {
    const SpeechRec = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      toast.error("Live Voice mode requires Speech Recognition (Chrome, Edge, Safari recommended).");
      return;
    }
    stopSpeaking();
    setIsLiveVoiceOpen(true);
    liveVoiceLoopActiveRef.current = true;
    setLiveVoiceStatus("listening");
    setLiveVoiceUserTranscript("");
    setLiveVoiceAiReply("");
    setLiveVoiceOptions([]);
    setTimeout(() => {
      startSpeechRecognitionLoop();
    }, 300);
  };

  const closeLiveVoiceModal = () => {
    liveVoiceLoopActiveRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    stopSpeaking();
    setIsLiveVoiceOpen(false);
    setLiveVoiceStatus("idle");
  };

  const openConversation = async (id) => {
    stopSpeaking();
    setMobileListOpen(false);
    if (id === activeConvId) return;
    setActiveConvId(id);
    setFailedMessage(null);
    setIsLoadingMessages(true);
    setMessages([]);
    try {
      const data = await aiService.getConversation(id);
      setMessages(data.messages || []);
    } catch (error) {
      toast.error(error.status === 404 ? "Conversation not found" : error.message);
      setActiveConvId(null);
      loadConversations();
    } finally {
      setIsLoadingMessages(false);
    }
  };

  const startNewConversation = () => {
    stopSpeaking();
    setActiveConvId(null);
    setMessages([]);
    setFailedMessage(null);
    setMobileListOpen(false);
    inputRef.current?.focus();
  };

  const submitRename = async (id) => {
    const title = renameValue.trim();
    if (!title) {
      setRenamingId(null);
      return;
    }
    try {
      await aiService.renameConversation(id, title);
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
      toast.success("Conversation renamed");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setRenamingId(null);
    }
  };

  const runConfirmedAction = async () => {
    if (!confirmAction) return;
    const { type, id } = confirmAction;
    stopSpeaking();
    try {
      if (type === "delete") {
        await aiService.deleteConversation(id);
        setConversations((prev) => prev.filter((c) => c.id !== id));
        if (activeConvId === id) startNewConversation();
        toast.success("Conversation deleted");
      } else {
        await aiService.clearConversation(id);
        if (activeConvId === id) setMessages([]);
        toast.success("Conversation cleared");
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setConfirmAction(null);
    }
  };

  const activeConversation = conversations.find((c) => c.id === activeConvId);
  const currentLangObj = SUPPORTED_LANGUAGES.find((l) => l.code === selectedLanguage) || SUPPORTED_LANGUAGES[0];

  // Latest interactive options suggested by assistant
  const latestAssistantOptions = messages.slice().reverse().find((m) => m.role === "ASSISTANT" && m.options?.length > 0)?.options || [];

  const conversationList = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between pb-3 border-b border-slate-200/70">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Conversations</span>
        <button
          onClick={startNewConversation}
          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
          title="New conversation"
          aria-label="New conversation"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-1.5 py-3">
        {isLoadingConversations ? (
          <div className="flex justify-center py-6">
            <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
          </div>
        ) : conversations.length === 0 ? (
          <p className="text-[11px] text-slate-400 text-center py-6">No conversations yet.</p>
        ) : (
          conversations.map((conv) => {
            const isActive = activeConvId === conv.id;
            return (
              <div
                key={conv.id}
                className={cn(
                  "group w-full p-3 rounded-2xl transition-all flex items-start gap-2.5",
                  isActive
                    ? "bg-white shadow-xs border border-blue-200 text-slate-900"
                    : "text-slate-600 hover:bg-white/60 hover:text-slate-900 border border-transparent"
                )}
              >
                <MessageSquare className={cn("w-4 h-4 shrink-0 mt-0.5", isActive ? "text-blue-600" : "text-slate-400")} />
                {renamingId === conv.id ? (
                  <form
                    className="flex-1 flex items-center gap-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitRename(conv.id);
                    }}
                  >
                    <input
                      autoFocus
                      value={renameValue}
                      maxLength={150}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="flex-1 min-w-0 text-xs px-2 py-1 rounded-lg border border-blue-300 focus:outline-none"
                    />
                    <button type="submit" className="p-1 text-emerald-600 cursor-pointer" aria-label="Save title">
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => setRenamingId(null)} className="p-1 text-slate-400 cursor-pointer" aria-label="Cancel">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button onClick={() => openConversation(conv.id)} className="min-w-0 flex-1 text-left cursor-pointer">
                      <p className={cn("text-xs truncate", isActive && "font-semibold")}>{conv.title}</p>
                      <span className="text-[10px] text-slate-400">{formatDay(conv.updatedAt)}</span>
                    </button>
                    <div className="flex items-center gap-0.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => {
                          setRenamingId(conv.id);
                          setRenameValue(conv.title);
                        }}
                        className="p-1 rounded-md text-slate-400 hover:text-blue-600 cursor-pointer"
                        aria-label="Rename conversation"
                        title="Rename"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => setConfirmAction({ type: "delete", id: conv.id })}
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Delete conversation"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      <Link
        href="/dashboard/ai-assistant/reports"
        className="p-3.5 rounded-2xl bg-gradient-to-tr from-teal-50 to-blue-50 border border-teal-100/80 text-xs text-teal-900 space-y-1 hover:border-teal-300 transition-colors"
      >
        <div className="flex items-center gap-1.5 font-bold text-teal-800">
          <FileText className="w-3.5 h-3.5 text-teal-600" />
          <span>Report Insights</span>
        </div>
        <p className="text-[11px] text-teal-700 leading-relaxed">
          Upload a lab report (PDF or image) for an easy-to-read AI summary.
        </p>
      </Link>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Human-Like Female Voice Assistant"
        title="AI Healthcare Assistant"
        description="Conversational medical guidance in English, हिन्दी (Hindi), and मराठी (Marathi)."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {/* Language Selector Pills */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 text-xs">
              <Languages className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-1" />
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleLanguageChange(lang.code)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1",
                    selectedLanguage === lang.code
                      ? "bg-white text-rose-700 shadow-2xs border border-slate-200/70"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                  title={`Switch to ${lang.label}`}
                >
                  <span className="text-[11px]">{lang.flag}</span>
                  <span>{lang.nativeName}</span>
                </button>
              ))}
            </div>

            {/* Voice Persona Badge */}
            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-pink-50 border border-pink-200 text-pink-700 text-xs font-medium"
              title="Assistant voice is configured with a warm, natural human female persona"
            >
              <Volume2 className="w-3.5 h-3.5 text-pink-600" />
              <span>Female Voice</span>
            </div>

            {/* "Talk with AI" (Human-Like Live Voice Call Mode) */}
            <Button
              type="button"
              variant="gradient"
              size="sm"
              onClick={openLiveVoiceModal}
              className="text-xs font-semibold gap-1.5 shadow-sm bg-gradient-to-r from-rose-500 via-pink-500 to-indigo-600 hover:from-rose-600 hover:to-indigo-700"
              title="Talk like a human on a voice call"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Talk with AI</span>
            </Button>

            {activeConvId && messages.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmAction({ type: "clear", id: activeConvId })}
                className="text-xs gap-1.5"
              >
                <Eraser className="w-3.5 h-3.5 text-slate-400" />
                <span>Clear</span>
              </Button>
            )}

            <Button variant="outline" size="sm" onClick={startNewConversation} className="text-xs font-semibold gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>New Chat</span>
            </Button>
          </div>
        }
      />

      {/* Safety Notice */}
      <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200/90 flex items-start gap-3 text-xs text-amber-900 shadow-2xs">
        <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="leading-relaxed">{SAFETY_NOTICES[selectedLanguage] || SAFETY_NOTICES.en}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 h-[calc(100dvh-16rem)] min-h-[520px] max-h-[760px] rounded-3xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Conversation sidebar (desktop) */}
        <aside className="hidden lg:flex lg:col-span-4 xl:col-span-3 flex-col border-r border-slate-100 bg-slate-50/60 p-4 min-h-0">
          {conversationList}
        </aside>

        {/* Chat window */}
        <section className="lg:col-span-8 xl:col-span-9 flex flex-col min-h-0 bg-white relative">
          {/* Mobile header */}
          <div className="lg:hidden flex items-center justify-between px-4 py-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => setMobileListOpen(true)}
                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label="Show conversations"
              >
                <Menu className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-slate-700 truncate">
                {activeConversation?.title || "New conversation"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Button size="xs" variant="gradient" onClick={openLiveVoiceModal} className="text-[11px] gap-1 py-1">
                <Headphones className="w-3 h-3" />
                <span>Talk</span>
              </Button>
            </div>
          </div>

          {/* Message List */}
          <div className="flex-1 min-h-0 p-4 sm:p-6 overflow-y-auto space-y-5">
            {isLoadingMessages ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
              </div>
            ) : messages.length === 0 && !isTyping && !failedMessage ? (
              <WelcomePanel
                language={selectedLanguage}
                onPick={(txt) => sendMessage(txt, { fromVoice: false })}
                disabled={isTyping}
              />
            ) : (
              messages.map((msg) => {
                const isAssistant = msg.role === "ASSISTANT";
                const isThisSpeaking = speakingMessageId === msg.id;

                return (
                  <div key={msg.id} className={cn("flex gap-3 max-w-2xl", isAssistant ? "mr-auto" : "ml-auto flex-row-reverse")}>
                    <div
                      className={cn(
                        "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-2xs",
                        isAssistant ? "bg-gradient-to-tr from-rose-500 via-pink-500 to-indigo-600 text-white" : "bg-slate-900 text-white"
                      )}
                    >
                      {isAssistant ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div
                        className={cn(
                          "p-4 rounded-2xl text-xs leading-relaxed group relative",
                          isAssistant
                            ? "bg-slate-50 text-slate-800 border border-slate-200/80 shadow-2xs"
                            : "bg-blue-600 text-white shadow-xs font-medium whitespace-pre-wrap break-words"
                        )}
                      >
                        {isAssistant ? (
                          <>
                            <MarkdownMessage content={msg.content} />
                            <SourceList sources={msg.sources} retrievalMode={msg.retrievalMode} />

                            {/* Interactive Clarifying Questions / Option Buttons */}
                            {msg.options && msg.options.length > 0 && (
                              <div className="mt-3.5 pt-3 border-t border-slate-200/70 space-y-2">
                                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                                  <HelpCircle className="w-3.5 h-3.5 text-rose-500" />
                                  <span>
                                    {selectedLanguage === "hi"
                                      ? "कृपया एक विकल्प चुनें:"
                                      : selectedLanguage === "mr"
                                      ? "कृपया एक पर्याय निवडा:"
                                      : "Select an option to answer:"}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {msg.options.map((opt, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      disabled={isTyping}
                                      onClick={() => sendMessage(opt, { fromVoice: false })}
                                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-slate-700 hover:text-rose-700 text-xs font-medium shadow-2xs transition-all cursor-pointer flex items-center gap-1 active:scale-95"
                                    >
                                      <span>{opt}</span>
                                      <ChevronRight className="w-3 h-3 text-slate-400" />
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Voice Speak / Stop Button */}
                            <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center justify-between">
                              <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                                <Radio className="w-3 h-3 text-rose-500" />
                                <span>Female Voice</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => speakText(msg.content, msg.id, msg.language || selectedLanguage)}
                                className={cn(
                                  "px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer",
                                  isThisSpeaking
                                    ? "bg-rose-100 text-rose-700 border border-rose-200 shadow-2xs animate-pulse"
                                    : "bg-white text-rose-700 border border-slate-200 hover:bg-rose-50 shadow-2xs"
                                )}
                                title={isThisSpeaking ? "Stop voice" : "Listen in natural female voice"}
                              >
                                {isThisSpeaking ? (
                                  <>
                                    <Square className="w-3 h-3 fill-current" />
                                    <span>Stop Voice</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="w-3.5 h-3.5 text-rose-600" />
                                    <span>Listen</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            {msg.content}
                            {msg.fromVoice && (
                              <span className="block mt-1 text-[10px] text-blue-100 flex items-center gap-1 opacity-80">
                                <Mic className="w-2.5 h-2.5" />
                                Spoken via Voice
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      <span className={cn("text-[10px] text-slate-400 block px-1", !isAssistant && "text-right")}>
                        {formatTime(msg.createdAt)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}

            {isTyping && <TypingIndicator language={selectedLanguage} />}

            {failedMessage && !isTyping && (
              <div className="ml-auto max-w-md">
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-semibold">Message not sent</p>
                      <p className="text-rose-700 mt-0.5">{failedMessage.error}</p>
                      <p className="text-rose-600/80 mt-1.5 italic truncate">&ldquo;{failedMessage.text}&rdquo;</p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => {
                        setInputPrompt(failedMessage.text);
                        setFailedMessage(null);
                        inputRef.current?.focus();
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => sendMessage(failedMessage.text, { fromVoice: false })}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-600 text-white hover:bg-rose-700 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Retry
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Suggested Prompts Pill Bar */}
          {messages.length > 0 && (
            <div className="px-4 py-2 bg-slate-50/70 border-t border-slate-100 flex items-center gap-2 overflow-x-auto text-xs">
              <span className="text-slate-400 font-semibold text-[11px] shrink-0">Suggested:</span>
              {(LANGUAGE_PROMPTS[selectedLanguage] || LANGUAGE_PROMPTS.en).map((p) => (
                <button
                  key={p.title}
                  type="button"
                  disabled={isTyping}
                  onClick={() => sendMessage(p.query, { fromVoice: false })}
                  className="px-3 py-1 rounded-xl bg-white border border-slate-200 hover:border-rose-400 hover:text-rose-600 text-slate-600 whitespace-nowrap text-[11px] font-medium transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                >
                  {p.title}
                </button>
              ))}
            </div>
          )}

          {/* Interactive Dropdown Selector Bar (When assistant asks a question with choices) */}
          {latestAssistantOptions.length > 0 && !isTyping && (
            <div className="px-4 py-2.5 bg-gradient-to-r from-rose-50/90 via-pink-50/90 to-indigo-50/90 border-t border-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-rose-800 font-semibold shrink-0">
                <ListFilter className="w-3.5 h-3.5 text-rose-600" />
                <span>
                  {selectedLanguage === "hi"
                    ? "जवाब ड्रॉपडाउन से चुनें:"
                    : selectedLanguage === "mr"
                    ? "पर्याय निवडा:"
                    : "Quick Dropdown Answer:"}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      sendMessage(e.target.value, { fromVoice: false });
                      e.target.value = "";
                    }
                  }}
                  defaultValue=""
                  className="flex-1 min-w-0 text-xs py-1.5 px-3 rounded-xl bg-white border border-rose-200 text-slate-800 font-medium focus:outline-none focus:border-rose-500 shadow-2xs cursor-pointer hover:border-rose-300"
                  aria-label="Select an option to answer"
                >
                  <option value="" disabled>
                    {selectedLanguage === "hi"
                      ? "विकल्प चुनने के लिए यहाँ क्लिक करें..."
                      : selectedLanguage === "mr"
                      ? "उत्तर देण्यासाठी पर्याय निवडा..."
                      : "Click here to choose an option..."}
                  </option>
                  {latestAssistantOptions.map((opt, i) => (
                    <option key={i} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Voice Input Active Banner (Auto-Send upon silence) */}
          {isListening && (
            <div className="px-4 py-2.5 bg-gradient-to-r from-rose-500 via-pink-500 to-indigo-600 text-white flex items-center justify-between text-xs animate-in slide-in-from-bottom duration-200 shadow-md">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-white" />
                </span>
                <div>
                  <p className="font-bold text-xs">
                    Listening in {currentLangObj.nativeName}...
                  </p>
                  <p className="text-[10px] text-rose-100">
                    Stop talking to automatically send & hear response in female voice!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleListening}
                className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Cancel</span>
              </button>
            </div>
          )}

          {/* Chat Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(inputPrompt, { fromVoice: false });
            }}
            className="p-3 sm:p-4 border-t border-slate-200/80 bg-white"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={inputPrompt}
                maxLength={4000}
                onChange={(e) => setInputPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage(inputPrompt, { fromVoice: false });
                  }
                }}
                placeholder={INPUT_PLACEHOLDERS[selectedLanguage] || INPUT_PLACEHOLDERS.en}
                className="flex-1 resize-none max-h-32 text-xs px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/10 text-slate-900 transition-all placeholder:text-slate-400"
                aria-label="Message"
              />

              {/* Voice Microphone Input Button */}
              <button
                type="button"
                onClick={toggleListening}
                disabled={isTyping}
                className={cn(
                  "p-3 rounded-2xl border transition-all shrink-0 cursor-pointer shadow-xs",
                  isListening
                    ? "bg-rose-600 border-rose-600 text-white animate-pulse"
                    : "bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border-slate-200 hover:border-rose-300"
                )}
                title={isListening ? "Stop listening" : `Talk in ${currentLangObj.nativeName} (auto-replies in female voice)`}
                aria-label="Voice input"
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              {/* Send Button (Replies in Text) */}
              <Button
                type="submit"
                variant="gradient"
                size="md"
                disabled={!inputPrompt.trim() || isTyping}
                className="font-semibold shadow-xs shrink-0 bg-gradient-to-r from-rose-500 to-indigo-600 hover:from-rose-600 hover:to-indigo-700"
                title="Send text (replies in text)"
                aria-label="Send message"
              >
                {isTyping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>

            <div className="flex items-center justify-between mt-1.5 px-1 text-[10px] text-slate-400">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-500">{currentLangObj.nativeName}</span>
                <span>•</span>
                <span>Type = text reply • Speak = female voice reply</span>
              </div>
              {usage && (
                <span>
                  {Math.max(usage.chat.limit - usage.chat.used, 0)} of {usage.chat.limit} AI requests left today
                </span>
              )}
            </div>
          </form>

          {/* Mobile conversation drawer */}
          {mobileListOpen && (
            <div className="lg:hidden absolute inset-0 z-20 flex">
              <div className="w-4/5 max-w-xs h-full bg-slate-50 p-4 shadow-xl border-r border-slate-200 flex flex-col">
                <div className="flex justify-end mb-1">
                  <button onClick={() => setMobileListOpen(false)} className="p-1 text-slate-500 cursor-pointer" aria-label="Close">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 min-h-0">{conversationList}</div>
              </div>
              <button className="flex-1 bg-slate-900/30" onClick={() => setMobileListOpen(false)} aria-label="Close conversations" />
            </div>
          )}
        </section>
      </div>

      {/* Human-Like Live Voice Conversation Overlay ("Talk with AI") */}
      {isLiveVoiceOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xl flex flex-col items-center justify-between p-6 sm:p-10 text-white animate-in fade-in duration-300">
          {/* Top Bar */}
          <div className="w-full max-w-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30">
                <Headphones className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-300">Live Voice Assistant</p>
                <p className="text-[11px] text-pink-400 font-medium">Human-like Female Voice Active</p>
              </div>
            </div>

            {/* Language Switcher in Voice Call */}
            <div className="flex items-center bg-slate-900/80 p-1 rounded-xl border border-slate-800 text-xs">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => handleLanguageChange(lang.code)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer",
                    selectedLanguage === lang.code
                      ? "bg-rose-600 text-white font-semibold shadow-xs"
                      : "text-slate-400 hover:text-white"
                  )}
                >
                  {lang.flag} {lang.nativeName}
                </button>
              ))}
            </div>
          </div>

          {/* Center Orb & Human-Like Visualizer */}
          <div className="flex flex-col items-center justify-center my-auto space-y-6 text-center max-w-lg w-full">
            {/* Animated Voice Orb */}
            <div className="relative flex items-center justify-center">
              {liveVoiceStatus === "listening" && (
                <>
                  <div className="absolute w-52 h-52 rounded-full bg-rose-500/20 animate-ping opacity-60" />
                  <div className="absolute w-40 h-40 rounded-full bg-pink-500/30 animate-pulse" />
                </>
              )}
              {liveVoiceStatus === "thinking" && (
                <div className="absolute w-44 h-44 rounded-full border-2 border-dashed border-rose-400 animate-spin" />
              )}
              {liveVoiceStatus === "speaking" && (
                <>
                  <div className="absolute w-52 h-52 rounded-full bg-pink-500/25 animate-ping opacity-60" />
                  <div className="absolute w-40 h-40 rounded-full bg-indigo-500/30 animate-pulse" />
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  if (liveVoiceStatus === "listening") {
                    recognitionRef.current?.stop();
                  } else if (liveVoiceStatus === "speaking") {
                    stopSpeaking();
                    setLiveVoiceStatus("listening");
                    startSpeechRecognitionLoop();
                  }
                }}
                className={cn(
                  "relative w-32 h-32 rounded-full flex items-center justify-center shadow-2xl transition-all duration-300 ring-8",
                  liveVoiceStatus === "listening"
                    ? "bg-gradient-to-tr from-rose-500 via-pink-500 to-indigo-500 ring-rose-500/20 text-white scale-105"
                    : liveVoiceStatus === "thinking"
                    ? "bg-gradient-to-tr from-indigo-600 to-violet-500 ring-indigo-500/20 text-white animate-pulse"
                    : liveVoiceStatus === "speaking"
                    ? "bg-gradient-to-tr from-pink-500 via-rose-500 to-indigo-600 ring-pink-500/30 text-white scale-105"
                    : "bg-slate-800 ring-slate-700/50 text-slate-400"
                )}
              >
                {liveVoiceStatus === "listening" ? (
                  <Mic className="w-12 h-12 animate-bounce" />
                ) : liveVoiceStatus === "thinking" ? (
                  <Loader2 className="w-12 h-12 animate-spin" />
                ) : liveVoiceStatus === "speaking" ? (
                  <Volume2 className="w-12 h-12 animate-pulse" />
                ) : (
                  <MicOff className="w-12 h-12" />
                )}
              </button>
            </div>

            {/* Status Headline */}
            <div className="space-y-1">
              <h3 className="text-xl font-bold tracking-tight">
                {liveVoiceStatus === "listening"
                  ? `Listening to you in ${currentLangObj.nativeName}...`
                  : liveVoiceStatus === "thinking"
                  ? "Thinking & analyzing guidelines..."
                  : liveVoiceStatus === "speaking"
                  ? `Answering in natural female voice (${currentLangObj.nativeName})...`
                  : "Microphone Paused"}
              </h3>
              <p className="text-xs text-slate-400">
                {liveVoiceStatus === "listening"
                  ? "Speak naturally. When you stop talking, I will automatically respond in female voice!"
                  : liveVoiceStatus === "speaking"
                  ? "Listening will resume automatically when finished speaking."
                  : "Tap the center orb or end call below."}
              </p>
            </div>

            {/* Interactive Options within Live Voice Call */}
            {liveVoiceOptions.length > 0 && (
              <div className="w-full bg-slate-900/60 border border-slate-800 rounded-2xl p-3 text-left">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 block mb-1.5">
                  Select an option or speak your choice:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {liveVoiceOptions.map((opt, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => sendMessage(opt, { fromVoice: true })}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-900/40 text-slate-200 hover:text-white border border-slate-700 hover:border-rose-500 text-xs font-medium transition-all cursor-pointer"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Real-time Subtitle Card */}
            <div className="w-full bg-slate-900/70 border border-slate-800/80 rounded-2xl p-4 text-left space-y-2.5 max-h-40 overflow-y-auto shadow-inner">
              {liveVoiceUserTranscript && (
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400">You said</span>
                  <p className="text-xs text-slate-200 mt-0.5">&ldquo;{liveVoiceUserTranscript}&rdquo;</p>
                </div>
              )}
              {liveVoiceAiReply && (
                <div className="pt-2 border-t border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-pink-400">Assistant</span>
                  <p className="text-xs text-slate-300 mt-0.5 line-clamp-3">{liveVoiceAiReply}</p>
                </div>
              )}
              {!liveVoiceUserTranscript && !liveVoiceAiReply && (
                <p className="text-xs text-slate-500 italic text-center py-2">
                  Say &ldquo;Hello, explain my blood test&rdquo; or ask any clinical question...
                </p>
              )}
            </div>
          </div>

          {/* Bottom Call Controls */}
          <div className="w-full max-w-md flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={closeLiveVoiceModal}
              className="px-6 py-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs flex items-center gap-2 shadow-lg shadow-rose-600/30 transition-all cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
              <span>End Voice Chat</span>
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={confirmAction?.type === "delete" ? "Delete conversation?" : "Clear conversation?"}
        description={
          confirmAction?.type === "delete"
            ? "This permanently deletes the conversation and all its messages."
            : "This permanently deletes all messages in this conversation. The conversation itself is kept."
        }
        maxWidth="max-w-sm"
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={() => setConfirmAction(null)}>
            Cancel
          </Button>
          <Button variant="danger" size="sm" onClick={runConfirmedAction}>
            {confirmAction?.type === "delete" ? "Delete" : "Clear"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
