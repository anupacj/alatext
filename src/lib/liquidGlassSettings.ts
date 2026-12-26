export type AlaLiquidGlassSettings = {
  enabled: boolean;
  refraction: number; // 0.0 – 3.0
  thickness: number;  // 0.15 – 1.0 (bezel curve depth)
  dispersion: number; // 0.0 – 1.0 (RGB chromatic prism split)
  frost: number;      // 0 – 24 px (backdrop blur)
  tint: number;       // 0.0 – 0.65 (tint opacity)
  saturation: number; // 0.8 – 2.5 (color vibrancy behind glass)
  rimShine: number;   // 0.0 – 1.5 (specular rim & sheen brightness)
  syncPartner: boolean;
};

/** Apple iOS 26 inspired dark-theme Liquid Glass default: smoky crystal, subtle whisper rim. */
export const DEFAULT_LIQUID_GLASS_DARK: AlaLiquidGlassSettings = {
  enabled: true,
  refraction: 2.0,
  thickness: 0.72,
  dispersion: 0.30,
  frost: 2,
  tint: 0.22,
  saturation: 1.85,
  rimShine: 0.55,
  syncPartner: false,
};

/** Apple iOS 26 inspired light-theme Liquid Glass default: airy clear crystal, soft specular catch. */
export const DEFAULT_LIQUID_GLASS_LIGHT: AlaLiquidGlassSettings = {
  enabled: true,
  refraction: 1.8,
  thickness: 0.68,
  dispersion: 0.24,
  frost: 2,
  tint: 0.14,
  saturation: 1.8,
  rimShine: 0.70,
  syncPartner: false,
};

export const DEFAULT_LIQUID_GLASS: AlaLiquidGlassSettings = DEFAULT_LIQUID_GLASS_DARK;

export type LiquidGlassPreset = {
  id: string;
  label: string;
  values: Partial<AlaLiquidGlassSettings>;
};

export const LIQUID_GLASS_PRESETS: LiquidGlassPreset[] = [
  {
    id: "apple-dark",
    label: "Apple Dark",
    values: {
      enabled: true,
      refraction: 2.0,
      thickness: 0.72,
      dispersion: 0.30,
      frost: 2,
      tint: 0.22,
      saturation: 1.85,
      rimShine: 0.55,
    },
  },
  {
    id: "apple-light",
    label: "Apple Light",
    values: {
      enabled: true,
      refraction: 1.8,
      thickness: 0.68,
      dispersion: 0.24,
      frost: 2,
      tint: 0.14,
      saturation: 1.8,
      rimShine: 0.70,
    },
  },
  {
    id: "clear",
    label: "Clear",
    values: {
      enabled: true,
      refraction: 1.7,
      thickness: 0.62,
      dispersion: 0.20,
      frost: 0,
      tint: 0.08,
      saturation: 1.65,
      rimShine: 0.45,
    },
  },
  {
    id: "thick",
    label: "Thick",
    values: {
      enabled: true,
      refraction: 2.6,
      thickness: 0.95,
      dispersion: 0.42,
      frost: 2,
      tint: 0.16,
      saturation: 1.9,
      rimShine: 0.65,
    },
  },
  {
    id: "prism",
    label: "Prism",
    values: {
      enabled: true,
      refraction: 2.4,
      thickness: 0.85,
      dispersion: 0.90,
      frost: 0,
      tint: 0.10,
      saturation: 2.15,
      rimShine: 0.60,
    },
  },
  {
    id: "frosted",
    label: "Frosted",
    values: {
      enabled: true,
      refraction: 1.4,
      thickness: 0.65,
      dispersion: 0.18,
      frost: 14,
      tint: 0.24,
      saturation: 1.6,
      rimShine: 0.45,
    },
  },
];

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function normalizeLiquidGlass(
  raw: any,
  fallback: AlaLiquidGlassSettings = DEFAULT_LIQUID_GLASS_DARK
): AlaLiquidGlassSettings {
  if (!raw || typeof raw !== "object") return { ...fallback };
  return {
    enabled: raw.enabled !== false,
    refraction: Math.round(clampNum(raw.refraction, 0, 3, fallback.refraction) * 100) / 100,
    thickness: Math.round(clampNum(raw.thickness, 0.15, 1, fallback.thickness) * 100) / 100,
    dispersion: Math.round(clampNum(raw.dispersion, 0, 1, fallback.dispersion) * 100) / 100,
    frost: Math.round(clampNum(raw.frost, 0, 24, fallback.frost)),
    tint: Math.round(clampNum(raw.tint, 0, 0.65, fallback.tint) * 100) / 100,
    saturation: Math.round(clampNum(raw.saturation, 0.8, 2.5, fallback.saturation) * 100) / 100,
    rimShine: Math.round(clampNum(raw.rimShine, 0, 1.5, fallback.rimShine) * 100) / 100,
    syncPartner: !!raw.syncPartner,
  };
}
