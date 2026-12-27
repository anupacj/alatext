import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  Platform,
  Animated,
  useWindowDimensions,
  TouchableOpacity,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BlurRevealShimmerText } from "./BlurRevealShimmerText";
import { ShinyText } from "./ShinyText";
import { getDailyByeQuote } from "../lib/sleepyByeQuotes";

export interface SleepyByeBlockerProps {
  chatId: string;
  visible?: boolean;
  blockedUntil?: string | null;   // ISO timestamp from Supabase
  quote?: string | null;          // Quote from Supabase
  targetUsername?: string;
  onUnlocked?: () => void;
}

const STORAGE_BLOCK_KEY = (chatId: string) => `@sleepy_bye_block_${chatId}`;

// Isolated ticking countdown component so the parent quote NEVER re-renders every second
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
    <View style={styles.countdownContainer}>
      <ShinyText
        text={countdownText}
        speed={3}
        color="rgba(255, 255, 255, 0.72)"
        shineColor="#ffffff"
        spread={110}
        style={{
          fontFamily: "Josefin Sans, system-ui, sans-serif",
          fontSize: 14,
          fontWeight: "500",
          letterSpacing: 0.6,
          textAlign: "center",
        }}
      />
    </View>
  );
});

export const SleepyByeBlocker: React.FC<SleepyByeBlockerProps> = ({
  chatId,
  visible = false,
  blockedUntil,
  quote,
  targetUsername = "sleepyhead",
  onUnlocked,
}) => {
  const { width } = useWindowDimensions();
  const [isActive, setIsActive] = useState(false);
  const [activeExpiresAt, setActiveExpiresAt] = useState<number>(0);
  const [activeQuote, setActiveQuote] = useState<string>("");
  const [fadeAnim] = useState(new Animated.Value(0));

  const onUnlockedRef = useRef(onUnlocked);
  onUnlockedRef.current = onUnlocked;

  // Restore or synchronize active block state from local storage or props
  useEffect(() => {
    if (!chatId) return;

    const checkState = async () => {
      let candidateExp = 0;
      let candidateQuote = quote || "";

      // 1. Check passed prop from Supabase
      if (blockedUntil) {
        const propExp = new Date(blockedUntil).getTime();
        if (propExp > Date.now()) {
          candidateExp = propExp;
        }
      }

      // 2. Check local persistence ONLY IF blockedUntil prop was NOT provided (undefined)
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
              // Expired, remove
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

        // Sync local storage so exiting and returning ALWAYS remembers the block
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

  // Handle clean dismissal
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

  // Inject Web keyframes for Apple Music–style flowing ambient mesh glow
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const oldStyle = document.getElementById("sleepy-twilight-keyframes");
      if (oldStyle) oldStyle.remove();

      const styleId = "sleepy-ambient-mesh-keyframes";
      if (!document.getElementById(styleId)) {
        const style = document.createElement("style");
        style.id = styleId;
        style.innerHTML = `
          @keyframes sleepyOrbDrift1 {
            0%   { transform: translate3d(-12%, -10%, 0) scale(1); opacity: 0.72; }
            33%  { transform: translate3d(18%, 14%, 0) scale(1.18); opacity: 0.92; }
            66%  { transform: translate3d(-6%, 22%, 0) scale(0.96); opacity: 0.68; }
            100% { transform: translate3d(-12%, -10%, 0) scale(1); opacity: 0.72; }
          }
          @keyframes sleepyOrbDrift2 {
            0%   { transform: translate3d(16%, -6%, 0) scale(1.08); opacity: 0.65; }
            35%  { transform: translate3d(-18%, 8%, 0) scale(0.94); opacity: 0.88; }
            70%  { transform: translate3d(6%, -16%, 0) scale(1.22); opacity: 0.76; }
            100% { transform: translate3d(16%, -6%, 0) scale(1.08); opacity: 0.65; }
          }
          @keyframes sleepyOrbDrift3 {
            0%   { transform: translate3d(0%, 20%, 0) scale(1.12); opacity: 0.7; }
            40%  { transform: translate3d(-20%, -8%, 0) scale(1.26); opacity: 0.9; }
            75%  { transform: translate3d(16%, 10%, 0) scale(0.98); opacity: 0.62; }
            100% { transform: translate3d(0%, 20%, 0) scale(1.12); opacity: 0.7; }
          }
          @keyframes sleepyOrbDrift4 {
            0%   { transform: translate3d(8%, 10%, 0) scale(0.92); opacity: 0.42; }
            50%  { transform: translate3d(-10%, -12%, 0) scale(1.16); opacity: 0.68; }
            100% { transform: translate3d(8%, 10%, 0) scale(0.92); opacity: 0.42; }
          }
          @keyframes sleepyOrbDrift5 {
            0%   { transform: translate3d(-14%, 14%, 0) scale(1.05); opacity: 0.55; }
            45%  { transform: translate3d(14%, -14%, 0) scale(1.2); opacity: 0.82; }
            100% { transform: translate3d(-14%, 14%, 0) scale(1.05); opacity: 0.55; }
          }
          .sleepy-ambient-bg {
            position: absolute;
            inset: 0;
            overflow: hidden;
            pointer-events: none;
            contain: strict;
            background:
              radial-gradient(ellipse at 50% 50%, rgba(52, 26, 86, 0.55) 0%, rgba(16, 10, 28, 0.92) 65%, #07070a 100%);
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
            width: 82vmax;
            height: 82vmax;
            top: -16vmax;
            left: -12vmax;
            background: radial-gradient(circle, rgba(106, 64, 201, 0.58) 0%, rgba(106, 64, 201, 0.28) 32%, rgba(106, 64, 201, 0.08) 58%, transparent 74%);
            animation: sleepyOrbDrift1 19s ease-in-out infinite;
          }
          .sleepy-orb-2 {
            width: 78vmax;
            height: 78vmax;
            top: -10vmax;
            right: -14vmax;
            background: radial-gradient(circle, rgba(201, 65, 143, 0.50) 0%, rgba(201, 65, 143, 0.24) 34%, rgba(201, 65, 143, 0.06) 60%, transparent 76%);
            animation: sleepyOrbDrift2 23s ease-in-out infinite;
          }
          .sleepy-orb-3 {
            width: 90vmax;
            height: 90vmax;
            bottom: -24vmax;
            left: 5%;
            background: radial-gradient(circle, rgba(75, 44, 168, 0.62) 0%, rgba(75, 44, 168, 0.30) 34%, rgba(75, 44, 168, 0.08) 58%, transparent 74%);
            animation: sleepyOrbDrift3 27s ease-in-out infinite;
          }
          .sleepy-orb-4 {
            width: 66vmax;
            height: 66vmax;
            top: 50%;
            left: 50%;
            margin-top: -33vmax;
            margin-left: -33vmax;
            background: radial-gradient(circle, rgba(224, 122, 160, 0.44) 0%, rgba(224, 122, 160, 0.20) 32%, rgba(224, 122, 160, 0.05) 56%, transparent 72%);
            animation: sleepyOrbDrift4 21s ease-in-out infinite;
          }
          .sleepy-orb-5 {
            width: 76vmax;
            height: 76vmax;
            bottom: -18vmax;
            right: -12vmax;
            background: radial-gradient(circle, rgba(126, 80, 224, 0.52) 0%, rgba(126, 80, 224, 0.22) 35%, rgba(126, 80, 224, 0.06) 60%, transparent 76%);
            animation: sleepyOrbDrift5 31s ease-in-out infinite;
          }
          .sleepy-ambient-vignette {
            position: absolute;
            inset: 0;
            pointer-events: none;
            background: radial-gradient(ellipse at 50% 50%, rgba(7, 7, 10, 0.0) 18%, rgba(7, 7, 10, 0.28) 68%, rgba(7, 7, 10, 0.68) 100%);
          }
          @media (prefers-reduced-motion: reduce) {
            .sleepy-orb {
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
          backgroundColor: "#07070a",
          justifyContent: "center",
          alignItems: "center",
          overflow: "hidden",
          opacity: fadeAnim,
        },
      ]}
    >
      {/* Apple Music–style flowing ambient twilight glow */}
      {Platform.OS === "web" ? (
        <div className="sleepy-ambient-bg" aria-hidden="true">
          <div className="sleepy-orb sleepy-orb-1" />
          <div className="sleepy-orb sleepy-orb-2" />
          <div className="sleepy-orb sleepy-orb-3" />
          <div className="sleepy-orb sleepy-orb-4" />
          <div className="sleepy-orb sleepy-orb-5" />
          <div className="sleepy-ambient-vignette" />
        </div>
      ) : (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(18, 12, 34, 0.96)" },
          ]}
        />
      )}

      {/* Optical Center Container */}
      <View style={[styles.quoteWrapper, { maxWidth: isMobile ? "88%" : 640, width: "100%", paddingHorizontal: isMobile ? 16 : 28 }]}>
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
      </View>

      {/* Isolated Countdown Component: Never re-renders the quote above! */}
      <ShimmeringCountdown
        expiresAtMs={activeExpiresAt}
        onComplete={handleDismiss}
      />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  quoteWrapper: {
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    marginTop: -16, // optical center compensation
  },
  countdownContainer: {
    position: "absolute",
    bottom: 30,
    alignItems: "center",
    gap: 10,
    zIndex: 2,
  },
  dismissBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  dismissBtnText: {
    fontFamily: "Josefin Sans",
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.75)",
    fontWeight: "500",
  },
});

export default SleepyByeBlocker;
