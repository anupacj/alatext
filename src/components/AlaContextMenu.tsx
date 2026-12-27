import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Pressable,
  Image,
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
  Plus,
  Mic,
  Video,
  File as FileIcon,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { useTheme } from "../context/ThemeContext";
import { useAlaPin } from "../context/AlaPinContext";
import { isFullscreenActive, tryEnterFullscreen, exitFullscreen } from "../lib/fullscreen";
import { AlaGlassLayer, alaGlassHostProps, alaGlassHostStyle } from "./AlaLiquidGlass";
import { LottieSticker } from "./LottieSticker";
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

const PRIMARY_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];
const EXTRA_REACTIONS = ["🔥", "🎉", "😍", "🥺", "💯", "👏", "🫶", "😭"];

const SEED_SIZE = 44;
const MENU_W = 246;
const REACTION_PILL_H = 48;
const STACK_GAP = 14;

type BubbleRect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

export default function AlaContextMenu() {
  const { theme, setTheme } = useTheme();
  const { isPinEnabled, realPin, lockNow } = useAlaPin();
  const router = useRouter();
  const isAmoled = theme.id === "black";
  const isLight = !isAmoled && (theme.id === "light" || theme.id === "pink");

  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [pos, setPos] = useState({ x: 16, y: 16 });
  const [anchorRight, setAnchorRight] = useState(false);
  const [bubbleLayout, setBubbleLayout] = useState<{
    origTop: number;
    targetTop: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);
  const [reactionPos, setReactionPos] = useState<{ x: number; y: number } | null>(null);
  const [myReaction, setMyReaction] = useState<string>("");
  const [showMoreReactions, setShowMoreReactions] = useState(false);
  const [bubbleStyleInfo, setBubbleStyleInfo] = useState<{ bg?: string; textColor?: string } | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [menuType, setMenuType] = useState<"app" | "message">("app");
  const [msgData, setMsgData] = useState<any>(null);
  const [isGroupMsg, setIsGroupMsg] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [measuredH, setMeasuredH] = useState(250);
  const [actualBubbleH, setActualBubbleH] = useState<number>(0);

  const backdropRef = useRef<any>(null);
  const bubbleRef = useRef<any>(null);
  const reactionRef = useRef<any>(null);
  const glassHostRef = useRef<any>(null);
  const shadowRef = useRef<any>(null);
  const rimRef = useRef<any>(null);
  const cardRef = useRef<any>(null);
  const contentRef = useRef<any>(null);
  const measuredHRef = useRef(250);
  measuredHRef.current = measuredH;
  const anchorRightRef = useRef(false);
  anchorRightRef.current = anchorRight;
  const menuTypeRef = useRef<"app" | "message">("app");
  menuTypeRef.current = menuType;
  const bubbleLayoutRef = useRef(bubbleLayout);
  bubbleLayoutRef.current = bubbleLayout;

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

  const computeMessageStack = useCallback(
    (
      rect: BubbleRect,
      item: any,
      menuH: number,
      overrideBubbleH?: number
    ) => {
      const screenW = typeof window !== "undefined" ? window.innerWidth : 360;
      const screenH = typeof window !== "undefined" ? window.innerHeight : 640;
      const sidePad = 14;
      const topSafe = 22;
      const bottomSafe = 18;

      const rawH = overrideBubbleH && overrideBubbleH > 10 ? overrideBubbleH : rect.height;
      const clampedH = Math.min(rawH, Math.max(120, screenH * 0.44));
      const scaleExtra = Math.ceil(clampedH * 0.04) + 2; // room for scale(1.035) lift
      const effectiveBubbleH = clampedH + scaleExtra;

      const clampedW = Math.min(rect.width, screenW - sidePad * 2);
      const clampedLeft = Math.min(Math.max(sidePad, rect.left), screenW - clampedW - sidePad);
      const isRightAligned = !!item?.isMe || rect.left + rect.width * 0.5 > screenW * 0.54;

      const totalStack = REACTION_PILL_H + STACK_GAP + effectiveBubbleH + STACK_GAP + menuH;
      const minBubbleTop = topSafe + REACTION_PILL_H + STACK_GAP;
      const maxBubbleTop = screenH - bottomSafe - menuH - STACK_GAP - effectiveBubbleH;

      let targetBubbleTop = rect.top;
      if (totalStack <= screenH - topSafe - bottomSafe) {
        targetBubbleTop = Math.min(Math.max(minBubbleTop, rect.top), maxBubbleTop);
      } else {
        targetBubbleTop = Math.max(minBubbleTop, Math.min(rect.top, screenH * 0.24));
      }

      // Ensure menu never overlaps the scaled bubble bottom
      const idealMenuY = targetBubbleTop + effectiveBubbleH + STACK_GAP;
      const menuY =
        idealMenuY + menuH <= screenH - bottomSafe
          ? idealMenuY
          : Math.max(minBubbleTop + 60, screenH - bottomSafe - menuH);

      // If menu had to be pushed up to fit on screen, pull the bubble + reaction pill up too!
      if (menuY < idealMenuY) {
        const pullUp = idealMenuY - menuY;
        targetBubbleTop = Math.max(minBubbleTop, targetBubbleTop - pullUp);
      }

      const menuX = isRightAligned
        ? Math.max(sidePad, Math.min(screenW - MENU_W - sidePad, clampedLeft + clampedW - MENU_W))
        : Math.min(Math.max(sidePad, clampedLeft), screenW - MENU_W - sidePad);

      const pillW = Math.min(316, screenW - sidePad * 2);
      const rx = isRightAligned
        ? Math.max(sidePad, Math.min(screenW - pillW - sidePad, clampedLeft + clampedW - pillW))
        : Math.min(Math.max(sidePad, clampedLeft), screenW - pillW - sidePad);
      const ry = Math.max(10, targetBubbleTop - REACTION_PILL_H - STACK_GAP);

      return {
        isRightAligned,
        bubbleLayout: {
          origTop: rect.top,
          targetTop: targetBubbleTop,
          left: clampedLeft,
          width: clampedW,
          height: clampedH,
        },
        reactionPos: { x: rx, y: ry },
        menuPos: { x: menuX, y: menuY },
      };
    },
    []
  );

  const openMenuAt = useCallback(
    (
      posX: number,
      posY: number,
      type: "app" | "message" = "app",
      rect?: BubbleRect | null,
      item?: any
    ) => {
      const screenW = typeof window !== "undefined" ? window.innerWidth : 360;
      const screenH = typeof window !== "undefined" ? window.innerHeight : 640;
      const estH = type === "message" ? (item?.isMe ? 345 : 295) : 262;
      const sidePad = 14;

      setShowMoreReactions(false);
      setHoveredId(null);
      setIsFullscreen(isFullscreenActive());
      setMeasuredH(estH);
      setActualBubbleH(0);

      if (type === "message" && rect && rect.width > 0 && rect.height > 0) {
        const calc = computeMessageStack(rect, item, estH);
        setAnchorRight(calc.isRightAligned);
        setBubbleLayout(calc.bubbleLayout);
        setReactionPos(calc.reactionPos);
        setPos(calc.menuPos);
      } else {
        setAnchorRight(false);
        setBubbleLayout(null);
        setReactionPos(null);
        let x = posX;
        let y = posY;
        if (x + MENU_W > screenW - sidePad) x = screenW - MENU_W - sidePad;
        if (y + estH > screenH - sidePad) y = screenH - estH - sidePad;
        setPos({ x: Math.max(sidePad, x), y: Math.max(sidePad, y) });
      }

      setMounted(true);
      setIsOpen(true);
    },
    [computeMessageStack]
  );

  // Reflow vertical stack whenever the REAL rendered bubble height or menu height finishes measuring
  useEffect(() => {
    if (!isOpen || menuType !== "message" || !bubbleLayout || !msgData) return;
    if (actualBubbleH <= 10 && measuredH <= 40) return;
    const calc = computeMessageStack(
      {
        top: bubbleLayout.origTop,
        left: bubbleLayout.left,
        width: bubbleLayout.width,
        height: bubbleLayout.height,
      },
      msgData,
      measuredH,
      actualBubbleH > 10 ? actualBubbleH : undefined
    );
    if (
      Math.abs(calc.bubbleLayout.targetTop - bubbleLayout.targetTop) > 2 ||
      Math.abs(calc.menuPos.y - pos.y) > 2 ||
      Math.abs((calc.reactionPos.y || 0) - (reactionPos?.y || 0)) > 2
    ) {
      setBubbleLayout((prev) => (prev ? { ...prev, targetTop: calc.bubbleLayout.targetTop } : prev));
      setReactionPos(calc.reactionPos);
      setPos(calc.menuPos);
    }
  }, [actualBubbleH, measuredH, isOpen, menuType]);

  const closeMenu = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Exact `bilalgursen/liquid-glass` MENU multi-spring morph animation + iOS focus blur/lift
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
      const alignRight = anchorRightRef.current;
      const isMsg = menuTypeRef.current === "message";
      const bLayout = bubbleLayoutRef.current;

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
      const pClamped = clamp01(p);
      const throwY = isOpen ? (st.offsetY.x - 1) * 14 : 0;
      const throwX = isOpen ? (st.offsetX.x - 1) * 8 : 0;
      const curW = Math.max(SEED_SIZE * 0.9, st.w.x + Math.max(0, throwX));
      const curH = Math.max(SEED_SIZE * 0.9, st.h.x + Math.max(0, throwY));

      const roundT = smoothRange(p, MENU_PHYSICS.roundFrom, MENU_PHYSICS.roundUntil);
      const pillRadius = Math.min(curW, curH) * MENU_PHYSICS.round;
      const curR = lerp(pillRadius, 24, roundT);
      const opGlass = clamp01(p * 3.8);

      // 1. Full-screen frosted blur overlay (static GPU blur + animated opacity = silky 60/120fps)
      const backdropNode = backdropRef.current as HTMLElement | null;
      if (backdropNode?.style) {
        backdropNode.style.opacity = `${pClamped.toFixed(3)}`;
      }

      // 2. Highlighted elevated message bubble lift & glide into safe frame
      const bubbleNode = bubbleRef.current as HTMLElement | null;
      if (bubbleNode?.style && bLayout && isMsg) {
        const liftT = smoothRange(p, 0, 0.72);
        const yDelta = lerp(bLayout.origTop - bLayout.targetTop, 0, liftT);
        const scale = lerp(1, 1.035, smoothRange(p, 0, 0.68));
        bubbleNode.style.opacity = `${clamp01(p * 5).toFixed(3)}`;
        bubbleNode.style.transform = `translate3d(0px, ${yDelta.toFixed(2)}px, 0px) scale(${scale.toFixed(4)})`;
      }

      // 3. Floating liquid glass quick-reaction emoji pill
      const rxNode = reactionRef.current as HTMLElement | null;
      if (rxNode?.style && isMsg) {
        const rxT = smoothRange(p, 0.08, 0.78);
        const rxScale = lerp(0.72, 1, p);
        const rxY = lerp(10, 0, rxT);
        rxNode.style.opacity = `${clamp01(rxT * 1.4).toFixed(3)}`;
        rxNode.style.transform = `translate3d(0px, ${rxY.toFixed(2)}px, 0px) scale(${rxScale.toFixed(4)})`;
      }

      // 4. Fixed-size sibling GPU Liquid Glass layer (clip-path tracks spring, zero map regen!)
      const leftClip = alignRight ? Math.max(0, MENU_W - curW) : 0;
      const rightClip = alignRight ? 0 : Math.max(0, MENU_W - curW);
      const bottomClip = Math.max(0, targetH - curH);
      const clipStr = `inset(0px ${rightClip.toFixed(1)}px ${bottomClip.toFixed(1)}px ${leftClip.toFixed(1)}px round ${curR.toFixed(1)}px)`;

      const glassNode = glassHostRef.current as HTMLElement | null;
      if (glassNode?.style) {
        glassNode.style.setProperty("--lg-clip", clipStr);
        glassNode.style.clipPath = clipStr;
        (glassNode.style as any).webkitClipPath = clipStr;
        glassNode.style.opacity = `${opGlass.toFixed(3)}`;
      }

      const shadowNode = shadowRef.current as HTMLElement | null;
      if (shadowNode?.style) {
        shadowNode.style.width = `${curW.toFixed(1)}px`;
        shadowNode.style.height = `${curH.toFixed(1)}px`;
        shadowNode.style.borderRadius = `${curR.toFixed(1)}px`;
        shadowNode.style.opacity = `${opGlass.toFixed(3)}`;
      }

      const rimNode = rimRef.current as HTMLElement | null;
      if (rimNode?.style) {
        rimNode.style.width = `${curW.toFixed(1)}px`;
        rimNode.style.height = `${curH.toFixed(1)}px`;
        rimNode.style.borderRadius = `${curR.toFixed(1)}px`;
        rimNode.style.opacity = `${opGlass.toFixed(3)}`;
      }

      const cardNode = cardRef.current as HTMLElement | null;
      if (cardNode?.style) {
        cardNode.style.width = `${curW.toFixed(1)}px`;
        cardNode.style.height = `${curH.toFixed(1)}px`;
        cardNode.style.borderRadius = `${curR.toFixed(1)}px`;
        cardNode.style.opacity = `${opGlass.toFixed(3)}`;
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
          contentNode.style.transformOrigin = alignRight ? "top right" : "top left";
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

      const msgTarget = (e.target as HTMLElement)?.closest?.("[data-msg-id], [data-msgid]") as HTMLElement | null;
      if (msgTarget) {
        const msgId =
          msgTarget.getAttribute("data-msg-id") ||
          msgTarget.getAttribute("data-msgid") ||
          (msgTarget as any)?.dataset?.msgId ||
          (msgTarget as any)?.dataset?.msgid;
        if (msgId) {
          const domRect = msgTarget.getBoundingClientRect();
          lastMenuOpenTime = Date.now();
          window.dispatchEvent(
            new CustomEvent("resolve_and_open_msg_context_menu", {
              detail: {
                x: e.clientX,
                y: e.clientY,
                msgId,
                rect: {
                  top: domRect.top,
                  left: domRect.left,
                  width: domRect.width,
                  height: domRect.height,
                },
              },
            })
          );
          return;
        }
      }

      lastMenuOpenTime = Date.now();
      setMenuType("app");
      setMsgData(null);
      setIsGroupMsg(false);
      setMyReaction("");
      setBubbleStyleInfo(null);
      openMenuAt(e.clientX, e.clientY, "app");
    };

    let bgLongPressTimer: any = null;
    let bgStartX = 0;
    let bgStartY = 0;

    const handleBgTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        if (bgLongPressTimer) {
          clearTimeout(bgLongPressTimer);
          bgLongPressTimer = null;
        }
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
        setMyReaction("");
        setBubbleStyleInfo(null);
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
      const { x, y, type, item, isGroup, rect, myReaction: rx, bubbleBg, bubbleTextColor } = e.detail || {};
      const resolvedType = type === "message" ? "message" : "app";
      let resolvedRect: BubbleRect | null = rect || null;
      if (resolvedType === "message" && !resolvedRect && item?.id) {
        try {
          const el = document.querySelector(`[data-msg-id="${item.id}"], [data-msgid="${item.id}"]`) as HTMLElement | null;
          if (el) {
            const dr = el.getBoundingClientRect();
            resolvedRect = { top: dr.top, left: dr.left, width: dr.width, height: dr.height };
          }
        } catch {}
      }
      setMenuType(resolvedType);
      setMsgData(item || null);
      setIsGroupMsg(!!isGroup);
      setMyReaction(rx || "");
      setBubbleStyleInfo(bubbleBg || bubbleTextColor ? { bg: bubbleBg, textColor: bubbleTextColor } : null);
      openMenuAt(x || 100, y || 100, resolvedType, resolvedRect, item);
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (Date.now() - lastMenuOpenTime < 450) return;
      const target = e?.target as HTMLElement | null;
      if (target?.closest?.("[data-ala-context-menu]")) return;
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
  const isMsgFocus = menuType === "message" && !!msgData;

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

  const handleSelectReaction = (emoji: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(14);
    } catch {}
    if (msgData?.id) {
      window.dispatchEvent(
        new CustomEvent("ala_message_react", {
          detail: { msgId: msgData.id, emoji },
        })
      );
    }
    closeMenu();
  };

  const textCol = isLight ? "#111827" : "#f5f5f7";
  const mutedCol = isLight ? "rgba(0,0,0,0.56)" : "rgba(255,255,255,0.62)";
  const iconCol = isLight ? "#1f2937" : "rgba(245,245,247,0.92)";
  const hoverBg = isLight ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.12)";
  const dividerCol = isLight ? "rgba(0,0,0,0.09)" : "rgba(255,255,255,0.12)";
  const chipBg = isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.12)";

  const hoverHandlers = (id: string) => ({
    onMouseEnter: () => setHoveredId(id),
    onMouseLeave: () => setHoveredId((prev) => (prev === id ? null : prev)),
  });

  const renderHighlightedBubble = () => {
    if (!isMsgFocus || !bubbleLayout || !msgData) return null;

    const isMe = !!msgData.isMe;
    const screenW = typeof window !== "undefined" ? window.innerWidth : 360;
    const defaultBg = isMe
      ? (theme.id === "pink" ? "#ec4899" : isAmoled ? "#1e293b" : (theme.accent || "#0ea5e9"))
      : (isLight ? "rgba(255,255,255,0.96)" : isAmoled ? "#18181c" : "rgba(38, 40, 48, 0.96)");
    const bg = bubbleStyleInfo?.bg || defaultBg;
    const fg = bubbleStyleInfo?.textColor || (isMe ? "#ffffff" : isLight ? "#111827" : "#f5f5f7");
    const isMediaSticker = msgData.type === "sticker";
    const isImage = msgData.type === "image";
    const isVideo = msgData.type === "video";
    const isAudio = msgData.type === "audio";
    const isFile = msgData.type === "document" || msgData.type === "file";

    const rawText = typeof msgData.text === "string" ? msgData.text : "";
    const lowerUrl = rawText.split("?")[0].toLowerCase();
    const isJsonSticker = isMediaSticker && (lowerUrl.endsWith(".json") || rawText.toLowerCase().includes(".json"));
    const isVideoSticker =
      isMediaSticker &&
      (lowerUrl.endsWith(".webm") || lowerUrl.endsWith(".mp4") || rawText.toLowerCase().includes(".webm"));
    const stickerSize = Math.max(120, Math.min(185, bubbleLayout.width || 165));

    const maxBubbleW = Math.min(screenW - 28, Math.max(bubbleLayout.width, 240));
    const replyContent = typeof msgData.reply_to_content === "string" ? msgData.reply_to_content : "";
    const replyLower = replyContent.split("?")[0].toLowerCase();
    const replyIsUrl = replyContent.startsWith("http");
    const replyIsJson = replyIsUrl && (replyLower.endsWith(".json") || replyContent.toLowerCase().includes(".json"));
    const replyIsWebm = replyIsUrl && (replyLower.endsWith(".webm") || replyLower.endsWith(".mp4"));

    const renderReplyPreview = () => {
      if (!msgData.reply_to_id) return null;
      return (
        <View
          style={{
            marginBottom: 6,
            paddingHorizontal: 8,
            paddingVertical: 5,
            borderRadius: 10,
            borderLeftWidth: 3,
            borderLeftColor: isMe ? "rgba(255,255,255,0.72)" : (theme.accent || "#5865F2"),
            backgroundColor: isMe
              ? "rgba(0,0,0,0.18)"
              : isLight
                ? "rgba(0,0,0,0.06)"
                : "rgba(255,255,255,0.08)",
            minWidth: 110,
          }}
        >
          {msgData.reply_to_sender ? (
            <Text
              style={{
                fontSize: 11.5,
                fontWeight: "700",
                fontFamily: "Josefin Sans",
                color: isMe ? "rgba(255,255,255,0.92)" : (theme.accent || "#6366f1"),
                marginBottom: 2,
              }}
              numberOfLines={1}
            >
              {msgData.reply_to_sender}
            </Text>
          ) : null}
          {replyIsUrl ? (
            replyIsJson ? (
              <LottieSticker url={replyContent} size={44} />
            ) : replyIsWebm ? (
              <video
                src={replyContent}
                autoPlay
                loop
                muted
                playsInline
                style={{ width: 44, height: 44, borderRadius: 6, objectFit: "contain", pointerEvents: "none" }}
              />
            ) : (
              <Image
                source={{ uri: replyContent }}
                style={{ width: 44, height: 44, borderRadius: 6 }}
                resizeMode="cover"
              />
            )
          ) : (
            <Text
              style={{
                fontSize: 12.5,
                fontFamily: "Josefin Sans",
                color: isMe ? "rgba(255,255,255,0.82)" : mutedCol,
              }}
              numberOfLines={2}
            >
              {replyContent || "Message"}
            </Text>
          )}
        </View>
      );
    };

    return (
      <View
        ref={bubbleRef}
        pointerEvents="none"
        {...({ "data-ala-context-menu": "true" } as any)}
        onLayout={(e) => {
          const h = Math.ceil(e.nativeEvent.layout.height);
          if (h > 10 && Math.abs(h - actualBubbleH) > 2) {
            setActualBubbleH(h);
          }
        }}
        style={[
          styles.bubbleCloneWrap,
          {
            top: bubbleLayout.targetTop,
            left: isMe ? undefined : bubbleLayout.left,
            right: isMe ? Math.max(14, screenW - bubbleLayout.left - bubbleLayout.width) : undefined,
            maxWidth: maxBubbleW,
            alignItems: isMe ? "flex-end" : "flex-start",
            opacity: 0,
            transformOrigin: isMe ? "right center" : "left center",
          } as any,
        ]}
      >
        {isMediaSticker && rawText ? (
          <View
            style={{
              width: stickerSize,
              height: stickerSize,
              alignItems: "center",
              justifyContent: "center",
              filter: "drop-shadow(0 14px 28px rgba(0,0,0,0.45))",
            } as any}
          >
            {isJsonSticker ? (
              <LottieSticker url={rawText} size={stickerSize} />
            ) : isVideoSticker ? (
              <video
                src={rawText}
                autoPlay
                loop
                muted
                playsInline
                style={{
                  width: stickerSize,
                  height: stickerSize,
                  objectFit: "contain",
                  pointerEvents: "none",
                }}
              />
            ) : (
              <Image
                source={{ uri: rawText }}
                style={{ width: stickerSize, height: stickerSize }}
                resizeMode="contain"
              />
            )}
          </View>
        ) : isImage && rawText ? (
          <View
            style={[
              styles.bubbleCloneBox,
              {
                padding: 4,
                backgroundColor: bg,
                borderRadius: 20,
                overflow: "hidden",
                boxShadow: "0 18px 46px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.16)",
              } as any,
            ]}
          >
            {renderReplyPreview()}
            <Image
              source={{ uri: rawText }}
              style={{
                width: Math.max(120, Math.min(280, bubbleLayout.width - 8)),
                height: Math.max(90, Math.min(240, bubbleLayout.height - 8)),
                borderRadius: 16,
              }}
              resizeMode="cover"
            />
          </View>
        ) : (
          <View
            style={[
              styles.bubbleCloneBox,
              {
                backgroundColor: bg,
                borderTopLeftRadius: 18,
                borderTopRightRadius: 18,
                borderBottomLeftRadius: isMe ? 18 : 6,
                borderBottomRightRadius: isMe ? 6 : 18,
                maxWidth: maxBubbleW,
                boxShadow: isLight
                  ? "0 16px 42px rgba(0,0,0,0.18), 0 0 0 1px rgba(255,255,255,0.45)"
                  : "0 18px 48px rgba(0,0,0,0.52), 0 0 0 1px rgba(255,255,255,0.16)",
              } as any,
            ]}
          >
            {renderReplyPreview()}
            {isAudio ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 }}>
                <Mic size={16} color={fg} />
                <Text style={{ color: fg, fontFamily: "Josefin Sans", fontSize: 14.5 }}>
                  Voice message
                </Text>
              </View>
            ) : isVideo && rawText ? (
              <video
                src={rawText}
                muted
                playsInline
                style={{
                  width: Math.max(140, Math.min(260, bubbleLayout.width)),
                  maxHeight: 200,
                  borderRadius: 12,
                  objectFit: "cover",
                  pointerEvents: "none",
                }}
              />
            ) : isFile ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 }}>
                <FileIcon size={16} color={fg} />
                <Text style={{ color: fg, fontFamily: "Josefin Sans", fontSize: 14.5 }} numberOfLines={1}>
                  Attachment
                </Text>
              </View>
            ) : (
              <Text
                style={{
                  color: fg,
                  fontFamily: msgData.custom_font || "Josefin Sans",
                  fontSize: 15,
                  lineHeight: 21,
                }}
                numberOfLines={10}
              >
                {rawText || "Message"}
              </Text>
            )}
            {msgData.time ? (
              <Text
                style={{
                  color: isMe ? "rgba(255,255,255,0.72)" : mutedCol,
                  fontSize: 10.5,
                  fontFamily: "Josefin Sans",
                  alignSelf: "flex-end",
                  marginTop: 4,
                }}
              >
                {msgData.time}
              </Text>
            ) : null}
          </View>
        )}
      </View>
    );
  };

  const renderMenuBody = () =>
    menuType === "message" && msgData ? (
      <>
        <TouchableOpacity style={[styles.menuItem, hoveredId === "reply" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("reply")} activeOpacity={0.68} {...hoverHandlers("reply")}>
          <View style={styles.iconSlot}><Reply size={18} strokeWidth={1.85} color={iconCol} /></View>
          <Text style={[styles.menuText, { color: textCol }, !isLight && styles.darkTextShadow]}>Reply</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.menuItem, hoveredId === "pin" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("pin")} activeOpacity={0.68} {...hoverHandlers("pin")}>
          <View style={styles.iconSlot}><Pin size={18} strokeWidth={1.85} color={iconCol} /></View>
          <Text style={[styles.menuText, { color: textCol }, !isLight && styles.darkTextShadow]}>Pin message</Text>
        </TouchableOpacity>

        {!isGroupMsg && (
          <TouchableOpacity style={[styles.menuItem, hoveredId === "mem" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("save_memory")} activeOpacity={0.68} {...hoverHandlers("mem")}>
            <View style={styles.iconSlot}><Heart size={18} strokeWidth={1.85} color={iconCol} /></View>
            <Text style={[styles.menuText, { color: textCol }, !isLight && styles.darkTextShadow]}>Save to memories</Text>
          </TouchableOpacity>
        )}

        {!isGroupMsg && (
          <TouchableOpacity style={[styles.menuItem, hoveredId === "note" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("save_note")} activeOpacity={0.68} {...hoverHandlers("note")}>
            <View style={styles.iconSlot}><FileText size={18} strokeWidth={1.85} color={iconCol} /></View>
            <Text style={[styles.menuText, { color: textCol }, !isLight && styles.darkTextShadow]}>Save to notes</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={[styles.menuItem, hoveredId === "copy" && { backgroundColor: hoverBg }]} onPress={handleCopyText} activeOpacity={0.68} {...hoverHandlers("copy")}>
          <View style={styles.iconSlot}>
            {copied ? <Check size={18} strokeWidth={2} color="#30d158" /> : <Copy size={18} strokeWidth={1.85} color={iconCol} />}
          </View>
          <Text style={[styles.menuText, { color: copied ? "#30d158" : textCol }, !isLight && styles.darkTextShadow]}>
            {copied ? "Copied" : "Copy text"}
          </Text>
        </TouchableOpacity>

        <View style={[styles.divider, { backgroundColor: dividerCol }]} />

        {msgData.isMe ? (
          <>
            <TouchableOpacity style={[styles.menuItem, hoveredId === "edit" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("edit")} activeOpacity={0.68} {...hoverHandlers("edit")}>
              <View style={styles.iconSlot}><Edit2 size={18} strokeWidth={1.85} color={iconCol} /></View>
              <Text style={[styles.menuText, { color: textCol }, !isLight && styles.darkTextShadow]}>Edit message</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.menuItem, hoveredId === "del" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("delete")} activeOpacity={0.68} {...hoverHandlers("del")}>
              <View style={styles.iconSlot}><Trash2 size={18} strokeWidth={1.85} color="#ff453a" /></View>
              <Text style={[styles.menuText, { color: "#ff453a" }]}>Delete message</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity style={[styles.menuItem, hoveredId === "prof" && { backgroundColor: hoverBg }]} onPress={() => handleMsgAction("profile")} activeOpacity={0.68} {...hoverHandlers("prof")}>
            <View style={styles.iconSlot}><User size={18} strokeWidth={1.85} color={iconCol} /></View>
            <Text style={[styles.menuText, { color: textCol }, !isLight && styles.darkTextShadow]}>Sender info</Text>
          </TouchableOpacity>
        )}
      </>
    ) : (
      <>
        <TouchableOpacity style={[styles.menuItem, hoveredId === "refresh" && { backgroundColor: hoverBg }]} onPress={handleRefresh} activeOpacity={0.68} {...hoverHandlers("refresh")}>
          <View style={styles.iconSlot}><RotateCw size={18} strokeWidth={1.85} color={iconCol} /></View>
          <Text style={[styles.menuText, { color: textCol }, !isLight && styles.darkTextShadow]}>Refresh</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.menuItem, hoveredId === "fs" && { backgroundColor: hoverBg }]} onPress={toggleFullscreen} activeOpacity={0.68} {...hoverHandlers("fs")}>
          <View style={styles.iconSlot}>
            {isFullscreen ? <Minimize2 size={18} strokeWidth={1.85} color={iconCol} /> : <Maximize2 size={18} strokeWidth={1.85} color={iconCol} />}
          </View>
          <Text style={[styles.menuText, { color: textCol }, !isLight && styles.darkTextShadow]}>
            {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.menuItem, hoveredId === "home" && { backgroundColor: hoverBg }]} onPress={handleGoHome} activeOpacity={0.68} {...hoverHandlers("home")}>
          <View style={styles.iconSlot}><MessageSquare size={18} strokeWidth={1.85} color={iconCol} /></View>
          <Text style={[styles.menuText, { color: textCol }, !isLight && styles.darkTextShadow]}>Home</Text>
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
      {/* Full-screen iOS frosted blur overlay (for held messages) or light tap catcher (for app menu) */}
      <Pressable
        ref={backdropRef}
        style={[
          styles.overlay,
          isMsgFocus
            ? ({
                backgroundColor: isLight
                  ? "rgba(240, 244, 250, 0.28)"
                  : "rgba(6, 8, 14, 0.36)",
                backdropFilter: "blur(18px) saturate(145%)",
                WebkitBackdropFilter: "blur(18px) saturate(145%)",
                opacity: 0,
                willChange: "opacity",
              } as any)
            : ({
                backgroundColor: "rgba(0, 0, 0, 0.06)",
                opacity: 0,
              } as any),
        ]}
        onPress={closeMenu}
      />

      {/* Highlighted unblurred elevated message bubble above the frosted blur */}
      {renderHighlightedBubble()}

      {/* Floating Liquid Glass Quick-Reaction Emoji Pill */}
      {isMsgFocus && reactionPos && (
        <View
          ref={reactionRef}
          {...({ "data-ala-context-menu": "true" } as any)}
          {...alaGlassHostProps}
          style={[
            styles.reactionPill,
            {
              left: reactionPos.x,
              top: reactionPos.y,
              borderRadius: showMoreReactions ? 24 : 999,
              backgroundColor: isLight ? "rgba(255, 255, 255, 0.28)" : "rgba(22, 24, 34, 0.28)",
              boxShadow: isLight
                ? "0 16px 40px rgba(0,0,0,0.16), inset 0 1px 0 rgba(255,255,255,0.85)"
                : "0 18px 46px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.22)",
              opacity: 0,
              transformOrigin: anchorRight ? "right bottom" : "left bottom",
            } as any,
            alaGlassHostStyle,
          ]}
        >
          <AlaGlassLayer
            surface="liquid"
            tint={isLight ? 0.16 : 0.20}
            blur={3}
            thickness={0.68}
            saturation={1.9}
            rimShine={isLight ? 0.85 : 0.72}
            optics={{
              tintColor: isLight ? "rgb(255, 255, 255)" : "rgb(18, 20, 30)",
              refraction: 1.75,
              dispersion: 0.26,
            }}
          />
          <View style={styles.reactionRow}>
            {PRIMARY_REACTIONS.map((emoji) => {
              const selected = myReaction === emoji;
              return (
                <TouchableOpacity
                  key={emoji}
                  onPress={() => handleSelectReaction(emoji)}
                  activeOpacity={0.72}
                  style={[
                    styles.reactionBtn,
                    selected && {
                      backgroundColor: isLight ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.22)",
                    },
                  ]}
                >
                  <Text style={styles.reactionEmoji}>{emoji}</Text>
                </TouchableOpacity>
              );
            })}
            <TouchableOpacity
              onPress={() => setShowMoreReactions((v) => !v)}
              activeOpacity={0.72}
              style={[
                styles.reactionPlusBtn,
                {
                  backgroundColor: isLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.16)",
                },
              ]}
            >
              <Plus
                size={16}
                strokeWidth={2.2}
                color={isLight ? "#1f2937" : "#f5f5f7"}
                style={showMoreReactions ? ({ transform: "rotate(45deg)" } as any) : undefined}
              />
            </TouchableOpacity>
          </View>
          {showMoreReactions && (
            <View style={[styles.reactionRow, { marginTop: 4, flexWrap: "wrap", justifyContent: "center" }]}>
              {EXTRA_REACTIONS.map((emoji) => {
                const selected = myReaction === emoji;
                return (
                  <TouchableOpacity
                    key={emoji}
                    onPress={() => handleSelectReaction(emoji)}
                    activeOpacity={0.72}
                    style={[
                      styles.reactionBtn,
                      { width: 34, height: 34 },
                      selected && {
                        backgroundColor: isLight ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.22)",
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 19 }}>{emoji}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      )}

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

      {/* Sibling drop-shadow layer (unclipped by glass clip-path) */}
      <View
        ref={shadowRef}
        pointerEvents="none"
        style={[
          styles.shadowLayer,
          {
            top: pos.y,
            left: anchorRight ? undefined : pos.x,
            right: anchorRight ? Math.max(14, (typeof window !== "undefined" ? window.innerWidth : 360) - pos.x - MENU_W) : undefined,
            width: SEED_SIZE,
            height: SEED_SIZE,
            borderRadius: SEED_SIZE * 0.5,
            opacity: 0,
            boxShadow: isLight
              ? "0 22px 54px rgba(0,0,0,0.18), 0 4px 14px rgba(0,0,0,0.08)"
              : "0 24px 60px rgba(0,0,0,0.52), 0 4px 16px rgba(0,0,0,0.28)",
            willChange: "width, height, border-radius, opacity",
          } as any,
        ]}
      />

      {/* Sibling TRUE GPU Liquid Glass layer (fixed size so displacement map generates ONCE!) */}
      <View
        ref={glassHostRef}
        pointerEvents="none"
        {...alaGlassHostProps}
        style={[
          styles.glassLayer,
          {
            top: pos.y,
            left: anchorRight ? undefined : pos.x,
            right: anchorRight ? Math.max(14, (typeof window !== "undefined" ? window.innerWidth : 360) - pos.x - MENU_W) : undefined,
            width: MENU_W,
            height: measuredH,
            borderRadius: 24,
            opacity: 0,
            backgroundColor: isLight ? "rgba(255, 255, 255, 0.22)" : "rgba(18, 20, 28, 0.22)",
            willChange: "opacity, clip-path",
          } as any,
          alaGlassHostStyle,
        ]}
      >
        <AlaGlassLayer
          surface="liquid"
          tint={isLight ? 0.16 : 0.20}
          blur={3}
          thickness={0.62}
          saturation={1.85}
          rimShine={isLight ? 0.85 : 0.72}
          optics={{
            tintColor: isLight ? "rgb(255, 255, 255)" : "rgb(16, 18, 26)",
            refraction: isLight ? 1.55 : 1.7,
            dispersion: isLight ? 0.22 : 0.26,
          }}
        />
      </View>

      {/* Whisper-thin specular rim that tracks the morphing capsule */}
      <View
        ref={rimRef}
        pointerEvents="none"
        style={[
          styles.rimLayer,
          {
            top: pos.y,
            left: anchorRight ? undefined : pos.x,
            right: anchorRight ? Math.max(14, (typeof window !== "undefined" ? window.innerWidth : 360) - pos.x - MENU_W) : undefined,
            width: SEED_SIZE,
            height: SEED_SIZE,
            borderRadius: SEED_SIZE * 0.5,
            opacity: 0,
            borderColor: isLight ? "rgba(255,255,255,0.62)" : "rgba(255,255,255,0.22)",
            boxShadow: isLight
              ? "inset 0 1px 0 rgba(255,255,255,0.88), inset 0 -1px 0 rgba(255,255,255,0.28)"
              : "inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -1px 0 rgba(255,255,255,0.06)",
            willChange: "width, height, border-radius, opacity",
          } as any,
        ]}
      />

      {/* Interactive Menu Content clipped to morphing capsule */}
      <View
        ref={cardRef}
        {...({ "data-ala-context-menu": "true" } as any)}
        style={[
          styles.menuCard,
          {
            top: pos.y,
            left: anchorRight ? undefined : pos.x,
            right: anchorRight ? Math.max(14, (typeof window !== "undefined" ? window.innerWidth : 360) - pos.x - MENU_W) : undefined,
            width: SEED_SIZE,
            height: SEED_SIZE,
            borderRadius: SEED_SIZE * 0.5,
            opacity: 0,
            contain: "layout paint",
            willChange: "width, height, border-radius, opacity",
          } as any,
        ]}
      >
        <View
          ref={contentRef}
          style={[
            styles.contentWrap,
            {
              width: MENU_W,
              left: anchorRight ? undefined : 0,
              right: anchorRight ? 0 : undefined,
              opacity: 0,
              willChange: "opacity, transform, filter",
            } as any,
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
    position: "fixed" as any,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99995,
    elevation: 100,
    ...(Platform.OS === "web" ? ({ touchAction: "none" } as any) : {}),
  },
  bubbleCloneWrap: {
    position: "fixed" as any,
    zIndex: 99998,
    pointerEvents: "none" as any,
  },
  bubbleCloneBox: {
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  reactionPill: {
    position: "fixed" as any,
    zIndex: 100002,
    paddingHorizontal: 8,
    paddingVertical: 5,
    overflow: "hidden",
  },
  reactionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  reactionBtn: {
    width: 38,
    height: 38,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web" ? ({ cursor: "pointer", transition: "transform 0.14s ease, background-color 0.14s ease" } as any) : {}),
  },
  reactionEmoji: {
    fontSize: 22,
  },
  reactionPlusBtn: {
    width: 30,
    height: 30,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 2,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  measurer: {
    position: "fixed" as any,
    top: -9999,
    left: -9999,
    opacity: 0,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  shadowLayer: {
    position: "fixed" as any,
    zIndex: 99997,
    backgroundColor: "transparent",
  },
  glassLayer: {
    position: "fixed" as any,
    zIndex: 99999,
    overflow: "hidden",
  },
  rimLayer: {
    position: "fixed" as any,
    zIndex: 100001,
    borderWidth: 1,
  },
  menuCard: {
    position: "fixed" as any,
    overflow: "hidden",
    zIndex: 100000,
    elevation: 101,
    backgroundColor: "transparent",
  } as any,
  contentWrap: {
    position: "absolute",
    top: 0,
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
  darkTextShadow: {
    textShadow: "0 1px 6px rgba(0,0,0,0.40)",
  } as any,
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
