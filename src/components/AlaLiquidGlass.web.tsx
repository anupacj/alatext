import React from 'react';
import type { ViewStyle } from 'react-native';
import { GlassLayer, type GlassOptics } from './liquid-glass/glass-layer';
import { GlassSurfaceProvider, type GlassSurface } from './liquid-glass/glass-surface';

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
  return <GlassSurfaceProvider surface={surface}>{children}</GlassSurfaceProvider>;
}

/**
 * WebGL2 liquid glass layer (bilalgursen/liquid-glass).
 * Mount as the FIRST child of any host carrying `alaGlassHostProps` and `alaGlassHostStyle`.
 */
export function AlaGlassLayer({
  surface,
  floating,
  tint,
  blur,
  live,
  swell = false,
  pull = false,
  flash,
  restHeight,
  disabled,
  optics,
}: AlaGlassConfig): React.ReactElement | null {
  return (
    <GlassLayer
      surface={surface}
      floating={floating}
      tint={tint}
      blur={blur}
      live={live}
      swell={swell}
      pull={pull}
      flash={flash}
      restHeight={restHeight}
      disabled={disabled}
      optics={optics}
    />
  );
}

/** Spread onto the host View/Pressable/TouchableOpacity that owns <AlaGlassLayer />. */
export const alaGlassHostProps: Record<string, any> = {
  dataSet: { glassHost: '' },
};

/** Style overrides needed so GlassLayer's z-index: -1 canvas, rim bend, and drop shadow never clip. */
export const alaGlassHostStyle = {
  overflow: 'visible',
  isolation: 'isolate',
} as unknown as ViewStyle;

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
