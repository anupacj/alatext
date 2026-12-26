import React from 'react';
import type { ViewStyle } from 'react-native';
import type { GlassOptics } from './liquid-glass/glass-layer';
import type { GlassSurface } from './liquid-glass/glass-surface';

export type AlaGlassConfig = {
  surface?: GlassSurface | 'clear';
  floating?: boolean;
  tint?: number;
  blur?: number;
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
  surface = 'hybrid',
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

/** Exact color-matched clear liquid glass optics (zero frosting) for AlaText's chat chrome. */
export function getChatChromeGlass(
  themeId: string | undefined,
  isAmoled: boolean,
  showWallpaper: boolean
): AlaGlassConfig {
  if (isAmoled) {
    return {
      surface: 'liquid',
      tint: 0.18,
      blur: 0,
      optics: {
        tintColor: 'rgb(0, 0, 0)',
        borderColor: '#ffffff',
        borderAlpha: 0.16,
        borderWidth: 1,
        dark: { tint: 0.18, tintColor: 'rgb(0, 0, 0)', borderColor: '#ffffff', borderAlpha: 0.16 },
        clearBlur: 0,
        clearBlurEdge: 0.5,
        refraction: 1.2,
        dispersion: 0.22,
        mirror: 0.7,
        saturation: 1.12,
        rim: 1.1,
        light: 0.9,
      },
    };
  }
  if (showWallpaper) {
    return {
      surface: 'liquid',
      tint: 0.14,
      blur: 0,
      optics: {
        tintColor: 'rgb(20, 20, 30)',
        borderColor: '#ffffff',
        borderAlpha: 0.28,
        borderWidth: 1,
        dark: { tint: 0.14, tintColor: 'rgb(20, 20, 30)', borderColor: '#ffffff', borderAlpha: 0.28 },
        clearBlur: 0,
        clearBlurEdge: 0.5,
        refraction: 1.35,
        dispersion: 0.28,
        mirror: 0.9,
        saturation: 1.18,
        rim: 1.35,
        light: 1.0,
      },
    };
  }
  if (themeId === 'light') {
    return {
      surface: 'liquid',
      tint: 0.16,
      blur: 0,
      optics: {
        tintColor: 'rgb(255, 255, 255)',
        borderColor: '#000000',
        borderAlpha: 0.12,
        borderWidth: 1,
        dark: { tint: 0.16, tintColor: 'rgb(255, 255, 255)', borderColor: '#000000', borderAlpha: 0.12 },
        clearBlur: 0,
        clearBlurEdge: 0.5,
        refraction: 1.25,
        dispersion: 0.24,
        mirror: 0.8,
        saturation: 1.12,
        rim: 1.2,
        light: 0.95,
      },
    };
  }
  if (themeId === 'pink') {
    return {
      surface: 'liquid',
      tint: 0.18,
      blur: 0,
      optics: {
        tintColor: 'rgb(252, 231, 243)',
        borderColor: '#831843',
        borderAlpha: 0.16,
        borderWidth: 1,
        dark: { tint: 0.18, tintColor: 'rgb(252, 231, 243)', borderColor: '#831843', borderAlpha: 0.16 },
        clearBlur: 0,
        clearBlurEdge: 0.5,
        refraction: 1.25,
        dispersion: 0.24,
        mirror: 0.8,
        saturation: 1.15,
        rim: 1.2,
        light: 0.95,
      },
    };
  }
  return {
    surface: 'liquid',
    tint: 0.16,
    blur: 0,
    optics: {
      tintColor: 'rgb(43, 45, 49)',
      borderColor: '#ffffff',
      borderAlpha: 0.18,
      borderWidth: 1,
      dark: { tint: 0.16, tintColor: 'rgb(43, 45, 49)', borderColor: '#ffffff', borderAlpha: 0.18 },
      clearBlur: 0,
      clearBlurEdge: 0.5,
      refraction: 1.25,
      dispersion: 0.24,
      mirror: 0.85,
      saturation: 1.15,
      rim: 1.25,
      light: 0.95,
    },
  };
}
