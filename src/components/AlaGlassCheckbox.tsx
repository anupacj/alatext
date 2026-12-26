import React, { useEffect } from "react";
import { Platform, Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

const AnimatedPath = Animated.createAnimatedComponent(Path);

export type AlaGlassCheckboxProps = {
  checked: boolean;
  onChange?: (checked: boolean) => void;
  size?: number;
  activeColor?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Apple iOS 26 Liquid Glass Checkbox.
 * Smooth spring pulse + translucent glass rim + drawn checkmark stroke.
 */
export default function AlaGlassCheckbox({
  checked,
  onChange,
  size = 22,
  activeColor = "#0a84ff",
  disabled = false,
  style,
}: AlaGlassCheckboxProps) {
  const progress = useSharedValue(checked ? 1 : 0);
  const scale = useSharedValue(1);

  useEffect(() => {
    progress.value = withTiming(checked ? 1 : 0, { duration: checked ? 220 : 140 });
    if (checked) {
      scale.value = withSequence(
        withSpring(0.86, { damping: 18, stiffness: 420 }),
        withSpring(1.12, { damping: 13, stiffness: 320 }),
        withSpring(1, { damping: 15, stiffness: 260 })
      );
    }
  }, [checked, progress, scale]);

  const boxAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    backgroundColor: interpolateColor(progress.value, [0, 1], ["rgba(255,255,255,0.08)", activeColor]),
    borderColor: interpolateColor(progress.value, [0, 1], ["rgba(255,255,255,0.28)", activeColor]),
  }));

  const checkAnimatedProps = useAnimatedProps(() => ({
    strokeDashoffset: 24 * (1 - progress.value),
    opacity: progress.value,
  }));

  return (
    <Pressable
      disabled={disabled}
      onPress={() => onChange?.(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      style={[
        disabled && { opacity: 0.45 },
        Platform.OS === "web" ? ({ cursor: disabled ? "default" : "pointer" } as any) : null,
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.box,
          {
            width: size,
            height: size,
            borderRadius: Math.round(size * 0.34),
          },
          Platform.OS === "web"
            ? ({
                backdropFilter: "blur(8px) saturate(180%)",
                WebkitBackdropFilter: "blur(8px) saturate(180%)",
                boxShadow: checked
                  ? "0 3px 10px rgba(10,132,255,0.38), inset 0 1px 0 rgba(255,255,255,0.45)"
                  : "inset 0 1px 0 rgba(255,255,255,0.18)",
              } as any)
            : null,
          boxAnimatedStyle,
        ]}
      >
        <Svg width={size * 0.66} height={size * 0.66} viewBox="0 0 20 20" fill="none">
          <AnimatedPath
            d="M4.5 10.5L8.2 14.2L15.8 6.2"
            stroke="#ffffff"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={24}
            animatedProps={checkAnimatedProps}
          />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center",
  },
});
