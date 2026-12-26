import React from 'react';
import type { ViewStyle } from 'react-native';
import type { GlassOptics } from './liquid-glass/glass-layer';
import type { GlassSurface } from './liquid-glass/glass-surface';
import {
  DEFAULT_LIQUID_GLASS,
  normalizeLiquidGlass,
  type AlaLiquidGlassSettings,
} from '../lib/liquidGlassSettings';

export type AlaGlassConfig = {
  surface?: GlassSurface | 'clear';
  floating?: boolean;
  tint?: number;
  blur?: number;
  thickness?: number;
  saturation?: number;
  rimShine?: number;
  live?: boolean;
  swell?: boolean;
  pull?: boolean;
  flash?: number;
  restHeight?: number;
  disabled?: boolean;
  optics?: GlassOptics;
};

/** Wrap the app root once so every glass surface shares one cohesive look. */
export function AlaGlassProvider({
  surface = 'liquid',
  children,
}: {
  surface?: GlassSurface;
  children?: React.ReactNode;
}) {
  void surface;
  return <>{children}</>;
}

/** Native passthrough: iOS/Android keep their native BlurView layers untouched. */
export function AlaGlassLayer(_props: AlaGlassConfig): React.ReactElement | null {
  return null;
}

/** Spread onto the host View/Pressable/TouchableOpacity that owns <AlaGlassLayer />. */
export const alaGlassHostProps: Record<string, any> = {};

/** Style overrides needed on the host element (native keeps overflow hidden for BlurView). */
export const alaGlassHostStyle: ViewStyle = {
  overflow: 'hidden',
};

/** Color-matched GPU Liquid Glass config driven by user (or partner-synced) settings. */
export function getChatChromeGlass(
  themeId: string | undefined,
  isAmoled: boolean,
  showWallpaper: boolean,
  rawSettings?: Partial<AlaLiquidGlassSettings> | null
): AlaGlassConfig {
  const s = normalizeLiquidGlass(rawSettings ?? DEFAULT_LIQUID_GLASS);
  const tintColor = isAmoled
    ? 'rgb(0, 0, 0)'
    : showWallpaper
      ? 'rgb(20, 20, 30)'
      : themeId === 'light'
        ? 'rgb(255, 255, 255)'
        : themeId === 'pink'
          ? 'rgb(252, 231, 243)'
          : 'rgb(43, 45, 49)';

  return {
    surface: 'liquid',
    disabled: !s.enabled,
    tint: s.tint,
    blur: s.frost,
    thickness: s.thickness,
    saturation: s.saturation,
    rimShine: s.rimShine,
    optics: {
      tintColor,
      refraction: s.refraction,
      dispersion: s.dispersion,
    },
  };
}
