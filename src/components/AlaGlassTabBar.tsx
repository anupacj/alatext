import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { BlurView } from "expo-blur";
import { AlaGlassLayer, alaGlassHostProps, alaGlassHostStyle } from "./AlaLiquidGlass";

export type AlaTabItem = {
  id: string;
  label: string;
  icon: (color: string, active: boolean) => React.ReactNode;
  badge?: boolean;
};

export type AlaGlassTabBarProps = {
  items: AlaTabItem[];
  activeId: string;
  onSelect: (id: string) => void;
  isDark?: boolean;
  accentColor?: string;
  width?: number;
  blurTargetRef?: any;
  style?: ViewStyle;
};

const BAR_PAD = 5;
const BAR_H = 62;
const LENS_H = BAR_H - BAR_PAD * 2; // 52px

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Apple iOS 26 Liquid Glass Tab Bar.
 * - Outer bar glass lives on a SIBLING backdrop layer (NOT an ancestor of the lens),
 *   so the sliding selection lens samples the REAL unblurred scrolling page directly —
 *   giving crystal-clear optical refraction with zero frosting!
 * - Press & drag horizontally across tabs; drag past either end and the ENTIRE bar
 *   rubber-band stretches after your finger, then springs cleanly back.
 */
export default function AlaGlassTabBar({
  items,
  activeId,
  onSelect,
  isDark = true,
  accentColor = "#38bdf8",
  width = 292,
  blurTargetRef,
  style,
}: AlaGlassTabBarProps) {
  const count = Math.max(1, items.length);
  const innerW = width - BAR_PAD * 2;
  const slotW = innerW / count;

  const activeIndex = Math.max(
    0,
    items.findIndex((it) => it.id === activeId)
  );
  const [previewIdx, setPreviewIdx] = useState(activeIndex);
  const [isDragging, setIsDragging] = useState(false);

  const lensX = useSharedValue(activeIndex * slotW);
  const lensLift = useSharedValue(0);
  const barOffsetX = useSharedValue(0);
  const barScaleX = useSharedValue(1);

  const draggingRef = useRef(false);
  const barLeftRef = useRef(0);
  const startClientXRef = useRef(0);
  const previewIdxRef = useRef(activeIndex);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    if (!draggingRef.current) {
      previewIdxRef.current = activeIndex;
      setPreviewIdx(activeIndex);
      lensX.value = withSpring(activeIndex * slotW, {
        damping: 17,
        stiffness: 260,
        mass: 0.78,
      });
    }
  }, [activeIndex, slotW, lensX]);

  const applyDragAt = useCallback(
    (clientX: number) => {
      const localX = clientX - barLeftRef.current - BAR_PAD;
      const rawCenter = localX - slotW * 0.5;
      const maxX = innerW - slotW;

      if (rawCenter < 0) {
        const damped = Math.max(-18, rawCenter * 0.28);
        lensX.value = 0;
        barOffsetX.value = damped * 0.55;
        barScaleX.value = 1 + Math.min(0.08, Math.abs(damped) / 220);
      } else if (rawCenter > maxX) {
        const damped = Math.min(18, (rawCenter - maxX) * 0.28);
        lensX.value = maxX;
        barOffsetX.value = damped * 0.55;
        barScaleX.value = 1 + Math.min(0.08, Math.abs(damped) / 220);
      } else {
        lensX.value = rawCenter;
        barOffsetX.value = withSpring(0, { damping: 20, stiffness: 320 });
        barScaleX.value = withSpring(1, { damping: 20, stiffness: 320 });
      }

      const idx = clamp(Math.floor(localX / slotW), 0, count - 1);
      if (idx !== previewIdxRef.current) {
        previewIdxRef.current = idx;
        setPreviewIdx(idx);
      }
    },
    [slotW, innerW, count, lensX, barOffsetX, barScaleX]
  );

  const finishDrag = useCallback(
    (clientX: number) => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      setIsDragging(false);

      const moved = Math.abs(clientX - startClientXRef.current);
      const localX = clientX - barLeftRef.current - BAR_PAD;
      const idx = clamp(Math.floor(localX / slotW), 0, count - 1);

      lensLift.value = withSpring(0, { damping: 16, stiffness: 260, mass: 0.72 });
      barOffsetX.value = withSpring(0, { damping: 14, stiffness: 260, mass: 0.7 });
      barScaleX.value = withSpring(1, { damping: 14, stiffness: 260, mass: 0.7 });
      lensX.value = withSpring(idx * slotW, { damping: 16, stiffness: 270, mass: 0.76 });

      previewIdxRef.current = idx;
      setPreviewIdx(idx);

      const targetItem = itemsRef.current[idx];
      if (targetItem && (moved < 8 || targetItem.id !== activeId)) {
        onSelect(targetItem.id);
      }
    },
    [slotW, count, activeId, onSelect, lensLift, barOffsetX, barScaleX, lensX]
  );

  const barRef = useRef<View>(null);
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => Platform.OS !== "web",
      onMoveShouldSetPanResponder: () => Platform.OS !== "web",
      onPanResponderGrant: (e) => {
        draggingRef.current = true;
        setIsDragging(true);
        startClientXRef.current = e.nativeEvent.pageX;
        lensLift.value = withSpring(1, { damping: 15, stiffness: 300, mass: 0.7 });
        (barRef.current as any)?.measureInWindow?.((x: number) => {
          barLeftRef.current = x;
          applyDragAt(e.nativeEvent.pageX);
        });
      },
      onPanResponderMove: (e) => applyDragAt(e.nativeEvent.pageX),
      onPanResponderRelease: (e) => finishDrag(e.nativeEvent.pageX),
      onPanResponderTerminate: (e) => finishDrag(e.nativeEvent.pageX),
    })
  ).current;

  const webPointerProps =
    Platform.OS === "web"
      ? ({
          onPointerDown: (e: any) => {
            const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
            barLeftRef.current = rect.left;
            startClientXRef.current = e.clientX;
            draggingRef.current = true;
            setIsDragging(true);
            e.currentTarget.setPointerCapture?.(e.pointerId);
            lensLift.value = withSpring(1, { damping: 15, stiffness: 300, mass: 0.7 });
            applyDragAt(e.clientX);
          },
          onPointerMove: (e: any) => {
            if (!draggingRef.current) return;
            applyDragAt(e.clientX);
          },
          onPointerUp: (e: any) => {
            if (!draggingRef.current) return;
            e.currentTarget.releasePointerCapture?.(e.pointerId);
            finishDrag(e.clientX);
          },
          onPointerCancel: (e: any) => finishDrag(e.clientX),
        } as any)
      : {};

  const barAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: barOffsetX.value }, { scaleX: barScaleX.value }],
  }));

  const lensAnimatedStyle = useAnimatedStyle(() => {
    const l = lensLift.value;
    return {
      transform: [
        { translateX: lensX.value },
        { scaleX: 1 + l * 0.1 },
        { scaleY: 1 + l * 0.12 },
      ],
    };
  });

  return (
    <Animated.View style={[barAnimatedStyle, style]}>
      {/* Outer wrapper has NO backdrop-filter so the sibling bar & lens both sample real live pixels */}
      <View
        ref={barRef}
        {...panResponder.panHandlers}
        {...webPointerProps}
        style={[
          styles.pill,
          { width },
          Platform.OS === "web"
            ? ({ touchAction: "none", userSelect: "none", cursor: isDragging ? "grabbing" : "pointer" } as any)
            : null,
        ]}
      >
        {/* Sibling #1: Clear optical liquid glass bar background (0 blur, crisp rim) */}
        <View
          pointerEvents="none"
          {...alaGlassHostProps}
          style={[
            StyleSheet.absoluteFill,
            styles.barGlassBg,
            {
              backgroundColor: isDark ? "rgba(20,22,28,0.20)" : "rgba(255,255,255,0.22)",
            },
            alaGlassHostStyle,
          ]}
        >
          <AlaGlassLayer
            surface="liquid"
            floating={true}
            tint={isDark ? 0.18 : 0.12}
            blur={0}
            thickness={0.72}
            saturation={1.85}
            rimShine={isDark ? 0.45 : 0.65}
            optics={{
              tintColor: isDark ? "rgb(20, 22, 28)" : "rgb(255, 255, 255)",
              refraction: 1.9,
              dispersion: 0.28,
            }}
          />
          {Platform.OS !== "web" && (
            <BlurView
              blurTarget={blurTargetRef}
              blurMethod="dimezisBlurView"
              experimentalBlurMethod="dimezisBlurView"
              blurReductionFactor={4}
              intensity={Platform.OS === "android" ? 50 : 30}
              tint={isDark ? "dark" : "light"}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
          )}
        </View>

        {/* Sibling #2: Real crystal-clear refracting magnifying glass selection lens (ZERO frost!) */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.lensWrap,
            {
              width: slotW,
              height: LENS_H,
              left: BAR_PAD,
              top: BAR_PAD,
            },
            lensAnimatedStyle,
          ]}
        >
          <View
            {...alaGlassHostProps}
            style={[
              StyleSheet.absoluteFill,
              styles.lensGlass,
              {
                backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.12)",
              },
              alaGlassHostStyle,
            ]}
          >
            <AlaGlassLayer
              surface="liquid"
              floating={false}
              tint={isDark ? 0.04 : 0.06}
              blur={0}
              thickness={0.95}
              saturation={2.1}
              rimShine={isDark ? 0.62 : 0.85}
              optics={{
                tintColor: isDark ? "rgb(18, 20, 26)" : "rgb(255, 255, 255)",
                refraction: isDragging ? 2.8 : 2.1,
                dispersion: isDragging ? 0.56 : 0.36,
              }}
            />
          </View>
        </Animated.View>

        {/* Tab items */}
        <View pointerEvents="none" style={styles.itemsRow}>
          {items.map((item, idx) => {
            const isActive = idx === previewIdx;
            const iconColor = isActive
              ? accentColor
              : isDark
                ? "rgba(255,255,255,0.72)"
                : "rgba(0,0,0,0.62)";
            return (
              <View
                key={item.id}
                style={[
                  styles.item,
                  {
                    transform: [{ scale: isActive && isDragging ? 1.1 : 1 }],
                  },
                  Platform.OS === "web" ? ({ transition: "transform 0.18s cubic-bezier(0.22,1,0.36,1)" } as any) : null,
                ]}
              >
                <View style={{ position: "relative" }}>
                  {item.icon(iconColor, isActive)}
                  {item.badge && <View style={styles.badge} />}
                </View>
                <Text
                  style={[
                    styles.label,
                    { color: iconColor },
                    isActive && { fontWeight: "700" },
                  ]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: BAR_H,
    borderRadius: BAR_H * 0.5,
    padding: BAR_PAD,
    position: "relative",
    justifyContent: "center",
    overflow: "visible",
  },
  barGlassBg: {
    borderRadius: BAR_H * 0.5,
    zIndex: 0,
  },
  lensWrap: {
    position: "absolute",
    zIndex: 1,
  },
  lensGlass: {
    borderRadius: LENS_H * 0.5,
  },
  itemsRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    zIndex: 2,
  },
  item: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  label: {
    fontSize: 10.5,
    fontWeight: "600",
    fontFamily: "Josefin Sans",
  },
  badge: {
    position: "absolute",
    top: -2,
    right: -4,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#f43f5e",
  },
});
