import React, { useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { MoreVertical } from "lucide-react-native";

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
  /** Origin button dimensions so the glass morphs directly out of the 3-dot pill. */
  buttonSize?: number;
  menuWidth?: number;
  /** Distance from top/right edges of the positioning parent. */
  top?: number;
  right?: number;
  /** Optional trigger icon shown faintly as the glass grows/collapses. */
  showMorphIcon?: boolean;
  iconColor?: string;
  style?: ViewStyle;
};

/**
 * Apple iOS 26 Liquid Glass Morphing Menu.
 * The circular 3-dot button's glass physically grows outward from its exact top-right corner
 * into the full rounded menu with bouncy liquid spring physics, while items rise softly out of
 * blur in a delicate stagger. Closing collapses the glass seamlessly back into the circle.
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
  showMorphIcon = true,
  iconColor = "#ffffff",
  style,
}: AlaGlassMorphMenuProps) {
  const [mounted, setMounted] = useState(open);
  const [measuredH, setMeasuredH] = useState(Math.max(120, items.length * 46 + 16));
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const progress = useSharedValue(open ? 1 : 0);

  useEffect(() => {
    if (open) {
      setMounted(true);
      progress.value = withSpring(1, {
        damping: 18,
        stiffness: 265,
        mass: 0.78,
      });
    } else if (mounted) {
      progress.value = withTiming(0, {
        duration: 210,
        easing: Easing.bezier(0.32, 0, 0.25, 1),
      });
      const timer = setTimeout(() => setMounted(false), 230);
      return () => clearTimeout(timer);
    }
  }, [open, mounted, progress]);

  const panelAnimatedStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const clampedP = Math.max(0, Math.min(1.12, p));
    const w = buttonSize + (menuWidth - buttonSize) * clampedP;
    const h = buttonSize + (measuredH - buttonSize) * clampedP;
    const r = Math.max(22, Math.min(buttonSize * 0.5, 24) + (24 - buttonSize * 0.5) * Math.min(1, p));
    return {
      width: Math.max(buttonSize, w),
      height: Math.max(buttonSize, h),
      borderRadius: r,
      opacity: Math.min(1, Math.max(0, p * 2.4)),
    };
  }, [buttonSize, menuWidth, measuredH]);

  const contentAnimatedStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: Math.max(0, Math.min(1, (p - 0.16) / 0.55)),
      transform: [{ translateY: (1 - Math.min(1, p)) * -6 }],
    };
  });

  const triggerGhostStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: Math.max(0, 1 - p * 3.2),
      transform: [{ scale: 1 - Math.min(1, p) * 0.45 }],
    };
  });

  if (!mounted) return null;

  const surfaceBg = isDark ? "rgba(28, 28, 32, 0.80)" : "rgba(248, 248, 252, 0.88)";
  const borderCol = isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.08)";
  const textCol = isDark ? "#f5f5f7" : "#111827";
  const subCol = isDark ? "rgba(255,255,255,0.52)" : "rgba(0,0,0,0.5)";
  const hoverBg = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.05)";
  const dividerCol = isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.08)";

  return (
    <>
      <Pressable
        style={[StyleSheet.absoluteFill, { zIndex: 9990 }]}
        onPress={onClose}
      />

      {/* Hidden natural-height measurer so the glass morphs to the EXACT menu height */}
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

      {/* Morphing Liquid Glass Menu Panel anchored to the 3-dot button's top-right corner */}
      <Animated.View
        style={[
          styles.panel,
          {
            top,
            right,
            backgroundColor: surfaceBg,
            borderColor: borderCol,
          },
          Platform.OS === "web"
            ? ({
                backdropFilter: "blur(32px) saturate(190%) brightness(1.06)",
                WebkitBackdropFilter: "blur(32px) saturate(190%) brightness(1.06)",
                boxShadow: isDark
                  ? "0 24px 60px rgba(0,0,0,0.52), 0 4px 16px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -1px 0 rgba(255,255,255,0.04)"
                  : "0 20px 50px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.8)",
                transformOrigin: "top right",
              } as any)
            : null,
          panelAnimatedStyle,
          style,
        ]}
      >
        {/* Soft directional overhead glass sheen */}
        {Platform.OS === "web" && (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundImage: isDark
                  ? "linear-gradient(160deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.01) 35%, rgba(255,255,255,0) 65%)"
                  : "linear-gradient(160deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 55%)",
              } as any,
            ]}
          />
        )}

        {/* Ghost 3-dot icon fading/shrinking out as the button morphs into the menu */}
        {showMorphIcon && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.triggerGhost,
              { width: buttonSize, height: buttonSize },
              triggerGhostStyle,
            ]}
          >
            <MoreVertical size={20} color={iconColor} />
          </Animated.View>
        )}

        {/* Menu rows rising out of soft blur with subtle stagger */}
        <Animated.View style={[styles.itemsContainer, { width: menuWidth }, contentAnimatedStyle]}>
          {items.map((item, idx) => {
            const labelColor = item.destructive ? "#ff453a" : textCol;
            const isHovered = hoveredId === item.id;
            return (
              <View
                key={item.id}
                style={
                  Platform.OS === "web"
                    ? ({
                        opacity: open ? 1 : 0,
                        transform: open ? "translateY(0px)" : "translateY(6px)",
                        filter: open ? "blur(0px)" : "blur(4px)",
                        transition: `opacity 0.28s cubic-bezier(0.2,0.8,0.2,1) ${open ? idx * 28 : 0}ms, transform 0.32s cubic-bezier(0.2,0.8,0.2,1) ${open ? idx * 28 : 0}ms, filter 0.28s ease ${open ? idx * 28 : 0}ms`,
                      } as any)
                    : undefined
                }
              >
                {item.dividerBefore && (
                  <View style={[styles.divider, { backgroundColor: dividerCol }]} />
                )}
                <TouchableOpacity
                  style={[
                    styles.item,
                    isHovered && { backgroundColor: hoverBg },
                    Platform.OS === "web" ? ({ cursor: "pointer", transition: "background-color 0.14s ease" } as any) : null,
                  ]}
                  activeOpacity={0.68}
                  {...(Platform.OS === "web"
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
                    <Text style={[styles.itemLabel, { color: labelColor }]} numberOfLines={1}>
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
        </Animated.View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: "absolute",
    zIndex: 9995,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.42,
    shadowRadius: 34,
    elevation: 18,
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
