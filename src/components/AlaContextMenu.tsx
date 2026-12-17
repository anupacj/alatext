import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Animated,
  Easing,
} from "react-native";
import { BlurView } from "expo-blur";
import {
  RotateCw,
  Lock,
  Maximize2,
  Minimize2,
  MessageSquare,
  Palette,
  ChevronLeft,
  ChevronRight,
  Reply,
  Pin,
  Copy,
  Edit2,
  Trash2,
  User,
  Bell,
  Check,
  Heart,
  FileText,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useAlaPin } from "../context/AlaPinContext";
import { isFullscreenActive, tryEnterFullscreen, exitFullscreen } from "../lib/fullscreen";

const THEME_LIST = [
  { id: "dark", label: "Dark" },
  { id: "black", label: "AMOLED" },
  { id: "light", label: "Light" },
  { id: "pink", label: "Pink" },
  { id: "hacker", label: "Hacker" },
];

export default function AlaContextMenu() {
  const { theme, setTheme } = useTheme();
  const { isPinEnabled, realPin, lockNow } = useAlaPin();
  const router = useRouter();
  const isAmoled = theme.id === "black";

  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [menuType, setMenuType] = useState<"app" | "message">("app");
  const [msgData, setMsgData] = useState<any>(null);
  const [isGroupMsg, setIsGroupMsg] = useState(false);
  const [copied, setCopied] = useState(false);

  const opacityAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(-10)).current;
  const scaleAnim = useRef(new Animated.Value(0.96)).current;

  const triggerAnimation = (posX: number, posY: number) => {
    const screenW = typeof window !== "undefined" ? window.innerWidth : 360;
    const screenH = typeof window !== "undefined" ? window.innerHeight : 640;
    const cardW = 220;
    const cardH = 320;

    if (posX + cardW > screenW - 12) posX = screenW - cardW - 12;
    if (posY + cardH > screenH - 12) posY = screenH - cardH - 12;

    setPos({ x: Math.max(12, posX), y: Math.max(12, posY) });
    setVisible(true);

    opacityAnim.setValue(0);
    slideAnim.setValue(-12);
    scaleAnim.setValue(0.95);

    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
        easing: Easing.out(Easing.quad),
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
        easing: Easing.out(Easing.back(1.2)),
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
        easing: Easing.out(Easing.quad),
      }),
    ]).start();
  };

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;

    let lastMenuOpenTime = 0;

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

      // Guard: If custom message menu was triggered in the last 650ms, do not override
      if (Date.now() - lastMenuOpenTime < 650) {
        return;
      }

      const msgTarget = (e.target as HTMLElement)?.closest?.("[data-msg-id], [data-msgid]");
      if (msgTarget) {
        const msgId =
          msgTarget.getAttribute("data-msg-id") ||
          msgTarget.getAttribute("data-msgid") ||
          (msgTarget as any)?.dataset?.msgId ||
          (msgTarget as any)?.dataset?.msgid;
        if (msgId) {
          lastMenuOpenTime = Date.now();
          window.dispatchEvent(
            new CustomEvent("resolve_and_open_msg_context_menu", {
              detail: { x: e.clientX, y: e.clientY, msgId },
            })
          );
          return;
        }
      }

      // Pressing/right-clicking outside any message bubble opens the app context menu
      lastMenuOpenTime = Date.now();
      setMenuType("app");
      setMsgData(null);
      setIsGroupMsg(false);
      triggerAnimation(e.clientX, e.clientY);
    };

    // Mobile touch long-press fallback for free background space outside message bubbles
    let bgLongPressTimer: any = null;
    let bgStartX = 0;
    let bgStartY = 0;

    const handleBgTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        if (bgLongPressTimer) { clearTimeout(bgLongPressTimer); bgLongPressTimer = null; }
        return;
      }
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest?.("[data-msg-id], [data-msgid], input, textarea, button, [role='button'], [data-ala-context-menu]")) {
        return;
      }
      const t = e.touches[0];
      bgStartX = t.clientX;
      bgStartY = t.clientY;
      if (bgLongPressTimer) clearTimeout(bgLongPressTimer);
      bgLongPressTimer = setTimeout(() => {
        bgLongPressTimer = null;
        if (Date.now() - lastMenuOpenTime < 650) return;
        lastMenuOpenTime = Date.now();
        try {
          if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(20);
        } catch {}
        setMenuType("app");
        setMsgData(null);
        setIsGroupMsg(false);
        triggerAnimation(bgStartX, bgStartY);
      }, 480);
    };

    const handleBgTouchMove = (e: TouchEvent) => {
      if (!bgLongPressTimer || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (Math.hypot(t.clientX - bgStartX, t.clientY - bgStartY) > 8) {
        clearTimeout(bgLongPressTimer);
        bgLongPressTimer = null;
      }
    };

    const handleBgTouchEnd = () => {
      if (bgLongPressTimer) {
        clearTimeout(bgLongPressTimer);
        bgLongPressTimer = null;
      }
    };

    const handleCustomMenu = (e: any) => {
      lastMenuOpenTime = Date.now();
      const { x, y, type, item, isGroup } = e.detail || {};
      setMenuType(type || "app");
      setMsgData(item || null);
      setIsGroupMsg(!!isGroup);
      triggerAnimation(x || 100, y || 100);
    };

    const handleClickOutside = (e?: any) => {
      // Guard: Ignore synthetic release clicks within 450ms of opening
      if (Date.now() - lastMenuOpenTime < 450) {
        return;
      }
      setVisible(false);
    };

    const handleScrollOutside = () => {
      // Guard: Ignore initial inertia scroll bounces within 500ms of opening
      if (Date.now() - lastMenuOpenTime < 500) {
        return;
      }
      setVisible(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setVisible(false);
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(isFullscreenActive());
    };

    window.addEventListener("contextmenu", handleContextMenu, { capture: true });
    window.addEventListener("touchstart", handleBgTouchStart, { passive: true });
    window.addEventListener("touchmove", handleBgTouchMove, { passive: true });
    window.addEventListener("touchend", handleBgTouchEnd, { passive: true });
    window.addEventListener("touchcancel", handleBgTouchEnd, { passive: true });
    window.addEventListener("open_ala_context_menu" as any, handleCustomMenu);
    window.addEventListener("click", handleClickOutside);
    window.addEventListener("scroll", handleScrollOutside, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);

    return () => {
      if (bgLongPressTimer) clearTimeout(bgLongPressTimer);
      window.removeEventListener("contextmenu", handleContextMenu, { capture: true } as any);
      window.removeEventListener("touchstart", handleBgTouchStart);
      window.removeEventListener("touchmove", handleBgTouchMove);
      window.removeEventListener("touchend", handleBgTouchEnd);
      window.removeEventListener("touchcancel", handleBgTouchEnd);
      window.removeEventListener("open_ala_context_menu" as any, handleCustomMenu);
      window.removeEventListener("click", handleClickOutside);
      window.removeEventListener("scroll", handleScrollOutside);
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
    };
  }, []);

  if (!visible || Platform.OS !== "web") return null;

  const currentThemeIdx = THEME_LIST.findIndex((t) => t.id === theme.id);

  const handleNextTheme = (dir: "next" | "prev") => {
    let newIdx = dir === "next" ? currentThemeIdx + 1 : currentThemeIdx - 1;
    if (newIdx >= THEME_LIST.length) newIdx = 0;
    if (newIdx < 0) newIdx = THEME_LIST.length - 1;
    setTheme(THEME_LIST[newIdx].id);
  };

  const handleRefresh = () => {
    setVisible(false);
    if (typeof window !== "undefined") window.location.reload();
  };

  const handleLock = () => {
    setVisible(false);
    lockNow();
  };

  const toggleFullscreen = () => {
    setVisible(false);
    try {
      if (!isFullscreenActive()) {
        tryEnterFullscreen(true);
      } else {
        exitFullscreen();
      }
    } catch (e) {
      console.error("Fullscreen toggle error:", e);
    }
  };

  const handleGoHome = () => {
    setVisible(false);
    router.push("/");
  };

  const handleCopyText = () => {
    if (msgData?.text && typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(msgData.text);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        setVisible(false);
      }, 800);
    } else {
      setVisible(false);
    }
  };

  const handleMsgAction = (actionType: string) => {
    setVisible(false);
    window.dispatchEvent(
      new CustomEvent("ala_message_action", {
        detail: { action: actionType, message: msgData },
      })
    );
  };

  return (
    <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setVisible(false)}>
      <Animated.View
        {...({ "data-ala-context-menu": "true" } as any)}
        style={[
          styles.menuCard,
          {
            top: pos.y,
            left: pos.x,
            opacity: opacityAnim,
            transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
            backgroundColor: isAmoled
              ? "rgba(10,10,12,0.92)"
              : theme.id === "light" || theme.id === "pink"
              ? "rgba(255,255,255,0.92)"
              : "rgba(24,25,28,0.90)",
            borderColor: isAmoled
              ? "rgba(255,255,255,0.18)"
              : theme.id === "light"
              ? "rgba(0,0,0,0.1)"
              : "rgba(255,255,255,0.14)",
            overflow: "hidden",
          },
        ]}
      >
        <BlurView
          blurMethod="dimezisBlurView"
          experimentalBlurMethod="dimezisBlurView"
          blurReductionFactor={4}
          intensity={(Platform.OS as string) === "android" ? 50 : 30}
          tint="dark"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        {menuType === "message" && msgData ? (
          <>
            {/* Message Action Header */}
            <View style={{ paddingHorizontal: 10, paddingVertical: 4, marginBottom: 4 }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: theme.accent, textTransform: "uppercase" }} numberOfLines={1}>
                {msgData.isMe ? "Your Message" : msgData.sender}
              </Text>
            </View>

            {/* Reply */}
            <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("reply")} activeOpacity={0.7}>
              <Reply size={15} color={theme.accent} style={{ marginRight: 10 }} />
              <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Reply</Text>
            </TouchableOpacity>

            {/* Pin / Unpin */}
            <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("pin")} activeOpacity={0.7}>
              <Pin size={15} color={theme.textMuted} style={{ marginRight: 10 }} />
              <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Pin Message</Text>
            </TouchableOpacity>

            {/* Save to Memories (DMs only) */}
            {!isGroupMsg && (
              <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("save_memory")} activeOpacity={0.7}>
                <Heart size={15} color="#ec4899" style={{ marginRight: 10 }} />
                <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Save to Memories</Text>
              </TouchableOpacity>
            )}

            {/* Pin to Notes & Vault (DMs only) */}
            {!isGroupMsg && (
              <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("save_note")} activeOpacity={0.7}>
                <FileText size={15} color="#3b82f6" style={{ marginRight: 10 }} />
                <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Pin to Notes & Vault</Text>
              </TouchableOpacity>
            )}

            {/* Copy Text */}
            <TouchableOpacity style={styles.menuItem} onPress={handleCopyText} activeOpacity={0.7}>
              {copied ? (
                <Check size={15} color="#22c55e" style={{ marginRight: 10 }} />
              ) : (
                <Copy size={15} color={theme.textMuted} style={{ marginRight: 10 }} />
              )}
              <Text style={[styles.menuText, { color: copied ? "#22c55e" : isAmoled ? "#fff" : theme.text }]}>
                {copied ? "Copied!" : "Copy Text"}
              </Text>
            </TouchableOpacity>

            {msgData.isMe ? (
              <>
                {/* Edit Message */}
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("edit")} activeOpacity={0.7}>
                  <Edit2 size={15} color={theme.textMuted} style={{ marginRight: 10 }} />
                  <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Edit Message</Text>
                </TouchableOpacity>

                {/* Delete Message */}
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("delete")} activeOpacity={0.7}>
                  <Trash2 size={15} color="#f43f5e" style={{ marginRight: 10 }} />
                  <Text style={[styles.menuText, { color: "#f43f5e", fontWeight: "600" }]}>Delete Message</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                {/* View Sender Profile */}
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("profile")} activeOpacity={0.7}>
                  <User size={15} color={theme.textMuted} style={{ marginRight: 10 }} />
                  <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>View Sender Info</Text>
                </TouchableOpacity>
              </>
            )}
          </>
        ) : (
          <>
            {/* Standard App Menu */}
            <TouchableOpacity style={styles.menuItem} onPress={handleRefresh} activeOpacity={0.7}>
              <RotateCw size={15} color={theme.accent} style={{ marginRight: 10 }} />
              <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Refresh Chat & Data</Text>
            </TouchableOpacity>

            {isPinEnabled && !!realPin && (
              <TouchableOpacity style={styles.menuItem} onPress={handleLock} activeOpacity={0.7}>
                <Lock size={15} color="#f43f5e" style={{ marginRight: 10 }} />
                <Text style={[styles.menuText, { color: "#f43f5e", fontWeight: "600" }]}>Lock App (AlaPin)</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.menuItem} onPress={toggleFullscreen} activeOpacity={0.7}>
              {isFullscreen ? (
                <Minimize2 size={15} color={theme.accent} style={{ marginRight: 10 }} />
              ) : (
                <Maximize2 size={15} color={theme.textMuted} style={{ marginRight: 10 }} />
              )}
              <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>
                {isFullscreen ? "Exit Fullscreen" : "Fullscreen Mode"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuItem} onPress={handleGoHome} activeOpacity={0.7}>
              <MessageSquare size={15} color={theme.textMuted} style={{ marginRight: 10 }} />
              <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Go to Home</Text>
            </TouchableOpacity>

            <View style={[styles.divider, { backgroundColor: isAmoled ? "#333" : "rgba(255,255,255,0.08)" }]} />

            {/* Minimalist Theme Selector */}
            <View style={styles.themeRow}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Palette size={14} color={theme.accent} style={{ marginRight: 6 }} />
                <Text style={[styles.themeLabel, { color: isAmoled ? "#aaa" : theme.textMuted }]}>Theme</Text>
              </View>
              <View style={styles.themeSelector}>
                <TouchableOpacity onPress={() => handleNextTheme("prev")} style={styles.arrowBtn} activeOpacity={0.7}>
                  <ChevronLeft size={14} color={isAmoled ? "#fff" : theme.text} />
                </TouchableOpacity>
                <Text style={[styles.themeValueText, { color: theme.accent }]}>
                  {THEME_LIST[currentThemeIdx >= 0 ? currentThemeIdx : 0].label}
                </Text>
                <TouchableOpacity onPress={() => handleNextTheme("next")} style={styles.arrowBtn} activeOpacity={0.7}>
                  <ChevronRight size={14} color={isAmoled ? "#fff" : theme.text} />
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: (Platform.OS === "web" ? "fixed" : "absolute") as any,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99999,
    elevation: 100,
    ...(Platform.OS === "web" ? ({ touchAction: "none" } as any) : {}),
  },
  menuCard: {
    position: (Platform.OS === "web" ? "fixed" : "absolute") as any,
    width: 220,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderWidth: 1,
    zIndex: 100000,
    elevation: 101,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    backdropFilter: "blur(24px)",
  } as any,
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  menuText: {
    fontSize: 13,
    fontWeight: "500",
  },
  divider: {
    height: 1,
    marginVertical: 4,
    marginHorizontal: 6,
  },
  themeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  themeLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  themeSelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.06)",
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
  },
  arrowBtn: {
    padding: 2,
  },
  themeValueText: {
    fontSize: 12,
    fontWeight: "700",
    minWidth: 54,
    textAlign: "center",
  },
});
