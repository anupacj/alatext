import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  Platform,
  Animated,
  useWindowDimensions,
  TouchableOpacity,
  KeyboardAvoidingView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ArrowUp } from "lucide-react-native";
import { BlurRevealShimmerText } from "./BlurRevealShimmerText";
import { ShinyText } from "./ShinyText";
import { getDailyByeQuote } from "../lib/sleepyByeQuotes";

export interface SleepyByeNote {
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
  msgId?: string;
}

export interface SleepyByeNotesState {
  firstNote: SleepyByeNote | null;
  replyNote: SleepyByeNote | null;
}

export interface SleepyByeBlockerProps {
  chatId: string;
  visible?: boolean;
  blockedUntil?: string | null;   // ISO timestamp from Supabase
  quote?: string | null;          // Quote from Supabase
  targetUsername?: string;
  currentUserId?: string;
  currentUserName?: string;
  notes?: SleepyByeNotesState;
  partnerTypingName?: string | null;
  partnerTypingMode?: "first" | "reply" | null;
  auroraPulseKey?: number;
  onSendNote?: (text: string, mode: "first" | "reply", replyTarget?: SleepyByeNote | null) => Promise<void>;
  onNoteTyping?: (isTyping: boolean, mode: "first" | "reply") => void;
  onUnlocked?: () => void;
}

const STORAGE_BLOCK_KEY = (chatId: string) => `@sleepy_bye_block_${chatId}`;

// Shimmering moving typing dots for when the partner has something to say
const ShimmerTypingIndicator: React.FC<{ label: string; isMobile: boolean }> = React.memo(
  ({ label, isMobile }) => (
    <View style={styles.typingWrap}>
      <ShinyText
        text={label}
        speed={2.4}
        color="rgba(255, 255, 255, 0.56)"
        shineColor="rgba(255, 255, 255, 0.96)"
        spread={95}
        style={{
          fontFamily: "Josefin Sans, system-ui, sans-serif",
          fontSize: isMobile ? 13.5 : 14.5,
          fontWeight: "400",
          letterSpacing: 0.4,
          textAlign: "center",
        }}
      />
      {Platform.OS === "web" ? (
        <div className="sleepy-typing-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      ) : (
        <Text style={{ color: "rgba(255,255,255,0.65)", marginLeft: 4 }}>...</Text>
      )}
    </View>
  )
);

// Isolated ticking countdown component so the parent quotes NEVER re-render every second
const ShimmeringCountdown: React.FC<{
  expiresAtMs: number;
  onComplete: () => void;
}> = React.memo(({ expiresAtMs, onComplete }) => {
  const [remainingSecs, setRemainingSecs] = useState(() => {
    return Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000));
  });

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000));
      setRemainingSecs(left);
      if (left <= 0) {
        clearInterval(timer);
        onCompleteRef.current?.();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [expiresAtMs]);

  const mins = Math.floor(remainingSecs / 60);
  const secs = remainingSecs % 60;
  const timeFormatted = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const countdownText = `The block will be lifted in ${timeFormatted}`;

  return (
    <ShinyText
      text={countdownText}
      speed={3}
      color="rgba(255, 255, 255, 0.72)"
      shineColor="#ffffff"
      spread={110}
      style={{
        fontFamily: "Josefin Sans, system-ui, sans-serif",
        fontSize: 13.5,
        fontWeight: "500",
        letterSpacing: 0.6,
        textAlign: "center",
      }}
    />
  );
});

export const SleepyByeBlocker: React.FC<SleepyByeBlockerProps> = ({
  chatId,
  visible = false,
  blockedUntil,
  quote,
  targetUsername = "sleepyhead",
  currentUserId = "",
  currentUserName = "Me",
  notes,
  partnerTypingName = null,
  partnerTypingMode = null,
  auroraPulseKey = 0,
  onSendNote,
  onNoteTyping,
  onUnlocked,
}) => {
  const { width } = useWindowDimensions();
  const [isActive, setIsActive] = useState(false);
  const [activeExpiresAt, setActiveExpiresAt] = useState<number>(0);
  const [activeQuote, setActiveQuote] = useState<string>("");
  const [fadeAnim] = useState(new Animated.Value(0));

  // Seamless aurora-overlay typing state (strictly 1 message + 1 reply)
  const [isComposing, setIsComposing] = useState(false);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isPulsing, setIsPulsing] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const typingIdleTimerRef = useRef<any>(null);
  const pulseTimerRef = useRef<any>(null);
  const lastPulseKeyRef = useRef(0);

  const onUnlockedRef = useRef(onUnlocked);
  onUnlockedRef.current = onUnlocked;

  const firstNote = notes?.firstNote || null;
  const replyNote = notes?.replyNote || null;

  const canSendFirst = !!onSendNote && !firstNote;
  const canSendReply =
    !!onSendNote &&
    !!firstNote &&
    !replyNote &&
    !!currentUserId &&
    firstNote.senderId !== currentUserId;
  const activeMode: "first" | "reply" | null = canSendFirst ? "first" : canSendReply ? "reply" : null;

  // Trigger a soft, casual glow swell + light haptic when partner sends a note/reply
  useEffect(() => {
    if (!auroraPulseKey || auroraPulseKey === lastPulseKeyRef.current) return;
    lastPulseKeyRef.current = auroraPulseKey;
    setIsPulsing(true);
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate([32, 55, 24]);
      }
    } catch {}
    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => setIsPulsing(false), 3000);
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, [auroraPulseKey]);

  // If composing mode gets superseded (e.g. partner sent first right as we tapped), exit cleanly
  useEffect(() => {
    if (isComposing && !activeMode) {
      setIsComposing(false);
      setDraft("");
    }
  }, [isComposing, activeMode]);

  // Restore or synchronize active block state from local storage or props
  useEffect(() => {
    if (!chatId) return;

    const checkState = async () => {
      let candidateExp = 0;
      let candidateQuote = quote || "";

      if (blockedUntil) {
        const propExp = new Date(blockedUntil).getTime();
        if (propExp > Date.now()) {
          candidateExp = propExp;
        }
      }

      if (!candidateExp && blockedUntil === undefined) {
        try {
          let raw: string | null = null;
          if (Platform.OS === "web" && typeof window !== "undefined") {
            raw = window.localStorage.getItem(STORAGE_BLOCK_KEY(chatId));
          }
          if (!raw) {
            raw = await AsyncStorage.getItem(STORAGE_BLOCK_KEY(chatId));
          }
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.blockedUntil && new Date(parsed.blockedUntil).getTime() > Date.now()) {
              candidateExp = new Date(parsed.blockedUntil).getTime();
              candidateQuote = parsed.quote || candidateQuote;
            } else {
              if (Platform.OS === "web" && typeof window !== "undefined") {
                window.localStorage.removeItem(STORAGE_BLOCK_KEY(chatId));
              }
              await AsyncStorage.removeItem(STORAGE_BLOCK_KEY(chatId));
            }
          }
        } catch {}
      }

      if (candidateExp > Date.now() && (visible || visible === undefined)) {
        const safeName = targetUsername?.trim() || "sleepyhead";
        let q = candidateQuote;
        if (q && q.includes("[username]")) {
          q = q.replace(/\[username\]/g, safeName);
        } else if (!q || (safeName !== "sleepyhead" && !q.includes(safeName))) {
          q = getDailyByeQuote(safeName);
        }
        setActiveExpiresAt(candidateExp);
        setActiveQuote(q);
        setIsActive(true);

        const record = { blockedUntil: new Date(candidateExp).toISOString(), quote: q };
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.localStorage.setItem(STORAGE_BLOCK_KEY(chatId), JSON.stringify(record));
        }
        await AsyncStorage.setItem(STORAGE_BLOCK_KEY(chatId), JSON.stringify(record));

        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: Platform.OS !== "web",
        }).start();
      } else {
        setIsActive((wasActive) => {
          if (wasActive) {
            Animated.timing(fadeAnim, {
              toValue: 0,
              duration: 600,
              useNativeDriver: Platform.OS !== "web",
            }).start(() => setIsActive(false));
            return true;
          }
          return false;
        });
      }
    };

    checkState();
  }, [chatId, visible, blockedUntil, quote, targetUsername, fadeAnim]);

  const handleDismiss = useCallback(async () => {
    try {
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.localStorage.removeItem(STORAGE_BLOCK_KEY(chatId));
      }
      await AsyncStorage.removeItem(STORAGE_BLOCK_KEY(chatId));
    } catch {}

    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 600,
      useNativeDriver: Platform.OS !== "web",
    }).start(() => {
      setIsActive(false);
      onUnlockedRef.current?.();
    });
  }, [chatId, fadeAnim]);

  const emitTyping = useCallback(
    (isTyping: boolean) => {
      if (!activeMode || !onNoteTyping) return;
      onNoteTyping(isTyping, activeMode);
    },
    [activeMode, onNoteTyping]
  );

  const handleDraftChange = useCallback(
    (text: string) => {
      setDraft(text);
      if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
      if (text.trim().length > 0) {
        emitTyping(true);
        typingIdleTimerRef.current = setTimeout(() => {
          emitTyping(false);
        }, 3200);
      } else {
        emitTyping(false);
      }
    },
    [emitTyping]
  );

  const handleSubmit = useCallback(async () => {
    const clean = draft.trim();
    if (!clean || !activeMode || !onSendNote || isSending) return;
    if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
    emitTyping(false);
    setIsSending(true);
    try {
      await onSendNote(clean, activeMode, activeMode === "reply" ? firstNote : null);
      setDraft("");
      setIsComposing(false);
    } catch (err) {
      console.warn("Sleepy bye note send failed:", err);
    } finally {
      setIsSending(false);
    }
  }, [draft, activeMode, onSendNote, isSending, emitTyping, firstNote]);

  const startComposing = useCallback(() => {
    if (!activeMode) return;
    setIsComposing(true);
    emitTyping(true);
    if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
    typingIdleTimerRef.current = setTimeout(() => emitTyping(false), 3200);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
  }, [activeMode, emitTyping]);

  // Inject Web keyframes for richer, more active multi-color twilight aurora + shimmering dots
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const old1 = document.getElementById("sleepy-twilight-keyframes");
      if (old1) old1.remove();
      const old2 = document.getElementById("sleepy-ambient-mesh-keyframes");
      if (old2) old2.remove();

      const styleId = "sleepy-aurora-v2-keyframes";
      if (!document.getElementById(styleId)) {
        const style = document.createElement("style");
        style.id = styleId;
        style.innerHTML = `
          @keyframes sleepyOrbDrift1 {
            0%   { transform: translate3d(-14%, -10%, 0) scale(1.0); opacity: 0.78; }
            33%  { transform: translate3d(24%, 16%, 0) scale(1.22); opacity: 0.96; }
            66%  { transform: translate3d(-4%, 26%, 0) scale(0.95); opacity: 0.72; }
            100% { transform: translate3d(-14%, -10%, 0) scale(1.0); opacity: 0.78; }
          }
          @keyframes sleepyOrbDrift2 {
            0%   { transform: translate3d(18%, -8%, 0) scale(1.1); opacity: 0.70; }
            35%  { transform: translate3d(-22%, 12%, 0) scale(0.94); opacity: 0.92; }
            70%  { transform: translate3d(8%, -18%, 0) scale(1.24); opacity: 0.80; }
            100% { transform: translate3d(18%, -8%, 0) scale(1.1); opacity: 0.70; }
          }
          @keyframes sleepyOrbDrift3 {
            0%   { transform: translate3d(0%, 22%, 0) scale(1.14); opacity: 0.74; }
            40%  { transform: translate3d(-22%, -10%, 0) scale(1.28); opacity: 0.94; }
            75%  { transform: translate3d(18%, 12%, 0) scale(1.0); opacity: 0.66; }
            100% { transform: translate3d(0%, 22%, 0) scale(1.14); opacity: 0.74; }
          }
          @keyframes sleepyOrbDrift4 {
            0%   { transform: translate3d(10%, 10%, 0) scale(0.92); opacity: 0.48; }
            50%  { transform: translate3d(-14%, -14%, 0) scale(1.20); opacity: 0.74; }
            100% { transform: translate3d(10%, 10%, 0) scale(0.92); opacity: 0.48; }
          }
          @keyframes sleepyOrbDrift5 {
            0%   { transform: translate3d(-16%, 16%, 0) scale(1.06); opacity: 0.58; }
            45%  { transform: translate3d(18%, -16%, 0) scale(1.24); opacity: 0.86; }
            100% { transform: translate3d(-16%, 16%, 0) scale(1.06); opacity: 0.58; }
          }
          @keyframes sleepyOrbDrift6 {
            0%   { transform: translate3d(-24%, 4%, 0) scale(0.96); opacity: 0.34; }
            50%  { transform: translate3d(20%, -12%, 0) scale(1.22); opacity: 0.58; }
            100% { transform: translate3d(-24%, 4%, 0) scale(0.96); opacity: 0.34; }
          }
          @keyframes sleepyOrbDrift7 {
            0%   { transform: translate3d(16%, 18%, 0) scale(1.04); opacity: 0.40; }
            42%  { transform: translate3d(-12%, -16%, 0) scale(1.18); opacity: 0.62; }
            100% { transform: translate3d(16%, 18%, 0) scale(1.04); opacity: 0.40; }
          }
          @keyframes sleepyAuroraSwell {
            0%   { filter: brightness(1) saturate(1); }
            45%  { filter: brightness(1.22) saturate(1.18); }
            100% { filter: brightness(1) saturate(1); }
          }
          @keyframes sleepyDotShimmer {
            0%, 100% { opacity: 0.25; transform: translateY(0px) scale(0.85); }
            50%      { opacity: 0.96; transform: translateY(-2.5px) scale(1.1); }
          }
          .sleepy-ambient-bg {
            position: absolute;
            inset: 0;
            overflow: hidden;
            pointer-events: none;
            contain: strict;
            background:
              radial-gradient(ellipse at 50% 50%, rgba(56, 28, 94, 0.58) 0%, rgba(14, 10, 28, 0.92) 66%, #060609 100%);
            transition: filter 0.6s ease;
          }
          .sleepy-ambient-bg.aurora-pulse {
            animation: sleepyAuroraSwell 3s ease-in-out 1;
          }
          .sleepy-orb {
            position: absolute;
            border-radius: 50%;
            pointer-events: none;
            mix-blend-mode: screen;
            will-change: transform, opacity;
            backface-visibility: hidden;
          }
          .sleepy-orb-1 {
            width: 82vmax; height: 82vmax; top: -18vmax; left: -14vmax;
            background: radial-gradient(circle, rgba(106, 64, 201, 0.62) 0%, rgba(106, 64, 201, 0.30) 32%, rgba(106, 64, 201, 0.08) 58%, transparent 74%);
            animation: sleepyOrbDrift1 12s ease-in-out infinite;
          }
          .sleepy-orb-2 {
            width: 78vmax; height: 78vmax; top: -12vmax; right: -16vmax;
            background: radial-gradient(circle, rgba(201, 65, 143, 0.54) 0%, rgba(201, 65, 143, 0.25) 34%, rgba(201, 65, 143, 0.06) 60%, transparent 76%);
            animation: sleepyOrbDrift2 15s ease-in-out infinite;
          }
          .sleepy-orb-3 {
            width: 90vmax; height: 90vmax; bottom: -26vmax; left: 4%;
            background: radial-gradient(circle, rgba(75, 44, 168, 0.66) 0%, rgba(75, 44, 168, 0.32) 34%, rgba(75, 44, 168, 0.08) 58%, transparent 74%);
            animation: sleepyOrbDrift3 18s ease-in-out infinite;
          }
          .sleepy-orb-4 {
            width: 68vmax; height: 68vmax; top: 50%; left: 50%; margin-top: -34vmax; margin-left: -34vmax;
            background: radial-gradient(circle, rgba(224, 122, 160, 0.48) 0%, rgba(224, 122, 160, 0.22) 32%, rgba(224, 122, 160, 0.05) 56%, transparent 72%);
            animation: sleepyOrbDrift4 13s ease-in-out infinite;
          }
          .sleepy-orb-5 {
            width: 76vmax; height: 76vmax; bottom: -20vmax; right: -14vmax;
            background: radial-gradient(circle, rgba(139, 92, 246, 0.56) 0%, rgba(139, 92, 246, 0.24) 35%, rgba(139, 92, 246, 0.06) 60%, transparent 76%);
            animation: sleepyOrbDrift5 17s ease-in-out infinite;
          }
          .sleepy-orb-6 {
            width: 70vmax; height: 70vmax; top: 8%; left: -18vmax;
            background: radial-gradient(circle, rgba(45, 212, 191, 0.36) 0%, rgba(56, 189, 248, 0.16) 34%, rgba(56, 189, 248, 0.04) 58%, transparent 74%);
            animation: sleepyOrbDrift6 16s ease-in-out infinite;
          }
          .sleepy-orb-7 {
            width: 64vmax; height: 64vmax; bottom: -8vmax; right: 12%;
            background: radial-gradient(circle, rgba(244, 114, 182, 0.42) 0%, rgba(192, 132, 252, 0.18) 36%, rgba(192, 132, 252, 0.04) 60%, transparent 74%);
            animation: sleepyOrbDrift7 11s ease-in-out infinite;
          }
          .sleepy-ambient-vignette {
            position: absolute;
            inset: 0;
            pointer-events: none;
            background: radial-gradient(ellipse at 50% 50%, rgba(6, 6, 9, 0.0) 20%, rgba(6, 6, 9, 0.24) 70%, rgba(6, 6, 9, 0.64) 100%);
          }
          .sleepy-typing-dots {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            margin-left: 6px;
            height: 12px;
          }
          .sleepy-typing-dots span {
            width: 4.5px;
            height: 4.5px;
            border-radius: 50%;
            background: linear-gradient(135deg, #ffffff 0%, #f5d0fe 60%, #99f6e4 100%);
            box-shadow: 0 0 8px rgba(245, 208, 254, 0.55);
            animation: sleepyDotShimmer 1.3s ease-in-out infinite;
          }
          .sleepy-typing-dots span:nth-child(2) { animation-delay: 0.18s; }
          .sleepy-typing-dots span:nth-child(3) { animation-delay: 0.36s; }
          @media (prefers-reduced-motion: reduce) {
            .sleepy-orb, .sleepy-typing-dots span, .sleepy-ambient-bg.aurora-pulse {
              animation: none !important;
            }
          }
        `;
        document.head.appendChild(style);
      }
    }
  }, []);

  if (!isActive) return null;

  const isMobile = width < 600;
  const showFirstTyping = !!partnerTypingName && partnerTypingMode === "first" && !firstNote;
  const showReplyTyping = !!partnerTypingName && partnerTypingMode === "reply" && !!firstNote && !replyNote;

  return (
    <Animated.View
      pointerEvents="auto"
      style={[
        {
          position: Platform.OS === "web" ? ("fixed" as any) : "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          width: "100%",
          height: "100%",
          zIndex: 999999,
          backgroundColor: "#060609",
          justifyContent: "center",
          alignItems: "center",
          overflow: "hidden",
          opacity: fadeAnim,
        },
      ]}
    >
      {/* Living multi-color Apple Music–style twilight aurora */}
      {Platform.OS === "web" ? (
        <div
          className={`sleepy-ambient-bg${isPulsing ? " aurora-pulse" : ""}`}
          aria-hidden="true"
        >
          <div className="sleepy-orb sleepy-orb-1" />
          <div className="sleepy-orb sleepy-orb-2" />
          <div className="sleepy-orb sleepy-orb-3" />
          <div className="sleepy-orb sleepy-orb-4" />
          <div className="sleepy-orb sleepy-orb-5" />
          <div className="sleepy-orb sleepy-orb-6" />
          <div className="sleepy-orb sleepy-orb-7" />
          <div className="sleepy-ambient-vignette" />
        </div>
      ) : (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(18, 12, 34, 0.96)" }]}
        />
      )}

      {/* Optical Center Container */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={[
          styles.quoteWrapper,
          { maxWidth: isMobile ? "88%" : 640, width: "100%", paddingHorizontal: isMobile ? 16 : 28 },
        ]}
      >
        <BlurRevealShimmerText
          text={activeQuote}
          letterDelay={22}
          revealDuration={1.0}
          shimmerDelay={400}
          shimmerFadeIn={700}
          shimmerDuration={5}
          style={{
            fontFamily: "Josefin Sans, system-ui, sans-serif",
            fontSize: isMobile ? 18 : 22,
            fontWeight: "400",
            color: "rgba(255, 255, 255, 0.95)",
            textAlign: "center",
            letterSpacing: 0.2,
            lineHeight: isMobile ? "30px" : "38px",
            textShadow: "0 2px 20px rgba(180, 130, 255, 0.30)",
          }}
        />

        {/* Partner shimmering typing indicator before first note */}
        {showFirstTyping && (
          <View style={styles.noteSection}>
            <ShimmerTypingIndicator
              label={`Oh, ${partnerTypingName} has something to say`}
              isMobile={isMobile}
            />
          </View>
        )}

        {/* Revealed "one more thing..." note + optional reply */}
        {firstNote && (
          <View style={styles.noteSection}>
            <Text style={[styles.noteCaption, { fontSize: isMobile ? 12.5 : 13.5 }]}>
              Oh, {firstNote.senderName} has something to say...
            </Text>

            <View style={{ marginTop: 6, width: "100%" }}>
              <BlurRevealShimmerText
                key={`first-${firstNote.createdAt}`}
                text={`${firstNote.senderName}: ${firstNote.text}`}
                letterDelay={18}
                revealDuration={0.85}
                shimmerDelay={300}
                shimmerFadeIn={600}
                shimmerDuration={5.2}
                shimmerGradient="linear-gradient(100deg, rgba(255,255,255,0.68) 25%, #ffffff 46%, #fbcfe8 54%, #a5f3fc 62%, rgba(255,255,255,0.68) 80%)"
                style={{
                  fontFamily: "Josefin Sans, system-ui, sans-serif",
                  fontSize: isMobile ? 15.5 : 17.5,
                  fontWeight: "400",
                  color: "rgba(255, 255, 255, 0.94)",
                  textAlign: "center",
                  lineHeight: isMobile ? "24px" : "28px",
                  textShadow: "0 2px 16px rgba(192, 132, 252, 0.32)",
                }}
              />
            </View>

            {/* Receiver shimmering typing indicator while replying */}
            {showReplyTyping && (
              <View style={{ marginTop: 14 }}>
                <ShimmerTypingIndicator
                  label={`${partnerTypingName} is replying`}
                  isMobile={isMobile}
                />
              </View>
            )}

            {/* Revealed single reply */}
            {replyNote && (
              <View style={{ marginTop: 12, width: "100%" }}>
                <BlurRevealShimmerText
                  key={`reply-${replyNote.createdAt}`}
                  text={`reply · ${replyNote.senderName}: ${replyNote.text}`}
                  letterDelay={18}
                  revealDuration={0.85}
                  shimmerDelay={300}
                  shimmerFadeIn={600}
                  shimmerDuration={5.2}
                  shimmerGradient="linear-gradient(100deg, rgba(255,255,255,0.68) 25%, #ffffff 46%, #bae6fd 54%, #f5d0fe 62%, rgba(255,255,255,0.68) 80%)"
                  style={{
                    fontFamily: "Josefin Sans, system-ui, sans-serif",
                    fontSize: isMobile ? 14.5 : 16.5,
                    fontWeight: "400",
                    color: "rgba(255, 255, 255, 0.88)",
                    textAlign: "center",
                    lineHeight: isMobile ? "22px" : "26px",
                    textShadow: "0 2px 14px rgba(56, 189, 248, 0.25)",
                  }}
                />
              </View>
            )}
          </View>
        )}
      </KeyboardAvoidingView>

      {/* Bottom area: invisible aurora typing input / whisper trigger + countdown */}
      <View style={styles.bottomArea}>
        {activeMode && (
          <View style={[styles.composerSlot, { maxWidth: isMobile ? "88%" : 520 }]}>
            {isComposing ? (
              <View style={styles.invisibleInputRow}>
                <TextInput
                  ref={inputRef}
                  value={draft}
                  onChangeText={handleDraftChange}
                  onSubmitEditing={handleSubmit}
                  onBlur={() => {
                    if (!draft.trim()) {
                      emitTyping(false);
                      setIsComposing(false);
                    }
                  }}
                  placeholder={activeMode === "reply" ? `reply to ${firstNote?.senderName || "them"}...` : "say one more thing..."}
                  placeholderTextColor="rgba(255, 255, 255, 0.42)"
                  maxLength={220}
                  autoFocus
                  returnKeyType="send"
                  editable={!isSending}
                  style={[
                    styles.invisibleInput,
                    Platform.OS === "web"
                      ? ({
                          outlineStyle: "none",
                          caretColor: "#ffffff",
                          textShadow: "0 1px 14px rgba(255, 255, 255, 0.28)",
                        } as any)
                      : null,
                  ]}
                  onKeyPress={(e: any) => {
                    if (Platform.OS === "web" && e?.nativeEvent?.key === "Escape") {
                      emitTyping(false);
                      setDraft("");
                      setIsComposing(false);
                    }
                  }}
                />
                {draft.trim().length > 0 && (
                  <TouchableOpacity
                    onPress={handleSubmit}
                    disabled={isSending}
                    activeOpacity={0.7}
                    style={[
                      styles.softSendBtn,
                      Platform.OS === "web"
                        ? ({
                            backdropFilter: "blur(10px)",
                            WebkitBackdropFilter: "blur(10px)",
                            cursor: "pointer",
                          } as any)
                        : null,
                    ]}
                    accessibilityLabel="Send final note"
                  >
                    <ArrowUp size={15} color="#ffffff" strokeWidth={2.2} />
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <TouchableOpacity
                onPress={startComposing}
                activeOpacity={0.72}
                style={[styles.triggerBtn, Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null]}
              >
                <Text style={styles.triggerText}>
                  {activeMode === "reply" ? `reply: ${currentUserName}` : "say one more thing..."}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        <ShimmeringCountdown expiresAtMs={activeExpiresAt} onComplete={handleDismiss} />
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  quoteWrapper: {
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    marginTop: -34,
  },
  noteSection: {
    marginTop: 26,
    width: "100%",
    alignItems: "center",
  },
  noteCaption: {
    fontFamily: "Josefin Sans, system-ui, sans-serif",
    color: "rgba(255, 255, 255, 0.56)",
    fontStyle: "italic",
    letterSpacing: 0.4,
    textAlign: "center",
  },
  typingWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  bottomArea: {
    position: "absolute",
    bottom: 28,
    left: 0,
    right: 0,
    alignItems: "center",
    gap: 12,
    zIndex: 3,
  },
  composerSlot: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 36,
  },
  triggerBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  triggerText: {
    fontFamily: "Josefin Sans, system-ui, sans-serif",
    fontSize: 13.5,
    fontWeight: "400",
    letterSpacing: 0.5,
    color: "rgba(255, 255, 255, 0.48)",
    ...(Platform.OS === "web"
      ? ({ textShadow: "0 1px 12px rgba(200, 170, 255, 0.25)" } as any)
      : {}),
  },
  invisibleInputRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    maxWidth: 420,
    paddingHorizontal: 12,
    gap: 8,
  },
  invisibleInput: {
    flex: 1,
    color: "rgba(255, 255, 255, 0.94)",
    fontFamily: "Josefin Sans, system-ui, sans-serif",
    fontSize: 15,
    fontWeight: "400",
    letterSpacing: 0.3,
    textAlign: "center",
    paddingVertical: 6,
    paddingHorizontal: 4,
    backgroundColor: "transparent",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.22)",
  },
  softSendBtn: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.28)",
  },
});

export default SleepyByeBlocker;
