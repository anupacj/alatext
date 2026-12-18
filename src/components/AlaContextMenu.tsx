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
  Image as ImageIcon,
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

  const triggerAnimation = (posX: number, posY: number, type: "app" | "message" = "app") => {
    const screenW = typeof window !== "undefined" ? window.innerWidth : 360;
    const screenH = typeof window !== "undefined" ? window.innerHeight : 640;
    const cardW = 228;
    const cardH = type === "message" ? 330 : 210;

    if (posX + cardW > screenW - 14) posX = screenW - cardW - 14;
    if (posY + cardH > screenH - 14) posY = screenH - cardH - 14;

    setPos({ x: Math.max(14, posX), y: Math.max(14, posY) });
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
      triggerAnimation(e.clientX, e.clientY, "app");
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
        triggerAnimation(bgStartX, bgStartY, "app");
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
      const resolvedType = type === "message" ? "message" : "app";
      setMenuType(resolvedType);
      setMsgData(item || null);
      setIsGroupMsg(!!isGroup);
      triggerAnimation(x || 100, y || 100, resolvedType);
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

  const handleCycleWallpaper = (dir: "next" | "prev") => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ala_cycle_wallpaper", { detail: { dir } }));
    }
    closeMenu();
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
              ? "rgba(10, 10, 14, 0.68)"
              : theme.id === "light" || theme.id === "pink"
              ? "rgba(255, 255, 255, 0.74)"
              : "rgba(22, 22, 28, 0.62)",
            borderColor: isAmoled
              ? "rgba(255, 255, 255, 0.16)"
              : theme.id === "light" || theme.id === "pink"
              ? "rgba(0, 0, 0, 0.10)"
              : "rgba(255, 255, 255, 0.16)",
            overflow: "hidden",
          },
        ]}
      >
        <BlurView
          blurMethod="dimezisBlurView"
          experimentalBlurMethod="dimezisBlurView"
          blurReductionFactor={4}
          intensity={(Platform.OS as string) === "android" ? 50 : 30}
          tint={theme.id === "light" || theme.id === "pink" ? "light" : "dark"}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        {menuType === "message" && msgData ? (
          <>
            {/* Quiet Message Preview Header */}
            <View style={{ paddingHorizontal: 10, paddingTop: 6, paddingBottom: 8 }}>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "500",
                  color: isAmoled ? "rgba(255,255,255,0.65)" : theme.textMuted,
                }}
                numberOfLines={1}
              >
                {msgData.text?.trim()
                  ? msgData.text.trim()
                  : msgData.type === "image"
                  ? "Photo"
                  : msgData.type === "video"
                  ? "Video"
                  : msgData.type === "audio"
                  ? "Voice message"
                  : "Message"}
                {msgData.time ? ` · ${msgData.time}` : ""}
              </Text>
            </View>
            <View
              style={[
                styles.divider,
                {
                  backgroundColor:
                    theme.id === "light" || theme.id === "pink"
                      ? "rgba(0,0,0,0.08)"
                      : "rgba(255,255,255,0.09)",
                },
              ]}
            />

            {/* Reply */}
            <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("reply")} activeOpacity={0.7}>
              <Reply size={15} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 10 }} />
              <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Reply</Text>
            </TouchableOpacity>

            {/* Pin */}
            <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("pin")} activeOpacity={0.7}>
              <Pin size={15} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 10 }} />
              <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Pin message</Text>
            </TouchableOpacity>

            {/* Save to Memories (DMs only) */}
            {!isGroupMsg && (
              <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("save_memory")} activeOpacity={0.7}>
                <Heart size={15} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 10 }} />
                <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Save to memories</Text>
              </TouchableOpacity>
            )}

            {/* Pin to Notes & Vault (DMs only) */}
            {!isGroupMsg && (
              <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("save_note")} activeOpacity={0.7}>
                <FileText size={15} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 10 }} />
                <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Save to notes</Text>
              </TouchableOpacity>
            )}

            {/* Copy Text */}
            <TouchableOpacity style={styles.menuItem} onPress={handleCopyText} activeOpacity={0.7}>
              {copied ? (
                <Check size={15} strokeWidth={1.5} color="#22c55e" style={{ marginRight: 10 }} />
              ) : (
                <Copy size={15} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 10 }} />
              )}
              <Text style={[styles.menuText, { color: copied ? "#22c55e" : isAmoled ? "#fff" : theme.text }]}>
                {copied ? "Copied" : "Copy text"}
              </Text>
            </TouchableOpacity>

            <View
              style={[
                styles.divider,
                {
                  backgroundColor:
                    theme.id === "light" || theme.id === "pink"
                      ? "rgba(0,0,0,0.08)"
                      : "rgba(255,255,255,0.09)",
                },
              ]}
            />

            {msgData.isMe ? (
              <>
                {/* Edit Message */}
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("edit")} activeOpacity={0.7}>
                  <Edit2 size={15} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 10 }} />
                  <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Edit message</Text>
                </TouchableOpacity>

                {/* Delete Message */}
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("delete")} activeOpacity={0.7}>
                  <Trash2 size={15} strokeWidth={1.5} color="#f43f5e" style={{ marginRight: 10 }} />
                  <Text style={[styles.menuText, { color: "#f43f5e", fontWeight: "500" }]}>Delete message</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                {/* View Sender Profile */}
                <TouchableOpacity style={styles.menuItem} onPress={() => handleMsgAction("profile")} activeOpacity={0.7}>
                  <User size={15} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 10 }} />
                  <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Sender info</Text>
                </TouchableOpacity>
              </>
            )}
          </>
        ) : (
          <>
            {/* Standard App Menu */}
            <TouchableOpacity style={styles.menuItem} onPress={handleRefresh} activeOpacity={0.7}>
              <RotateCw size={15} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 10 }} />
              <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Refresh</Text>
            </TouchableOpacity>

            {isPinEnabled && !!realPin && (
              <TouchableOpacity style={styles.menuItem} onPress={handleLock} activeOpacity={0.7}>
                <Lock size={15} strokeWidth={1.5} color="#f43f5e" style={{ marginRight: 10 }} />
                <Text style={[styles.menuText, { color: "#f43f5e", fontWeight: "500" }]}>Lock app</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.menuItem} onPress={toggleFullscreen} activeOpacity={0.7}>
              {isFullscreen ? (
                <Minimize2 size={15} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 10 }} />
              ) : (
                <Maximize2 size={15} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 10 }} />
              )}
              <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>
                {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.menuItem} onPress={handleGoHome} activeOpacity={0.7}>
              <MessageSquare size={15} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 10 }} />
              <Text style={[styles.menuText, { color: isAmoled ? "#fff" : theme.text }]}>Home</Text>
            </TouchableOpacity>

            <View
              style={[
                styles.divider,
                {
                  backgroundColor:
                    theme.id === "light" || theme.id === "pink"
                      ? "rgba(0,0,0,0.08)"
                      : "rgba(255,255,255,0.09)",
                },
              ]}
            />

            {/* Minimalist Theme Selector */}
            <View style={styles.themeRow}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Palette size={14} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 8 }} />
                <Text style={[styles.themeLabel, { color: isAmoled ? "#aaa" : theme.textMuted }]}>Theme</Text>
              </View>
              <View
                style={[
                  styles.themeSelector,
                  {
                    backgroundColor:
                      theme.id === "light" || theme.id === "pink"
                        ? "rgba(0,0,0,0.06)"
                        : "rgba(255,255,255,0.08)",
                  },
                ]}
              >
                <TouchableOpacity onPress={() => handleNextTheme("prev")} style={styles.arrowBtn} activeOpacity={0.7}>
                  <ChevronLeft size={14} strokeWidth={1.5} color={isAmoled ? "#fff" : theme.text} />
                </TouchableOpacity>
                <Text style={[styles.themeValueText, { color: isAmoled ? "#fff" : theme.text }]}>
                  {THEME_LIST[currentThemeIdx >= 0 ? currentThemeIdx : 0].label}
                </Text>
                <TouchableOpacity onPress={() => handleNextTheme("next")} style={styles.arrowBtn} activeOpacity={0.7}>
                  <ChevronRight size={14} strokeWidth={1.5} color={isAmoled ? "#fff" : theme.text} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Quick Wallpaper Switcher */}
            <View style={[styles.themeRow, { marginTop: 4 }]}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <ImageIcon size={14} strokeWidth={1.5} color={isAmoled ? "#e5e7eb" : theme.textMuted} style={{ marginRight: 8 }} />
                <Text style={[styles.themeLabel, { color: isAmoled ? "#aaa" : theme.textMuted }]}>Wallpaper</Text>
              </View>
              <View
                style={[
                  styles.themeSelector,
                  {
                    backgroundColor:
                      theme.id === "light" || theme.id === "pink"
                        ? "rgba(0,0,0,0.06)"
                        : "rgba(255,255,255,0.08)",
                  },
                ]}
              >
                <TouchableOpacity onPress={() => handleCycleWallpaper("prev")} style={styles.arrowBtn} activeOpacity={0.7}>
                  <ChevronLeft size={14} strokeWidth={1.5} color={isAmoled ? "#fff" : theme.text} />
                </TouchableOpacity>
                <Text style={[styles.themeValueText, { color: isAmoled ? "#fff" : theme.text }]}>
                  Switch
                </Text>
                <TouchableOpacity onPress={() => handleCycleWallpaper("next")} style={styles.arrowBtn} activeOpacity={0.7}>
                  <ChevronRight size={14} strokeWidth={1.5} color={isAmoled ? "#fff" : theme.text} />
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
    backgroundColor: "rgba(0, 0, 0, 0.22)",
    ...(Platform.OS === "web"
      ? ({
          touchAction: "none",
          backdropFilter: "blur(2px)",
          WebkitBackdropFilter: "blur(2px)",
        } as any)
      : {}),
  },
  menuCard: {
    position: (Platform.OS === "web" ? "fixed" : "absolute") as any,
    width: 228,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderWidth: 1,
    zIndex: 100000,
    elevation: 101,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.38,
    shadowRadius: 24,
    ...(Platform.OS === "web"
      ? ({
          backdropFilter: "blur(28px) saturate(190%)",
          WebkitBackdropFilter: "blur(28px) saturate(190%)",
        } as any)
      : {}),
  } as any,
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  menuText: {
    fontSize: 13.5,
    fontWeight: "500",
  },
  divider: {
    height: 1,
    marginVertical: 4,
    marginHorizontal: 8,
  },
  themeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  themeLabel: {
    fontSize: 12.5,
    fontWeight: "500",
  },
  themeSelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 10,
  },
  arrowBtn: {
    padding: 5,
    borderRadius: 8,
  },
  themeValueText: {
    fontSize: 12.5,
    fontWeight: "600",
    minWidth: 54,
    textAlign: "center",
  },
});
