import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Pressable,
} from "react-native";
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
  Check,
  Heart,
  FileText,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useAlaPin } from "../context/AlaPinContext";
import { isFullscreenActive, tryEnterFullscreen, exitFullscreen } from "../lib/fullscreen";
import {
  MENU_PHYSICS,
  MENU_SPRINGS,
  clamp01,
  lerp,
  smoothRange,
  stepSpring,
  type SpringState,
} from "../lib/liquidGlassMenuPhysics";

const THEME_LIST = [
  { id: "dark", label: "Dark" },
  { id: "black", label: "AMOLED" },
  { id: "light", label: "Light" },
  { id: "pink", label: "Pink" },
  { id: "hacker", label: "Hacker" },
];

const SEED_SIZE = 44;
const MENU_W = 246;

export default function AlaContextMenu() {
  const { theme, setTheme } = useTheme();
  const { isPinEnabled, realPin, lockNow } = useAlaPin();
  const router = useRouter();
  const isAmoled = theme.id === "black";
  const isLight = !isAmoled && (theme.id === "light" || theme.id === "pink");

  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [pos, setPos] = useState({ x: 16, y: 16 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [menuType, setMenuType] = useState<"app" | "message">("app");
  const [msgData, setMsgData] = useState<any>(null);
  const [isGroupMsg, setIsGroupMsg] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [measuredH, setMeasuredH] = useState(250);

  const cardRef = useRef<any>(null);
  const contentRef = useRef<any>(null);
  const measuredHRef = useRef(250);
  measuredHRef.current = measuredH;

  const springsRef = useRef<{
    pace: SpringState;
    h: SpringState;
    w: SpringState;
    offsetY: SpringState;
    offsetX: SpringState;
    rafId: number;
    lastT: number;
    closeStartT: number;
    wasOpen: boolean;
  }>({
    pace: { x: 0, v: 0 },
    h: { x: SEED_SIZE, v: 0 },
    w: { x: SEED_SIZE, v: 0 },
    offsetY: { x: 0, v: 0 },
    offsetX: { x: 0, v: 0 },
    rafId: 0,
    lastT: 0,
    closeStartT: 0,
    wasOpen: false,
  });

  const openMenuAt = useCallback((posX: number, posY: number, type: "app" | "message" = "app") => {
    const screenW = typeof window !== "undefined" ? window.innerWidth : 360;
    const screenH = typeof window !== "undefined" ? window.innerHeight : 640;
    const estH = type === "message" ? 330 : 250;

    let x = posX;
    let y = posY;
    if (x + MENU_W > screenW - 14) x = screenW - MENU_W - 14;
    if (y + estH > screenH - 14) y = screenH - estH - 14;

    setPos({ x: Math.max(14, x), y: Math.max(14, y) });
    setMeasuredH(estH);
    setHoveredId(null);
    setIsFullscreen(isFullscreenActive());
    setMounted(true);
    setIsOpen(true);
  }, []);

  const closeMenu = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Exact `bilalgursen/liquid-glass` MENU multi-spring morph animation
  useEffect(() => {
    if (!mounted || Platform.OS !== "web") return;
    const st = springsRef.current;

    if (isOpen && !st.wasOpen) {
      st.wasOpen = true;
      st.closeStartT = 0;
      st.pace = { x: 0, v: 0 };
      st.w = { x: SEED_SIZE, v: 0 };
      st.h = { x: SEED_SIZE, v: 0 };
      st.offsetX = { x: 0, v: 0 };
      st.offsetY = { x: 0, v: 0 };
    } else if (!isOpen && st.wasOpen) {
      st.wasOpen = false;
      st.closeStartT = performance.now();
    }

    if (st.rafId) cancelAnimationFrame(st.rafId);
    st.lastT = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - st.lastT) / 1000));
      st.lastT = now;
      const targetH = measuredHRef.current;

      if (isOpen) {
        stepSpring(st.pace, 1, MENU_SPRINGS.openPace, dt);
        stepSpring(st.h, targetH, MENU_SPRINGS.size, dt);
        stepSpring(st.w, MENU_W, MENU_SPRINGS.sizeAcross, dt);
        stepSpring(st.offsetY, 1, MENU_SPRINGS.reach, dt);
        stepSpring(st.offsetX, 1, MENU_SPRINGS.reachAcross, dt);
      } else {
        stepSpring(st.pace, 0, MENU_SPRINGS.closePace, dt);
        stepSpring(st.h, SEED_SIZE, MENU_SPRINGS.closePace, dt);
        stepSpring(st.w, SEED_SIZE, MENU_SPRINGS.closePace, dt);
        stepSpring(st.offsetY, 0, MENU_SPRINGS.closePace, dt);
        stepSpring(st.offsetX, 0, MENU_SPRINGS.closePace, dt);
      }

      const p = st.pace.x;
      const throwY = isOpen ? (st.offsetY.x - 1) * 14 : 0;
      const throwX = isOpen ? (st.offsetX.x - 1) * 8 : 0;
      const curW = Math.max(SEED_SIZE * 0.9, st.w.x + Math.max(0, throwX));
      const curH = Math.max(SEED_SIZE * 0.9, st.h.x + Math.max(0, throwY));

      const roundT = smoothRange(p, MENU_PHYSICS.roundFrom, MENU_PHYSICS.roundUntil);
      const pillRadius = Math.min(curW, curH) * MENU_PHYSICS.round;
      const curR = lerp(pillRadius, 24, roundT);

      const cardNode = cardRef.current as HTMLElement | null;
      if (cardNode?.style) {
        cardNode.style.width = `${curW.toFixed(1)}px`;
        cardNode.style.height = `${curH.toFixed(1)}px`;
        cardNode.style.borderRadius = `${curR.toFixed(1)}px`;
        cardNode.style.opacity = `${clamp01(p * 3.8).toFixed(3)}`;
      }

      const contentNode = contentRef.current as HTMLElement | null;
      if (contentNode?.style) {
        if (isOpen) {
          const op = smoothRange(p, MENU_PHYSICS.contentFrom, MENU_PHYSICS.contentTo);
          const zoomT = smoothRange(p, MENU_PHYSICS.contentZoomFrom, 1);
          const zoom = 1 + MENU_PHYSICS.contentZoom * (1 - zoomT);
          const blurPx = MENU_PHYSICS.contentBlur * (1 - op);
          contentNode.style.opacity = `${op.toFixed(3)}`;
          contentNode.style.filter = blurPx > 0.1 ? `blur(${blurPx.toFixed(2)}px)` : "none";
          contentNode.style.transform = `scale(${zoom.toFixed(3)})`;
          contentNode.style.transformOrigin = "top left";
        } else {
          const elapsed = (now - st.closeStartT) / 1000;
          const fadeOut = 1 - clamp01(elapsed / MENU_PHYSICS.closeFade);
          contentNode.style.opacity = `${fadeOut.toFixed(3)}`;
          contentNode.style.filter = fadeOut < 0.99 ? `blur(${((1 - fadeOut) * 6).toFixed(2)}px)` : "none";
        }
      }

      const settled = isOpen
        ? Math.abs(1 - p) < 0.002 &&
          Math.abs(st.pace.v) < 0.01 &&
          Math.abs(targetH - st.h.x) < 0.4 &&
          Math.abs(MENU_W - st.w.x) < 0.4 &&
          Math.abs(1 - st.offsetY.x) < 0.005
        : p < 0.008 && Math.abs(st.h.x - SEED_SIZE) < 0.8 && Math.abs(st.w.x - SEED_SIZE) < 0.8;

      if (!settled) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        st.rafId = 0;
        if (!isOpen) setMounted(false);
      }
    };

    st.rafId = requestAnimationFrame(tick);
    return () => {
      if (st.rafId) cancelAnimationFrame(st.rafId);
    };
  }, [isOpen, mounted]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;

    let lastMenuOpenTime = 0;

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (Date.now() - lastMenuOpenTime < 650) return;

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

      lastMenuOpenTime = Date.now();
      setMenuType("app");
      setMsgData(null);
      setIsGroupMsg(false);
      openMenuAt(e.clientX, e.clientY, "app");
    };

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
        openMenuAt(bgStartX, bgStartY, "app");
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
      openMenuAt(x || 100, y || 100, resolvedType);
    };

    const handleClickOutside = () => {
      if (Date.now() - lastMenuOpenTime < 450) return;
      closeMenu();
    };

    const handleScrollOutside = () => {
      if (Date.now() - lastMenuOpenTime < 500) return;
      closeMenu();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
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
  }, [openMenuAt, closeMenu]);

  if (!mounted || Platform.OS !== "web") return null;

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
    closeMenu();
    if (typeof window !== "undefined") window.location.reload();
  };

  const handleLock = () => {
    closeMenu();
    lockNow();
  };

  const toggleFullscreen = () => {
    closeMenu();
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
    closeMenu();
    router.push("/");
  };

  const handleCopyText = () => {
    if (msgData?.text && typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(msgData.text);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        closeMenu();
      }, 650);
    } else {
      closeMenu();
    }
  };

  const handleMsgAction = (actionType: string) => {
    closeMenu();
    window.dispatchEvent(
      new CustomEvent("ala_message_action", {
        detail: { action: actionType, message: msgData },
      })
    );
  };

  const surfaceBg = isLight
    ? "rgba(248, 248, 252, 0.86)"
    : isAmoled
      ? "rgba(18, 18, 22, 0.82)"
      : "rgba(28, 28, 32, 0.80)";
  const borderCol = isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.12)";
  const textCol = isLight ? "#111827" : "#f5f5f7";
  const mutedCol = isLight ? "rgba(0,0,0,0.52)" : "rgba(255,255,255,0.56)";
  const iconCol = isLight ? "#1f2937" : "rgba(245,245,247,0.88)";
  const hoverBg = isLight ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.09)";
  const dividerCol = isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.09)";
  const chipBg = isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.09)";

  const hoverHandlers = (id: string) =>
    Platform.OS === "web"
      ? ({
          onMouseEnter: () => setHoveredId(id),
          onMouseLeave: () => setHoveredId((prev) => (prev === id ? null : prev)),
        } as any)
      : {};

  const renderMenuBody = () =>
    menuType === "message" && msgData ? (
      <>
        <View style={{ paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: "500", color: mutedCol, fontFamily: "Josefin Sans" }} numberOfLines={1}>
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
        <View style={[styles.divider, { backgroundColor: dividerCol }]} />

        <TouchableOpacity style={[styles.menuItem, hoveredId === "reply" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("reply")} activeOpacity={0.68} {...hoverHandlers("reply")}>
          <View style={styles.iconSlot}><Reply size={18} strokeWidth={1.85} color={iconCol} /></View>
          <Text style={[styles.menuText, { color: textCol }]}>Reply</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.menuItem, hoveredId === "pin" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("pin")} activeOpacity={0.68} {...hoverHandlers("pin")}>
          <View style={styles.iconSlot}><Pin size={18} strokeWidth={1.85} color={iconCol} /></View>
          <Text style={[styles.menuText, { color: textCol }]}>Pin message</Text>
        </TouchableOpacity>

        {!isGroupMsg && (
          <TouchableOpacity style={[styles.menuItem, hoveredId === "mem" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("save_memory")} activeOpacity={0.68} {...hoverHandlers("mem")}>
            <View style={styles.iconSlot}><Heart size={18} strokeWidth={1.85} color={iconCol} /></View>
            <Text style={[styles.menuText, { color: textCol }]}>Save to memories</Text>
          </TouchableOpacity>
        )}

        {!isGroupMsg && (
          <TouchableOpacity style={[styles.menuItem, hoveredId === "note" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("save_note")} activeOpacity={0.68} {...hoverHandlers("note")}>
            <View style={styles.iconSlot}><FileText size={18} strokeWidth={1.85} color={iconCol} /></View>
            <Text style={[styles.menuText, { color: textCol }]}>Save to notes</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={[styles.menuItem, hoveredId === "copy" && { backgroundColor: hoverBg }]} onPress={handleCopyText} activeOpacity={0.68} {...hoverHandlers("copy")}>
          <View style={styles.iconSlot}>
            {copied ? <Check size={18} strokeWidth={2} color="#30d158" /> : <Copy size={18} strokeWidth={1.85} color={iconCol} />}
          </View>
          <Text style={[styles.menuText, { color: copied ? "#30d158" : textCol }]}>
            {copied ? "Copied" : "Copy text"}
          </Text>
        </TouchableOpacity>

        <View style={[styles.divider, { backgroundColor: dividerCol }]} />

        {msgData.isMe ? (
          <>
            <TouchableOpacity style={[styles.menuItem, hoveredId === "edit" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("edit")} activeOpacity={0.68} {...hoverHandlers("edit")}>
              <View style={styles.iconSlot}><Edit2 size={18} strokeWidth={1.85} color={iconCol} /></View>
              <Text style={[styles.menuText, { color: textCol }]}>Edit message</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.menuItem, hoveredId === "del" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("delete")} activeOpacity={0.68} {...hoverHandlers("del")}>
              <View style={styles.iconSlot}><Trash2 size={18} strokeWidth={1.85} color="#ff453a" /></View>
              <Text style={[styles.menuText, { color: "#ff453a" }]}>Delete message</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity style={[styles.menuItem, hoveredId === "prof" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("profile")} activeOpacity={0.68} {...hoverHandlers("prof")}>
            <View style={styles.iconSlot}><User size={18} strokeWidth={1.85} color={iconCol} /></View>
            <Text style={[styles.menuText, { color: textCol }]}>Sender info</Text>
          </TouchableOpacity>
        )}
      </>
    ) : (
      <>
        <TouchableOpacity style={[styles.menuItem, hoveredId === "refresh" && { backgroundColor: hoverBg }]} onPress={handleRefresh} activeOpacity={0.68} {...hoverHandlers("refresh")}>
          <View style={styles.iconSlot}><RotateCw size={18} strokeWidth={1.85} color={iconCol} /></View>
          <Text style={[styles.menuText, { color: textCol }]}>Refresh</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.menuItem, hoveredId === "fs" && { backgroundColor: hoverBg }]} onPress={toggleFullscreen} activeOpacity={0.68} {...hoverHandlers("fs")}>
          <View style={styles.iconSlot}>
            {isFullscreen ? <Minimize2 size={18} strokeWidth={1.85} color={iconCol} /> : <Maximize2 size={18} strokeWidth={1.85} color={iconCol} />}
          </View>
          <Text style={[styles.menuText, { color: textCol }]}>
            {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.menuItem, hoveredId === "home" && { backgroundColor: hoverBg }]} onPress={handleGoHome} activeOpacity={0.68} {...hoverHandlers("home")}>
          <View style={styles.iconSlot}><MessageSquare size={18} strokeWidth={1.85} color={iconCol} /></View>
          <Text style={[styles.menuText, { color: textCol }]}>Home</Text>
        </TouchableOpacity>

        <View style={[styles.divider, { backgroundColor: dividerCol }]} />

        <View style={styles.themeRow}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Palette size={17} strokeWidth={1.85} color={mutedCol} />
            <Text style={[styles.themeLabel, { color: mutedCol }]}>Theme</Text>
          </View>
          <View style={[styles.themeSelector, { backgroundColor: chipBg }]}>
            <TouchableOpacity onPress={() => handleNextTheme("prev")} style={styles.arrowBtn} activeOpacity={0.65}>
              <ChevronLeft size={14} strokeWidth={2} color={textCol} />
            </TouchableOpacity>
            <Text style={[styles.themeValueText, { color: textCol }]}>
              {THEME_LIST[currentThemeIdx >= 0 ? currentThemeIdx : 0].label}
            </Text>
            <TouchableOpacity onPress={() => handleNextTheme("next")} style={styles.arrowBtn} activeOpacity={0.65}>
              <ChevronRight size={14} strokeWidth={2} color={textCol} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.themeRow, { marginTop: 2 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <ImageIcon size={17} strokeWidth={1.85} color={mutedCol} />
            <Text style={[styles.themeLabel, { color: mutedCol }]}>Wallpaper</Text>
          </View>
          <View style={[styles.themeSelector, { backgroundColor: chipBg }]}>
            <TouchableOpacity onPress={() => handleCycleWallpaper("prev")} style={styles.arrowBtn} activeOpacity={0.65}>
              <ChevronLeft size={14} strokeWidth={2} color={textCol} />
            </TouchableOpacity>
            <Text style={[styles.themeValueText, { color: textCol }]}>Switch</Text>
            <TouchableOpacity onPress={() => handleCycleWallpaper("next")} style={styles.arrowBtn} activeOpacity={0.65}>
              <ChevronRight size={14} strokeWidth={2} color={textCol} />
            </TouchableOpacity>
          </View>
        </View>

        {isPinEnabled && !!realPin && (
          <>
            <View style={[styles.divider, { backgroundColor: dividerCol }]} />
            <TouchableOpacity style={[styles.menuItem, hoveredId === "lock" && { backgroundColor: hoverBg }]} onPress={handleLock} activeOpacity={0.68} {...hoverHandlers("lock")}>
              <View style={styles.iconSlot}><Lock size={18} strokeWidth={1.85} color="#ff453a" /></View>
              <Text style={[styles.menuText, { color: "#ff453a" }]}>Lock app</Text>
            </TouchableOpacity>
          </>
        )}
      </>
    );

  return (
    <>
      <Pressable style={styles.overlay} onPress={closeMenu} />
      {/* Hidden exact-height measurer */}
      <View
        pointerEvents="none"
        onLayout={(e) => {
          const h = Math.ceil(e.nativeEvent.layout.height);
          if (h > 40 && Math.abs(h - measuredH) > 1) setMeasuredH(h);
        }}
        style={[styles.measurer, { width: MENU_W }]}
      >
        {renderMenuBody()}
      </View>

      {/* Apple Liquid Glass Morphing Context Menu */}
      <View
        ref={cardRef}
        {...({ "data-ala-context-menu": "true" } as any)}
        style={[
          styles.menuCard,
          {
            top: pos.y,
            left: pos.x,
            width: SEED_SIZE,
            height: SEED_SIZE,
            borderRadius: SEED_SIZE * 0.5,
            backgroundColor: surfaceBg,
            borderColor: borderCol,
          },
          Platform.OS === "web"
            ? ({
                backdropFilter: "blur(20px) saturate(180%) brightness(1.04)",
                WebkitBackdropFilter: "blur(20px) saturate(180%) brightness(1.04)",
                contain: "layout paint",
                boxShadow: isLight
                  ? "0 20px 50px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.82)"
                  : "0 24px 60px rgba(0,0,0,0.52), 0 4px 16px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.16), inset 0 -1px 0 rgba(255,255,255,0.03)",
                willChange: "width, height, border-radius, opacity",
                opacity: 0,
              } as any)
            : null,
        ]}
      >
        {Platform.OS === "web" && (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundImage: isLight
                  ? "linear-gradient(155deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 55%)"
                  : "linear-gradient(155deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.01) 34%, rgba(255,255,255,0) 65%)",
              } as any,
            ]}
          />
        )}

        <View
          ref={contentRef}
          style={[
            styles.contentWrap,
            { width: MENU_W },
            Platform.OS === "web" ? ({ opacity: 0, willChange: "opacity, transform, filter" } as any) : null,
          ]}
        >
          {renderMenuBody()}
        </View>
      </View>
    </>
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
    backgroundColor: "rgba(0, 0, 0, 0.08)",
    ...(Platform.OS === "web" ? ({ touchAction: "none" } as any) : {}),
  },
  measurer: {
    position: "fixed" as any,
    top: -9999,
    left: -9999,
    opacity: 0,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  menuCard: {
    position: (Platform.OS === "web" ? "fixed" : "absolute") as any,
    borderWidth: 1,
    overflow: "hidden",
    zIndex: 100000,
    elevation: 101,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.42,
    shadowRadius: 34,
  } as any,
  contentWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10.5,
    paddingHorizontal: 12,
    borderRadius: 14,
    ...(Platform.OS === "web" ? ({ cursor: "pointer", transition: "background-color 0.14s ease" } as any) : {}),
  },
  iconSlot: {
    width: 22,
    height: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  menuText: {
    fontSize: 14.5,
    fontWeight: "500",
    fontFamily: "Josefin Sans",
    letterSpacing: 0.1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 5,
    marginHorizontal: 10,
  },
  themeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  themeLabel: {
    fontSize: 13.5,
    fontWeight: "500",
    fontFamily: "Josefin Sans",
  },
  themeSelector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 4,
    paddingVertical: 3,
    borderRadius: 999,
  },
  arrowBtn: {
    padding: 5,
    borderRadius: 999,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  themeValueText: {
    fontSize: 12.5,
    fontWeight: "600",
    fontFamily: "Josefin Sans",
    minWidth: 54,
    textAlign: "center",
  },
});
