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

/** Exact color-preserving liquid glass optics matching AlaText's existing chat typing bar. */
export function getChatChromeGlass(
  themeId: string | undefined,
  isAmoled: boolean,
  showWallpaper: boolean
): AlaGlassConfig {
  if (isAmoled) {
    return {
      surface: 'liquid',
      tint: 0.85,
      blur: 10,
      optics: {
        tintColor: 'rgb(0, 0, 0)',
        borderColor: '#222222',
        borderAlpha: 1,
        borderWidth: 1,
        dark: { tint: 0.85, tintColor: 'rgb(0, 0, 0)', borderColor: '#222222', borderAlpha: 1 },
        refraction: 0.9,
        dispersion: 0.14,
        mirror: 0.45,
        saturation: 1.08,
        rim: 0.85,
        light: 0.75,
      },
    };
  }
  if (showWallpaper) {
    return {
      surface: 'liquid',
      tint: 0.5,
      blur: 16,
      optics: {
        tintColor: 'rgb(20, 20, 30)',
        borderColor: '#ffffff',
        borderAlpha: 0.18,
        borderWidth: 1,
        dark: { tint: 0.5, tintColor: 'rgb(20, 20, 30)', borderColor: '#ffffff', borderAlpha: 0.18 },
        refraction: 1.05,
        dispersion: 0.2,
        mirror: 0.75,
        saturation: 1.25,
        rim: 1.15,
        light: 0.95,
      },
    };
  }
  if (themeId === 'light') {
    return {
      surface: 'liquid',
      tint: 0.88,
      blur: 12,
      optics: {
        tintColor: 'rgb(255, 255, 255)',
        borderColor: '#000000',
        borderAlpha: 0.08,
        borderWidth: 1,
        dark: { tint: 0.88, tintColor: 'rgb(255, 255, 255)', borderColor: '#000000', borderAlpha: 0.08 },
        refraction: 0.9,
        dispersion: 0.15,
        mirror: 0.55,
        saturation: 1.15,
        rim: 1.0,
        light: 0.9,
      },
    };
  }
  if (themeId === 'pink') {
    return {
      surface: 'liquid',
      tint: 0.88,
      blur: 12,
      optics: {
        tintColor: 'rgb(252, 231, 243)',
        borderColor: '#831843',
        borderAlpha: 0.12,
        borderWidth: 1,
        dark: { tint: 0.88, tintColor: 'rgb(252, 231, 243)', borderColor: '#831843', borderAlpha: 0.12 },
        refraction: 0.95,
        dispersion: 0.16,
        mirror: 0.6,
        saturation: 1.2,
        rim: 1.05,
        light: 0.92,
      },
    };
  }
  return {
    surface: 'liquid',
    tint: 0.88,
    blur: 12,
    optics: {
      tintColor: 'rgb(43, 45, 49)',
      borderColor: '#ffffff',
      borderAlpha: 0.08,
      borderWidth: 1,
      dark: { tint: 0.88, tintColor: 'rgb(43, 45, 49)', borderColor: '#ffffff', borderAlpha: 0.08 },
      refraction: 0.95,
      dispersion: 0.16,
      mirror: 0.6,
      saturation: 1.18,
      rim: 1.0,
      light: 0.88,
    },
  };
}
