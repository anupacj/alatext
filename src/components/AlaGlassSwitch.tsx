import React, { useEffect, useRef, useState } from "react";
import { PanResponder, Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

export type AlaGlassSwitchProps = {
  value: boolean;
  onValueChange?: (next: boolean) => void;
  disabled?: boolean;
  activeColor?: string;
  inactiveColor?: string;
  style?: StyleProp<ViewStyle>;
};

const TRACK_W = 54;
const TRACK_H = 30;
const PAD = 3;
const KNOB_W = 32;
const KNOB_H = 24;
const MAX_X = TRACK_W - KNOB_W - PAD * 2; // 16px travel

/**
 * Apple iOS 26 Liquid Glass Switch.
 * Tap OR swipe horizontally — the pill knob swells into a clear translucent glass droplet
 * as it glides across the track, then settles softly back to crisp solid white.
 */
export default function AlaGlassSwitch({
  value,
  onValueChange,
  disabled = false,
  activeColor = "#0a84ff",
  inactiveColor = "rgba(255,255,255,0.18)",
  style,
}: AlaGlassSwitchProps) {
  const [isPressed, setIsPressed] = useState(false);
  const progress = useSharedValue(value ? 1 : 0);
  const swell = useSharedValue(0);
  const dragStartX = useRef(0);
  const didDrag = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    progress.value = withSpring(value ? 1 : 0, {
      damping: 18,
      stiffness: 290,
      mass: 0.72,
    });
  }, [value, progress]);

  const pulseSwell = (toValue: boolean) => {
    setIsPressed(true);
    swell.value = withSpring(1, { damping: 14, stiffness: 320, mass: 0.65 });
    onValueChange?.(toValue);
    setTimeout(() => {
      setIsPressed(false);
      swell.value = withSpring(0, { damping: 16, stiffness: 250, mass: 0.72 });
    }, 220);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabled,
      onMoveShouldSetPanResponder: () => !disabled,
      onPanResponderGrant: (e) => {
        dragStartX.current = e.nativeEvent.pageX;
        didDrag.current = false;
        setIsPressed(true);
        swell.value = withSpring(1, { damping: 14, stiffness: 320, mass: 0.65 });
      },
      onPanResponderMove: (e) => {
        const dx = e.nativeEvent.pageX - dragStartX.current;
        if (Math.abs(dx) > 4) didDrag.current = true;
        const base = valueRef.current ? 1 : 0;
        const next = Math.max(0, Math.min(1, base + dx / (MAX_X * 1.4)));
        progress.value = next;
      },
      onPanResponderRelease: (e) => {
        const dx = e.nativeEvent.pageX - dragStartX.current;
        if (!didDrag.current) {
          pulseSwell(!valueRef.current);
          return;
        }
        const shouldBeOn = dx > 4 ? true : dx < -4 ? false : progress.value >= 0.5;
        progress.value = withSpring(shouldBeOn ? 1 : 0, { damping: 18, stiffness: 290, mass: 0.72 });
        if (shouldBeOn !== valueRef.current) onValueChange?.(shouldBeOn);
        setTimeout(() => {
          setIsPressed(false);
          swell.value = withSpring(0, { damping: 16, stiffness: 250, mass: 0.72 });
        }, 120);
      },
      onPanResponderTerminate: () => {
        setIsPressed(false);
        swell.value = withSpring(0, { damping: 16, stiffness: 250, mass: 0.72 });
        progress.value = withTiming(valueRef.current ? 1 : 0, { duration: 150 });
      },
    })
  ).current;

  const trackAnimatedStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [inactiveColor, activeColor]),
  }));

  const knobAnimatedStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const s = swell.value;
    const midStretch = Math.sin(p * Math.PI) * 0.14;
    return {
      transform: [
        { translateX: p * MAX_X },
        { scaleX: 1 + s * 0.18 + midStretch },
        { scaleY: 1 + s * 0.2 },
      ],
    };
  });

  const knobWebGlass =
    Platform.OS === "web"
      ? ({
          backgroundColor: isPressed ? "rgba(255,255,255,0.22)" : "#ffffff",
          backdropFilter: isPressed ? "blur(3px) saturate(210%) brightness(1.12)" : "none",
          WebkitBackdropFilter: isPressed ? "blur(3px) saturate(210%) brightness(1.12)" : "none",
          borderWidth: 1,
          borderColor: isPressed ? "rgba(255,255,255,0.52)" : "rgba(0,0,0,0.04)",
          boxShadow: isPressed
            ? "0 6px 18px rgba(0,0,0,0.34), inset 0 1px 1px rgba(255,255,255,0.72), inset 0 -1px 1px rgba(255,255,255,0.22)"
            : "0 2px 6px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.9)",
          transition: "background-color 0.18s ease, border-color 0.18s ease, box-shadow 0.2s ease",
        } as any)
      : {
          backgroundColor: isPressed ? "rgba(255,255,255,0.78)" : "#ffffff",
        };

  return (
    <Pressable
      {...(Platform.OS !== "web" ? panResponder.panHandlers : {})}
      onPress={Platform.OS === "web" && !disabled ? () => pulseSwell(!value) : undefined}
      onPressIn={Platform.OS === "web" && !disabled ? () => {
        setIsPressed(true);
        swell.value = withSpring(1, { damping: 14, stiffness: 320, mass: 0.65 });
      } : undefined}
      onPressOut={Platform.OS === "web" ? () => {
        setTimeout(() => {
          setIsPressed(false);
          swell.value = withSpring(0, { damping: 16, stiffness: 250, mass: 0.72 });
        }, 120);
      } : undefined}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      style={[
        disabled && { opacity: 0.45 },
        Platform.OS === "web" ? ({ cursor: disabled ? "default" : "pointer", touchAction: "none" } as any) : null,
        style,
      ]}
    >
      <Animated.View style={[styles.track, trackAnimatedStyle]}>
        <Animated.View pointerEvents="none" style={[styles.knob, knobWebGlass, knobAnimatedStyle]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_W,
    height: TRACK_H,
    borderRadius: TRACK_H * 0.5,
    padding: PAD,
    justifyContent: "center",
    overflow: "visible",
  },
  knob: {
    width: KNOB_W,
    height: KNOB_H,
    borderRadius: KNOB_H * 0.5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 5,
    elevation: 3,
  },
});
