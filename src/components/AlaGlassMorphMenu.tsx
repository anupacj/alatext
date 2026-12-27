import React, { useEffect, useRef, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ViewStyle,
} from "react-native";
import { MoreVertical } from "lucide-react-native";
import { AlaGlassLayer, alaGlassHostProps, alaGlassHostStyle } from "./AlaLiquidGlass";
import {
  MENU_PHYSICS,
  MENU_SPRINGS,
  clamp01,
  lerp,
  smoothRange,
  stepSpring,
  type SpringState,
} from "../lib/liquidGlassMenuPhysics";

export type AlaGlassMenuItem = {
  id: string;
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  destructive?: boolean;
  dividerBefore?: boolean;
  onPress: () => void;
};

export type AlaGlassMorphMenuProps = {
  open: boolean;
  onClose: () => void;
  items: AlaGlassMenuItem[];
  isDark?: boolean;
  buttonSize?: number;
  menuWidth?: number;
  top?: number;
  right?: number;
  showMorphIcon?: boolean;
  iconColor?: string;
  style?: ViewStyle;
};

/**
 * Apple iOS 26 / bilalgursen/liquid-glass Menu using:
 * 1. TRUE GPU Snell's Law capsule refraction via sibling `<AlaGlassLayer />`
 *    (zero Backdrop Root isolation, zero SVG displacement map regeneration mid-spring!)
 * 2. EXACT `MENU` multi-spring physics from `engine.ts` (Glass HQ's liquid-glass 0.0.2):
 *    - Separate `reach` / `size` vertical and horizontal springs (leading edge overshoots and settles)
 *    - Pill corners hold until pace 0.55, easing to 24px by 0.85
 *    - Trigger icon fades with 3px blur between 0.01–0.12
 *    - Content emerges from 8px blur & 1.22x zoom (0.30–0.70 opacity, 0.45–1.00 zoom)
 *    - Close fades content in 120ms and collapses glass smoothly in ~0.42s
 */
export default function AlaGlassMorphMenu({
  open,
  onClose,
  items,
  isDark = true,
  buttonSize = 46,
  menuWidth = 248,
  top = 0,
  right = 10,
  showMorphIcon = false,
  iconColor = "#ffffff",
  style,
}: AlaGlassMorphMenuProps) {
  const [mounted, setMounted] = useState(open);
  const [measuredH, setMeasuredH] = useState(Math.max(140, items.length * 46 + 16));
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const glassHostRef = useRef<any>(null);
  const shadowRef = useRef<any>(null);
  const rimRef = useRef<any>(null);
  const panelRef = useRef<any>(null);
  const contentRef = useRef<any>(null);
  const ghostRef = useRef<any>(null);
  const measuredHRef = useRef(measuredH);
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
    h: { x: buttonSize, v: 0 },
    w: { x: buttonSize, v: 0 },
    offsetY: { x: 0, v: 0 },
    offsetX: { x: 0, v: 0 },
    rafId: 0,
    lastT: 0,
    closeStartT: 0,
    wasOpen: false,
  });

  useEffect(() => {
    if (open) {
      setMounted(true);
    }
  }, [open]);

  useEffect(() => {
    if (!mounted) return;
    const st = springsRef.current;

    if (Platform.OS !== "web") {
      if (!open) setMounted(false);
      return;
    }

    if (open && !st.wasOpen) {
      st.wasOpen = true;
      st.closeStartT = 0;
      st.pace = { x: 0, v: 0 };
      st.w = { x: buttonSize, v: 0 };
      st.h = { x: buttonSize, v: 0 };
      st.offsetX = { x: 0, v: 0 };
      st.offsetY = { x: 0, v: 0 };
    } else if (!open && st.wasOpen) {
      st.wasOpen = false;
      st.closeStartT = performance.now();
    }

    if (st.rafId) cancelAnimationFrame(st.rafId);
    st.lastT = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - st.lastT) / 1000));
      st.lastT = now;
      const targetH = measuredHRef.current;

      if (open) {
        stepSpring(st.pace, 1, MENU_SPRINGS.openPace, dt);
        stepSpring(st.h, targetH, MENU_SPRINGS.size, dt);
        stepSpring(st.w, menuWidth, MENU_SPRINGS.sizeAcross, dt);
        stepSpring(st.offsetY, 1, MENU_SPRINGS.reach, dt);
        stepSpring(st.offsetX, 1, MENU_SPRINGS.reachAcross, dt);
      } else {
        stepSpring(st.pace, 0, MENU_SPRINGS.closePace, dt);
        stepSpring(st.h, buttonSize, MENU_SPRINGS.closePace, dt);
        stepSpring(st.w, buttonSize, MENU_SPRINGS.closePace, dt);
        stepSpring(st.offsetY, 0, MENU_SPRINGS.closePace, dt);
        stepSpring(st.offsetX, 0, MENU_SPRINGS.closePace, dt);
      }

      const p = st.pace.x;
      const throwY = open ? (st.offsetY.x - 1) * 14 : 0;
      const throwX = open ? (st.offsetX.x - 1) * 8 : 0;
      const curW = Math.max(buttonSize * 0.9, st.w.x + Math.max(0, throwX));
      const curH = Math.max(buttonSize * 0.9, st.h.x + Math.max(0, throwY));

      const roundT = smoothRange(p, MENU_PHYSICS.roundFrom, MENU_PHYSICS.roundUntil);
      const pillRadius = Math.min(curW, curH) * MENU_PHYSICS.round;
      const curR = lerp(pillRadius, 24, roundT);
      const opGlass = clamp01(p * 3.8);

      // Clip the fixed-size sibling GPU Liquid Glass layer from top-right anchor
      const leftClip = Math.max(0, menuWidth - curW);
      const bottomClip = Math.max(0, targetH - curH);
      const clipStr = `inset(0px 0px ${bottomClip.toFixed(1)}px ${leftClip.toFixed(1)}px round ${curR.toFixed(1)}px)`;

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

      const panelNode = panelRef.current as HTMLElement | null;
      if (panelNode?.style) {
        panelNode.style.width = `${curW.toFixed(1)}px`;
        panelNode.style.height = `${curH.toFixed(1)}px`;
        panelNode.style.borderRadius = `${curR.toFixed(1)}px`;
        panelNode.style.opacity = `${opGlass.toFixed(3)}`;
      }

      const ghostNode = ghostRef.current as HTMLElement | null;
      if (ghostNode?.style) {
        const labelGone = smoothRange(p, MENU_PHYSICS.labelFrom, MENU_PHYSICS.labelTo);
        ghostNode.style.opacity = `${(1 - labelGone).toFixed(3)}`;
        ghostNode.style.filter = `blur(${(labelGone * MENU_PHYSICS.labelBlur).toFixed(2)}px)`;
        ghostNode.style.transform = `scale(${(1 - labelGone * 0.35).toFixed(3)})`;
      }

      const contentNode = contentRef.current as HTMLElement | null;
      if (contentNode?.style) {
        if (open) {
          const op = smoothRange(p, MENU_PHYSICS.contentFrom, MENU_PHYSICS.contentTo);
          const zoomT = smoothRange(p, MENU_PHYSICS.contentZoomFrom, 1);
          const zoom = 1 + MENU_PHYSICS.contentZoom * (1 - zoomT);
          const blurPx = MENU_PHYSICS.contentBlur * (1 - op);
          contentNode.style.opacity = `${op.toFixed(3)}`;
          contentNode.style.filter = blurPx > 0.1 ? `blur(${blurPx.toFixed(2)}px)` : "none";
          contentNode.style.transform = `scale(${zoom.toFixed(3)})`;
          contentNode.style.transformOrigin = "top right";
        } else {
          const elapsed = (now - st.closeStartT) / 1000;
          const fadeOut = 1 - clamp01(elapsed / MENU_PHYSICS.closeFade);
          contentNode.style.opacity = `${fadeOut.toFixed(3)}`;
          contentNode.style.filter = fadeOut < 0.99 ? `blur(${((1 - fadeOut) * 6).toFixed(2)}px)` : "none";
        }
      }

      const settled = open
        ? Math.abs(1 - p) < 0.002 &&
          Math.abs(st.pace.v) < 0.01 &&
          Math.abs(targetH - st.h.x) < 0.4 &&
          Math.abs(menuWidth - st.w.x) < 0.4 &&
          Math.abs(1 - st.offsetY.x) < 0.005
        : p < 0.008 && Math.abs(st.h.x - buttonSize) < 0.8 && Math.abs(st.w.x - buttonSize) < 0.8;

      if (!settled) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        st.rafId = 0;
        if (!open) setMounted(false);
      }
    };

    st.rafId = requestAnimationFrame(tick);
    return () => {
      if (st.rafId) cancelAnimationFrame(st.rafId);
    };
  }, [open, mounted, buttonSize, menuWidth]);

  if (!mounted) return null;

  const isWeb = Platform.OS === "web";
  const textCol = isDark ? "#f5f5f7" : "#111827";
  const subCol = isDark ? "rgba(255,255,255,0.58)" : "rgba(0,0,0,0.55)";
  const hoverBg = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.07)";
  const dividerCol = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.09)";
  const nativeBg = isDark ? "rgba(28, 28, 34, 0.88)" : "rgba(248, 248, 252, 0.92)";

  return (
    <>
      <Pressable
        style={[StyleSheet.absoluteFill, { zIndex: 9990 }]}
        onPress={onClose}
      />

      {/* Hidden natural-height measurer */}
      <View
        pointerEvents="none"
        onLayout={(e) => {
          const h = Math.ceil(e.nativeEvent.layout.height);
          if (h > 40 && Math.abs(h - measuredH) > 1) setMeasuredH(h);
        }}
        style={[styles.measurer, { width: menuWidth }]}
      >
        {items.map((item) => (
          <View key={item.id}>
            {item.dividerBefore && <View style={styles.divider} />}
            <View style={styles.item}>
              <View style={styles.iconSlot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.itemLabel}>{item.label}</Text>
                {item.subtitle ? <Text style={styles.itemSub}>{item.subtitle}</Text> : null}
              </View>
            </View>
          </View>
        ))}
      </View>

      {/* Sibling drop-shadow layer (not clipped by glass clip-path) */}
      {isWeb && (
        <View
          ref={shadowRef}
          pointerEvents="none"
          style={[
            styles.shadowLayer,
            {
              top,
              right,
              width: buttonSize,
              height: buttonSize,
              borderRadius: buttonSize * 0.5,
              opacity: 0,
              boxShadow: isDark
                ? "0 22px 54px rgba(0,0,0,0.48), 0 4px 16px rgba(0,0,0,0.26)"
                : "0 18px 46px rgba(0,0,0,0.18), 0 4px 12px rgba(0,0,0,0.08)",
              willChange: "width, height, border-radius, opacity",
            } as any,
          ]}
        />
      )}

      {/* Sibling TRUE GPU Liquid Glass layer (fixed size so displacement map is generated ONCE!) */}
      {isWeb && (
        <View
          ref={glassHostRef}
          pointerEvents="none"
          {...alaGlassHostProps}
          style={[
            styles.glassLayer,
            {
              top,
              right,
              width: menuWidth,
              height: measuredH,
              borderRadius: 24,
              opacity: 0,
              backgroundColor: isDark ? "rgba(18, 20, 28, 0.22)" : "rgba(255, 255, 255, 0.22)",
              willChange: "opacity, clip-path",
            } as any,
            alaGlassHostStyle,
          ]}
        >
          <AlaGlassLayer
            surface="liquid"
            tint={isDark ? 0.20 : 0.16}
            blur={3}
            thickness={0.62}
            saturation={1.85}
            rimShine={isDark ? 0.72 : 0.85}
            optics={{
              tintColor: isDark ? "rgb(16, 18, 26)" : "rgb(255, 255, 255)",
              refraction: isDark ? 1.7 : 1.55,
              dispersion: isDark ? 0.26 : 0.22,
            }}
          />
        </View>
      )}

      {/* Crisp whisper-thin specular rim that tracks the morphing capsule */}
      {isWeb && (
        <View
          ref={rimRef}
          pointerEvents="none"
          style={[
            styles.rimLayer,
            {
              top,
              right,
              width: buttonSize,
              height: buttonSize,
              borderRadius: buttonSize * 0.5,
              opacity: 0,
              borderColor: isDark ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.62)",
              boxShadow: isDark
                ? "inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -1px 0 rgba(255,255,255,0.06)"
                : "inset 0 1px 0 rgba(255,255,255,0.88), inset 0 -1px 0 rgba(255,255,255,0.28)",
              willChange: "width, height, border-radius, opacity",
            } as any,
          ]}
        />
      )}

      {/* Interactive content panel clipped to the morphing capsule */}
      <View
        ref={panelRef}
        style={[
          styles.panel,
          {
            top,
            right,
            width: isWeb ? buttonSize : menuWidth,
            height: isWeb ? buttonSize : measuredH,
            borderRadius: isWeb ? buttonSize * 0.5 : 24,
            backgroundColor: isWeb ? "transparent" : nativeBg,
            borderWidth: isWeb ? 0 : 1,
            borderColor: isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.08)",
          },
          isWeb
            ? ({
                contain: "layout paint",
                willChange: "width, height, border-radius, opacity",
                opacity: 0,
              } as any)
            : null,
          style,
        ]}
      >
        {showMorphIcon && (
          <View
            ref={ghostRef}
            pointerEvents="none"
            style={[styles.triggerGhost, { width: buttonSize, height: buttonSize }]}
          >
            <MoreVertical size={20} color={iconColor} />
          </View>
        )}

        <View
          ref={contentRef}
          style={[
            styles.itemsContainer,
            { width: menuWidth },
            isWeb ? ({ opacity: 0, willChange: "opacity, transform, filter" } as any) : null,
          ]}
        >
          {items.map((item) => {
            const labelColor = item.destructive ? "#ff453a" : textCol;
            const isHovered = hoveredId === item.id;
            return (
              <View key={item.id}>
                {item.dividerBefore && (
                  <View style={[styles.divider, { backgroundColor: dividerCol }]} />
                )}
                <TouchableOpacity
                  style={[
                    styles.item,
                    isHovered && { backgroundColor: hoverBg },
                    isWeb
                      ? ({ cursor: "pointer", transition: "background-color 0.14s ease" } as any)
                      : null,
                  ]}
                  activeOpacity={0.68}
                  {...(isWeb
                    ? ({
                        onMouseEnter: () => setHoveredId(item.id),
                        onMouseLeave: () => setHoveredId((prev) => (prev === item.id ? null : prev)),
                      } as any)
                    : {})}
                  onPress={() => {
                    onClose();
                    item.onPress();
                  }}
                >
                  <View style={styles.iconSlot}>{item.icon}</View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.itemLabel,
                        { color: labelColor },
                        isWeb && isDark ? ({ textShadow: "0 1px 6px rgba(0,0,0,0.38)" } as any) : null,
                      ]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                    {item.subtitle ? (
                      <Text style={[styles.itemSub, { color: subCol }]} numberOfLines={1}>
                        {item.subtitle}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  shadowLayer: {
    position: "absolute",
    zIndex: 9993,
    backgroundColor: "transparent",
  },
  glassLayer: {
    position: "absolute",
    zIndex: 9994,
    overflow: "hidden",
  },
  rimLayer: {
    position: "absolute",
    zIndex: 9996,
    borderWidth: 1,
  },
  panel: {
    position: "absolute",
    zIndex: 9995,
    overflow: "hidden",
  },
  measurer: {
    position: "absolute",
    top: -9999,
    left: -9999,
    opacity: 0,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  itemsContainer: {
    position: "absolute",
    top: 0,
    right: 0,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  triggerGhost: {
    position: "absolute",
    top: 0,
    right: 0,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 3,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
  },
  iconSlot: {
    width: 22,
    height: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  itemLabel: {
    fontSize: 15,
    fontWeight: "500",
    fontFamily: "Josefin Sans",
    letterSpacing: 0.1,
  },
  itemSub: {
    fontSize: 11.5,
    fontFamily: "Josefin Sans",
    marginTop: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 5,
    marginHorizontal: 10,
  },
});
