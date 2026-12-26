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

export const DEFAULT_LIQUID_GLASS: AlaLiquidGlassSettings = {
  enabled: true,
  refraction: 1.9,
  thickness: 0.72,
  dispersion: 0.45,
  frost: 1,
  tint: 0.14,
  saturation: 1.8,
  rimShine: 1.15,
  syncPartner: false,
};

export type LiquidGlassPreset = {
  id: string;
  label: string;
  values: Partial<AlaLiquidGlassSettings>;
};

export const LIQUID_GLASS_PRESETS: LiquidGlassPreset[] = [
  {
    id: "clear",
    label: "Clear",
    values: {
      enabled: true,
      refraction: 1.65,
      thickness: 0.62,
      dispersion: 0.25,
      frost: 0,
      tint: 0.08,
      saturation: 1.6,
      rimShine: 1.1,
    },
  },
  {
    id: "thick",
    label: "Thick",
    values: {
      enabled: true,
      refraction: 2.6,
      thickness: 0.95,
      dispersion: 0.52,
      frost: 2,
      tint: 0.12,
      saturation: 1.9,
      rimShine: 1.35,
    },
  },
  {
    id: "prism",
    label: "Prism",
    values: {
      enabled: true,
      refraction: 2.4,
      thickness: 0.85,
      dispersion: 0.92,
      frost: 0,
      tint: 0.08,
      saturation: 2.15,
      rimShine: 1.3,
    },
  },
  {
    id: "frosted",
    label: "Frosted",
    values: {
      enabled: true,
      refraction: 1.4,
      thickness: 0.65,
      dispersion: 0.22,
      frost: 14,
      tint: 0.22,
      saturation: 1.55,
      rimShine: 1.0,
    },
  },
];

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function normalizeLiquidGlass(raw: any): AlaLiquidGlassSettings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_LIQUID_GLASS };
  return {
    enabled: raw.enabled !== false,
    refraction: Math.round(clampNum(raw.refraction, 0, 3, DEFAULT_LIQUID_GLASS.refraction) * 100) / 100,
    thickness: Math.round(clampNum(raw.thickness, 0.15, 1, DEFAULT_LIQUID_GLASS.thickness) * 100) / 100,
    dispersion: Math.round(clampNum(raw.dispersion, 0, 1, DEFAULT_LIQUID_GLASS.dispersion) * 100) / 100,
    frost: Math.round(clampNum(raw.frost, 0, 24, DEFAULT_LIQUID_GLASS.frost)),
    tint: Math.round(clampNum(raw.tint, 0, 0.65, DEFAULT_LIQUID_GLASS.tint) * 100) / 100,
    saturation: Math.round(clampNum(raw.saturation, 0.8, 2.5, DEFAULT_LIQUID_GLASS.saturation) * 100) / 100,
    rimShine: Math.round(clampNum(raw.rimShine, 0, 1.5, DEFAULT_LIQUID_GLASS.rimShine) * 100) / 100,
    syncPartner: !!raw.syncPartner,
  };
}
