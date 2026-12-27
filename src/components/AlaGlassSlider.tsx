import React, { useCallback, useEffect, useRef, useState } from "react";
import { PanResponder, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { AlaGlassLayer, alaGlassHostProps, alaGlassHostStyle } from "./AlaLiquidGlass";

export type AlaGlassSliderProps = {
  value: number;
  minimumValue?: number;
  maximumValue?: number;
  step?: number;
  onValueChange?: (value: number) => void;
  minimumTrackTintColor?: string;
  maximumTrackTintColor?: string;
  thumbTintColor?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const THUMB_REST_W = 32;
const THUMB_REST_H = 20;
const LENS_W = 46;
const LENS_H = 30;
const TRACK_H = 6;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Apple iOS 26 Liquid Glass Slider.
 * At rest: crisp solid white capsule thumb.
 * While dragging: solid white crossfades into a REAL crystal-clear GPU-refracting magnifying
 * glass lens (`blur: 0`, Snell's Law capsule bend + RGB prism edge) that bends the track
 * right underneath it and stretches with velocity — ZERO frosting!
 */
export default function AlaGlassSlider({
  value,
  minimumValue = 0,
  maximumValue = 1,
  step = 0,
  onValueChange,
  minimumTrackTintColor = "#0a84ff",
  maximumTrackTintColor = "rgba(255,255,255,0.16)",
  thumbTintColor = "#ffffff",
  disabled = false,
  style,
}: AlaGlassSliderProps) {
  const [trackW, setTrackW] = useState(0);
  const trackWRef = useRef(0);
  const trackLeftRef = useRef(0);
  const trackRef = useRef<View>(null);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const lastTRef = useRef(0);
  const lastEmittedRef = useRef<number | null>(null);

  const range = Math.max(0.0001, maximumValue - minimumValue);
  const ratioFromValue = useCallback(
    (val: number) => clamp((val - minimumValue) / range, 0, 1),
    [minimumValue, range]
  );

  const [isDragging, setIsDragging] = useState(false);
  const progress = useSharedValue(ratioFromValue(value));
  const openAnim = useSharedValue(0);
  const stretchX = useSharedValue(1);

  useEffect(() => {
    if (!draggingRef.current) {
      progress.value = withSpring(ratioFromValue(value), { damping: 24, stiffness: 320, mass: 0.7 });
      lastEmittedRef.current = value;
    }
  }, [value, ratioFromValue, progress]);

  const emitFromRatio = useCallback(
    (r: number) => {
      const raw = minimumValue + clamp(r, 0, 1) * range;
      const snapped =
        step > 0 ? clamp(minimumValue + Math.round((raw - minimumValue) / step) * step, minimumValue, maximumValue) : raw;
      const clean = Math.round(snapped * 10000) / 10000;
      if (lastEmittedRef.current === null || Math.abs(clean - lastEmittedRef.current) > 0.00005) {
        lastEmittedRef.current = clean;
        onValueChange?.(clean);
      }
      return clamp((clean - minimumValue) / range, 0, 1);
    },
    [minimumValue, maximumValue, range, step, onValueChange]
  );

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const w = trackWRef.current;
      if (w <= 0) return;
      const now = Date.now();
      const dt = Math.max(8, now - lastTRef.current);
      const vx = Math.abs(clientX - lastXRef.current) / dt;
      lastXRef.current = clientX;
      lastTRef.current = now;

      const usable = Math.max(1, w - THUMB_REST_W);
      const rawR = (clientX - trackLeftRef.current - THUMB_REST_W * 0.5) / usable;
      const r = emitFromRatio(rawR);
      progress.value = r;
      stretchX.value = withTiming(clamp(1 + vx * 0.14, 1, 1.18), { duration: 75 });
    },
    [emitFromRatio, progress, stretchX]
  );

  const startDrag = useCallback(
    (clientX: number, measuredLeft?: number) => {
      if (disabled) return;
      draggingRef.current = true;
      setIsDragging(true);
      if (typeof measuredLeft === "number") trackLeftRef.current = measuredLeft;
      lastXRef.current = clientX;
      lastTRef.current = Date.now();
      openAnim.value = withSpring(1, { damping: 16, stiffness: 280, mass: 0.72 });
      updateFromClientX(clientX);
    },
    [disabled, openAnim, updateFromClientX]
  );

  const endDrag = useCallback(() => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    openAnim.value = withSpring(0, { damping: 17, stiffness: 260, mass: 0.75 });
    stretchX.value = withSpring(1, { damping: 15, stiffness: 280, mass: 0.6 });
  }, [openAnim, stretchX]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => Platform.OS !== "web" && !disabled,
      onMoveShouldSetPanResponder: () => Platform.OS !== "web" && !disabled,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const pageX = e.nativeEvent.pageX;
        (trackRef.current as any)?.measureInWindow?.((x: number) => startDrag(pageX, x));
        startDrag(pageX);
      },
      onPanResponderMove: (e) => updateFromClientX(e.nativeEvent.pageX),
      onPanResponderRelease: () => endDrag(),
      onPanResponderTerminate: () => endDrag(),
    })
  ).current;

  const webPointerHandlers =
    Platform.OS === "web"
      ? ({
          onPointerDown: (e: any) => {
            if (disabled) return;
            e.stopPropagation?.();
            const target = e.currentTarget as HTMLElement;
            const rect = target.getBoundingClientRect();
            trackWRef.current = rect.width;
            setTrackW(rect.width);
            target.setPointerCapture?.(e.pointerId);
            startDrag(e.clientX, rect.left);
          },
          onPointerMove: (e: any) => {
            if (!draggingRef.current) return;
            e.stopPropagation?.();
            updateFromClientX(e.clientX);
          },
          onPointerUp: (e: any) => {
            if (!draggingRef.current) return;
            e.stopPropagation?.();
            e.currentTarget?.releasePointerCapture?.(e.pointerId);
            endDrag();
          },
          onPointerCancel: () => endDrag(),
        } as any)
      : {};

  // Fixed unscaled 46x30 lens wrapper so the SVG displacement map NEVER rebuilds mid-drag.
  const thumbWrapAnimatedStyle = useAnimatedStyle(() => {
    const o = openAnim.value;
    const usable = Math.max(0, trackW - THUMB_REST_W);
    const center = THUMB_REST_W * 0.5 + progress.value * usable;
    const sx = (THUMB_REST_W / LENS_W + (1 - THUMB_REST_W / LENS_W) * o) * stretchX.value;
    const sy =
      (THUMB_REST_H / LENS_H + (1 - THUMB_REST_H / LENS_H) * o) *
      (1 - (stretchX.value - 1) * 0.25);
    return {
      left: center - LENS_W * 0.5,
      top: (36 - LENS_H) * 0.5,
      transform: [{ scaleX: sx }, { scaleY: sy }],
    };
  }, [trackW]);

  const solidFillAnimatedStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - openAnim.value * 1.15),
  }));

  const glassLensAnimatedStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, openAnim.value * 1.2)),
  }));

  const fillAnimatedStyle = useAnimatedStyle(() => {
    const usable = Math.max(0, trackW - THUMB_REST_W);
    const center = THUMB_REST_W * 0.5 + progress.value * usable;
    return {
      width: Math.max(TRACK_H, center),
    };
  }, [trackW]);

  const trackAnimatedStyle = useAnimatedStyle(() => {
    const o = openAnim.value;
    return {
      height: TRACK_H + o * 2,
      borderRadius: (TRACK_H + o * 2) * 0.5,
    };
  });

  return (
    <View
      ref={trackRef}
      {...panResponder.panHandlers}
      {...webPointerHandlers}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - trackWRef.current) > 0.5) {
          trackWRef.current = w;
          setTrackW(w);
        }
      }}
      style={[
        styles.container,
        disabled && { opacity: 0.45 },
        Platform.OS === "web"
          ? ({ touchAction: "none", userSelect: "none", cursor: disabled ? "default" : isDragging ? "grabbing" : "grab" } as any)
          : null,
        style,
      ]}
    >
      {/* Background track */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.trackBase,
          { backgroundColor: maximumTrackTintColor },
          trackAnimatedStyle,
        ]}
      >
        <Animated.View
          style={[
            styles.trackFill,
            { backgroundColor: minimumTrackTintColor },
            fillAnimatedStyle,
          ]}
        />
      </Animated.View>

      {/* Fixed-size thumb container scaled via GPU transform */}
      <Animated.View pointerEvents="none" style={[styles.thumbWrap, thumbWrapAnimatedStyle]}>
        {/* Real crystal-clear GPU refracting glass lens (ZERO frost!) */}
        <Animated.View
          {...alaGlassHostProps}
          style={[
            StyleSheet.absoluteFill,
            styles.glassCapsule,
            alaGlassHostStyle,
            glassLensAnimatedStyle,
          ]}
        >
          <AlaGlassLayer
            surface="liquid"
            disabled={!isDragging}
            tint={0.02}
            blur={0}
            thickness={1.0}
            saturation={2.15}
            rimShine={0.75}
            optics={{
              tintColor: "rgb(20, 22, 28)",
              refraction: 2.7,
              dispersion: 0.52,
            }}
          />
        </Animated.View>

        {/* Solid white capsule at rest */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.solidThumb,
            { backgroundColor: thumbTintColor },
            solidFillAnimatedStyle,
          ]}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 36,
    width: "100%",
    justifyContent: "center",
    position: "relative",
  },
  trackBase: {
    width: "100%",
    height: TRACK_H,
    borderRadius: TRACK_H * 0.5,
    overflow: "hidden",
    justifyContent: "center",
  },
  trackFill: {
    height: "100%",
    borderRadius: TRACK_H * 0.5,
  },
  thumbWrap: {
    position: "absolute",
    width: LENS_W,
    height: LENS_H,
  },
  glassCapsule: {
    borderRadius: LENS_H * 0.5,
  },
  solidThumb: {
    borderRadius: LENS_H * 0.5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 4,
  },
});
