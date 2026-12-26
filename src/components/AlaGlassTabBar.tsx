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
 * - Floating GPU-refracted capsule bar.
 * - Active selection travels as a magnifying glass lens with bouncy spring physics.
 * - Press & drag horizontally across tabs; drag past either end and the ENTIRE bar
 *   rubber-band stretches after your finger, then springs cleanly back!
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
  const lensLift = useSharedValue(0); // 0 = resting pill, 1 = swollen magnifying glass bubble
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
        const over = rawCenter; // negative
        const damped = Math.max(-18, over * 0.28);
        lensX.value = 0;
        barOffsetX.value = damped * 0.55;
        barScaleX.value = 1 + Math.min(0.08, Math.abs(damped) / 220);
      } else if (rawCenter > maxX) {
        const over = rawCenter - maxX;
        const damped = Math.min(18, over * 0.28);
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

  // Native PanResponder fallback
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

  // Web pointer events (silky 60/120 FPS + rubber-band stretch past either edge)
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
    transform: [
      { translateX: barOffsetX.value },
      { scaleX: barScaleX.value },
    ],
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

  const lensWebStyle =
    Platform.OS === "web"
      ? ({
          backgroundColor: isDragging
            ? isDark
              ? "rgba(255,255,255,0.13)"
              : "rgba(255,255,255,0.52)"
            : isDark
              ? "rgba(255,255,255,0.11)"
              : "rgba(0,0,0,0.07)",
          backdropFilter: isDragging ? "blur(1.5px) saturate(210%) brightness(1.12)" : "none",
          WebkitBackdropFilter: isDragging ? "blur(1.5px) saturate(210%) brightness(1.12)" : "none",
          borderWidth: 1,
          borderColor: isDragging
            ? isDark
              ? "rgba(255,255,255,0.34)"
              : "rgba(255,255,255,0.8)"
            : isDark
              ? "rgba(255,255,255,0.10)"
              : "rgba(0,0,0,0.05)",
          boxShadow: isDragging
            ? "0 8px 22px rgba(0,0,0,0.32), inset 0 1px 1px rgba(255,255,255,0.48), inset 0 -1px 0 rgba(255,255,255,0.12)"
            : isDark
              ? "inset 0 1px 0 rgba(255,255,255,0.16)"
              : "inset 0 1px 0 rgba(255,255,255,0.7)",
          transition: "background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.2s ease",
        } as any)
      : {
          backgroundColor: isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.08)",
        };

  return (
    <Animated.View style={[barAnimatedStyle, style]}>
      <View
        ref={barRef}
        {...alaGlassHostProps}
        {...panResponder.panHandlers}
        {...webPointerProps}
        style={[
          styles.pill,
          {
            width,
            backgroundColor: isDark ? "rgba(22,24,30,0.42)" : "rgba(255,255,255,0.68)",
            borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)",
          },
          alaGlassHostStyle,
          Platform.OS === "web" ? ({ touchAction: "none", userSelect: "none", cursor: isDragging ? "grabbing" : "pointer" } as any) : null,
        ]}
      >
        <AlaGlassLayer
          surface="liquid"
          floating={true}
          tint={isDark ? 0.22 : 0.14}
          blur={2}
          thickness={0.72}
          saturation={1.85}
          rimShine={isDark ? 0.55 : 0.70}
          optics={{
            tintColor: isDark ? "rgb(22, 24, 30)" : "rgb(255, 255, 255)",
            refraction: 2.0,
            dispersion: 0.30,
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

        {/* Sliding magnifying selection lens */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.lens,
            {
              width: slotW,
              height: LENS_H,
              left: BAR_PAD,
              top: BAR_PAD,
            },
            lensWebStyle,
            lensAnimatedStyle,
          ]}
        />

        {/* Tab items */}
        <View pointerEvents="none" style={styles.itemsRow}>
          {items.map((item, idx) => {
            const isActive = idx === previewIdx;
            const iconColor = isActive
              ? accentColor
              : isDark
                ? "rgba(255,255,255,0.68)"
                : "rgba(0,0,0,0.6)";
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
    borderWidth: 1,
    padding: BAR_PAD,
    position: "relative",
    justifyContent: "center",
  },
  lens: {
    position: "absolute",
    borderRadius: LENS_H * 0.5,
    zIndex: 1,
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
