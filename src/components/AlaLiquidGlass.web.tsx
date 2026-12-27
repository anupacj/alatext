import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ViewStyle } from 'react-native';
import type { GlassOptics } from './liquid-glass/glass-layer';
import type { GlassSurface } from './liquid-glass/glass-surface';
import {
  DEFAULT_LIQUID_GLASS_DARK,
  DEFAULT_LIQUID_GLASS_LIGHT,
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

/**
 * True 60/120 FPS GPU-composited Liquid Glass for Web (zero CPU DOM snapshots).
 *
 * - Chromium (Chrome Desktop / Android, Edge, Brave, Samsung Internet):
 *   Snell's Law convex-bezel capsule SDF displacement map (`<feImage>` + `<feDisplacementMap>`)
 *   with optional 3-channel RGB prism dispersion, edge-safe Gaussian frost (`edgeMode="duplicate"`),
 *   in-filter saturation/brightness grading, AND an exact vector capsule alpha mask (`feComposite in`)
 *   paired with `clip-path: inset(0 round r)` so rectangular corners can NEVER bleed through.
 * - Safari / iOS WebKit / Firefox:
 *   Clean optical glass fallback (`blur() saturate() brightness()`) clipped to the exact capsule.
 */

const isChromiumEngine = (() => {
  if (typeof navigator === 'undefined') return false;
  const uaData = (navigator as any).userAgentData;
  if (Array.isArray(uaData?.brands)) {
    return uaData.brands.some((b: any) => /Chrom(e|ium)|Edge|Brave|Opera/i.test(String(b?.brand || '')));
  }
  const ua = navigator.userAgent || '';
  const isWebKitOnly = /Safari/i.test(ua) && !/Chrom(e|ium)|Edg|OPR|Android/i.test(ua);
  const isFirefox = /Firefox/i.test(ua);
  return !isWebKitOnly && !isFirefox && /Chrom(e|ium)|Edg|OPR|SamsungBrowser/i.test(ua);
})();

type GlassGeom = {
  w: number;
  h: number;
  r: number;
  dispUrl: string;
  maskUrl: string;
  scale: number;
};

const mapCache = new Map<string, { dispUrl: string; maskUrl: string; scale: number }>();
const MAX_CACHE = 64;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Generates a cached Snell's Law convex-bezel displacement map + vector rounded-capsule alpha mask.
 * `thickness` (0.15–1.0) controls bezel depth; `refraction` (0–3.0) scales pixel bend up to 72px.
 */
function getDisplacementMaps(
  w: number,
  h: number,
  radius: number,
  thickness: number,
  refraction: number
) {
  const rw = Math.max(16, Math.round(w));
  const rh = Math.max(16, Math.round(h));
  const r = Math.min(Math.round(radius), Math.floor(Math.min(rw, rh) / 2));
  const thick = clamp(thickness, 0.15, 1.0);
  const bezel = Math.min(Math.min(rw, rh) * 0.5 * thick, 36);
  const qRefr = Math.round(clamp(refraction, 0, 3) * 20); // 0.05 step granularity
  const key = `${rw}x${rh}:${r}:${Math.round(thick * 100)}:${qRefr}`;

  const cached = mapCache.get(key);
  if (cached) return cached;

  const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${rw}" height="${rh}"><rect x="0" y="0" width="${rw}" height="${rh}" rx="${r}" ry="${r}" fill="#fff"/></svg>`;
  const maskUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(maskSvg)}`;

  const canvas = document.createElement('canvas');
  canvas.width = rw;
  canvas.height = rh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dispUrl: '', maskUrl, scale: 0 };

  const img = ctx.createImageData(rw, rh);
  const data = img.data;

  const halfW = rw * 0.5;
  const halfH = rh * 0.5;
  const innerW = Math.max(0, halfW - r);
  const innerH = Math.max(0, halfH - r);

  // Convex squircle height profile with Snell's Law refraction (IOR 1.0 -> 1.54 thick glass).
  const n2 = 1.54;
  const samples = 128;
  const profile = new Float32Array(samples + 1);
  let maxDisp = 0;

  for (let i = 0; i <= samples; i++) {
    const t = i / samples; // 0 at outer rim, 1 at flat top
    const u = 1 - t;
    const u3 = u * u * u;
    const u4 = u3 * u;
    const base = Math.max(0.0001, 1 - u4);
    const height = Math.pow(base, 0.25);
    const slope = Math.min(10, u3 * Math.pow(base, -0.75));
    const incident = Math.atan(slope);
    const refracted = Math.asin(clamp(Math.sin(incident) / n2, -0.999, 0.999));
    // Smooth ramp near rim edge to avoid harsh pixel aliasing, fading to 0 at flat center.
    const edgeSmooth = Math.min(1, t * 5.5);
    const raw = Math.tan(incident - refracted) * (height * bezel * 0.7 + 3.2) * edgeSmooth;
    profile[i] = raw;
    if (raw > maxDisp) maxDisp = raw;
  }

  // Allow strong, unmistakable liquid lens distortion up to 72px when refraction is dialed high.
  const scale = refraction <= 0.01 ? 0 : Math.min(72, maxDisp * 2.6 * clamp(refraction, 0, 3));

  for (let y = 0; y < rh; y++) {
    const py = y + 0.5 - halfH;
    const qy = Math.abs(py) - innerH;
    const oy = qy > 0 ? qy : 0;
    const sy = py < 0 ? -1 : 1;

    for (let x = 0; x < rw; x++) {
      const px = x + 0.5 - halfW;
      const qx = Math.abs(px) - innerW;
      const ox = qx > 0 ? qx : 0;
      const sx = px < 0 ? -1 : 1;

      const outDist = Math.hypot(ox, oy);
      const insideMax = Math.max(qx, qy);
      const sdf = outDist + (insideMax < 0 ? insideMax : 0) - r;
      const distIn = -sdf;

      const idx = (y * rw + x) * 4;
      if (distIn <= 0 || distIn >= bezel || maxDisp <= 0.0001 || scale === 0) {
        data[idx] = 128;
        data[idx + 1] = 128;
        data[idx + 2] = 128;
        data[idx + 3] = 255;
        continue;
      }

      let nx = 0;
      let ny = 0;
      if (outDist > 0.0001) {
        nx = -(ox / outDist) * sx;
        ny = -(oy / outDist) * sy;
      } else if (qx > qy) {
        nx = -sx;
      } else {
        ny = -sy;
      }

      const t = distIn / bezel;
      const fi = t * samples;
      const i0 = fi | 0;
      const frac = fi - i0;
      const mag = (profile[i0] * (1 - frac) + profile[Math.min(samples, i0 + 1)] * frac) / maxDisp;

      data[idx] = clamp(Math.round(128 + nx * mag * 127), 0, 255);
      data[idx + 1] = clamp(Math.round(128 + ny * mag * 127), 0, 255);
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const result = { dispUrl: canvas.toDataURL('image/png'), maskUrl, scale };

  if (mapCache.size >= MAX_CACHE) {
    const firstKey = mapCache.keys().next().value;
    if (firstKey) mapCache.delete(firstKey);
  }
  mapCache.set(key, result);
  return result;
}

function parseRgbString(input: string | undefined): [number, number, number] {
  if (!input) return [20, 20, 30];
  const m = input.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  if (input.startsWith('#') && input.length === 7) {
    return [
      parseInt(input.slice(1, 3), 16),
      parseInt(input.slice(3, 5), 16),
      parseInt(input.slice(5, 7), 16),
    ];
  }
  return [20, 20, 30];
}

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Global CSS injected once.
 * `overflow: hidden` + `clip-path: var(--lg-clip)` strictly eliminate Chromium's rectangular
 * bounding-box bleed around rounded pills/circles when using `backdrop-filter: url(#svg)`.
 */
const ALA_GLASS_CSS = `
[data-glass-host]{
  position:relative;
  -webkit-tap-highlight-color:transparent;
}
[data-glass-host][data-ala-glass-ready]{
  background-color:var(--lg-bg)!important;
  border-color:transparent!important;
  box-shadow:var(--lg-shadow)!important;
  backdrop-filter:var(--lg-backdrop)!important;
  -webkit-backdrop-filter:var(--lg-backdrop)!important;
  overflow:hidden!important;
  clip-path:var(--lg-clip)!important;
  -webkit-clip-path:var(--lg-clip)!important;
}
[data-glass-host] > [data-ala-glass-rim]{
  position:absolute;
  inset:0;
  border-radius:inherit;
  pointer-events:none;
  z-index:0;
  padding:1px;
  opacity:var(--lg-rim-alpha, 0.55);
  background:linear-gradient(
    145deg,
    rgba(255,255,255,0.28) 0%,
    rgba(255,255,255,0.03) 26%,
    rgba(255,255,255,0) 52%,
    rgba(255,255,255,0.03) 76%,
    rgba(255,255,255,0.14) 100%
  );
  -webkit-mask:linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite:xor;
  mask:linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  mask-composite:exclude;
}
[data-glass-host][data-ala-glass-tone="light"] > [data-ala-glass-rim]{
  background:linear-gradient(
    145deg,
    rgba(255,255,255,0.68) 0%,
    rgba(255,255,255,0.12) 26%,
    rgba(255,255,255,0.02) 52%,
    rgba(255,255,255,0.10) 76%,
    rgba(255,255,255,0.40) 100%
  );
}
[data-glass-host] > [data-ala-glass-glare]{
  position:absolute;
  inset:0;
  border-radius:inherit;
  pointer-events:none;
  z-index:0;
  opacity:calc(var(--lg-glare-opacity, 0) * var(--lg-rim-alpha, 0.55));
  transition:opacity 0.24s ease;
  background:radial-gradient(
    120px circle at var(--lg-x, 50%) var(--lg-y, 20%),
    rgba(255,255,255,0.22) 0%,
    rgba(255,255,255,0.05) 44%,
    rgba(255,255,255,0) 72%
  );
}
[data-glass-host] > [data-ala-glass-sheen]{
  position:absolute;
  inset:0;
  border-radius:inherit;
  pointer-events:none;
  z-index:0;
  opacity:var(--lg-rim-alpha, 0.55);
  background:linear-gradient(
    180deg,
    rgba(255,255,255,0.10) 0%,
    rgba(255,255,255,0.02) 28%,
    rgba(255,255,255,0) 58%,
    rgba(255,255,255,0.03) 100%
  );
}
[data-glass-host][data-ala-glass-tone="light"] > [data-ala-glass-sheen]{
  background:linear-gradient(
    180deg,
    rgba(255,255,255,0.26) 0%,
    rgba(255,255,255,0.06) 28%,
    rgba(255,255,255,0) 58%,
    rgba(255,255,255,0.08) 100%
  );
}
[data-glass-host][data-ala-glass-swell="1"]{
  transition:transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}
[data-glass-host][data-ala-glass-swell="1"]:hover{
  transform:scale(1.045);
}
[data-glass-host][data-ala-glass-swell="1"]:active{
  transform:scale(0.95);
}
`;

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

/**
 * GPU-composited Liquid Glass layer.
 * Mount as the FIRST child of any host carrying `alaGlassHostProps` and `alaGlassHostStyle`.
 */
export function AlaGlassLayer({
  tint = DEFAULT_LIQUID_GLASS_DARK.tint,
  blur = DEFAULT_LIQUID_GLASS_DARK.frost,
  thickness = DEFAULT_LIQUID_GLASS_DARK.thickness,
  saturation = DEFAULT_LIQUID_GLASS_DARK.saturation,
  rimShine = DEFAULT_LIQUID_GLASS_DARK.rimShine,
  floating = false,
  swell = false,
  disabled = false,
  optics,
}: AlaGlassConfig): React.ReactElement | null {
  const anchorRef = useRef<HTMLDivElement>(null);
  const reactId = useId();
  const filterId = `ala-lg-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [geom, setGeom] = useState<GlassGeom | null>(null);

  const [r, g, b] = parseRgbString(optics?.tintColor);
  const isLightTint = 0.2126 * r + 0.7152 * g + 0.0722 * b > 175;
  const refraction = clamp(optics?.refraction ?? DEFAULT_LIQUID_GLASS_DARK.refraction, 0, 3);
  const dispersion = clamp(optics?.dispersion ?? DEFAULT_LIQUID_GLASS_DARK.dispersion, 0, 1);
  const effectiveThickness = clamp(thickness, 0.15, 1);
  const effectiveTint = clamp(tint, 0, 0.65);
  const effectiveBlur = clamp(blur, 0, 24);
  const effectiveSat = clamp(saturation, 0.8, 2.5);
  const effectiveRim = clamp(rimShine, 0, 1.5);

  const hasReadyFilter = isChromiumEngine && !!geom;

  useIsoLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const anchor = anchorRef.current;
    const host = anchor?.parentElement;
    if (!host) return;

    if (disabled) {
      host.removeAttribute('data-ala-glass-ready');
      host.removeAttribute('data-ala-glass-swell');
      host.removeAttribute('data-ala-glass-tone');
      host.style.removeProperty('--lg-bg');
      host.style.removeProperty('--lg-shadow');
      host.style.removeProperty('--lg-backdrop');
      host.style.removeProperty('--lg-clip');
      host.style.removeProperty('--lg-rim-alpha');
      host.style.removeProperty('--lg-glare-opacity');
      return;
    }

    host.setAttribute('data-ala-glass-tone', isLightTint ? 'light' : 'dark');
    if (swell) host.setAttribute('data-ala-glass-swell', '1');
    else host.removeAttribute('data-ala-glass-swell');

    // Feathered Apple-style internal glass depth — NO chalky white wireframe outline.
    const rimBoost = effectiveRim;
    const shadowSpread = floating ? 22 : 16;
    const innerShadow = isLightTint
      ? `inset 0 1px 1px rgba(255,255,255,${clamp(0.45 * rimBoost, 0, 0.72).toFixed(3)}), inset 0 -1px 1px rgba(255,255,255,${clamp(0.18 * rimBoost, 0, 0.35).toFixed(3)}), inset 0 0 ${shadowSpread}px rgba(255,255,255,${clamp(0.14 * rimBoost, 0, 0.28).toFixed(3)})`
      : `inset 0 1px 1px rgba(255,255,255,${clamp(0.16 * rimBoost, 0, 0.28).toFixed(3)}), inset 0 -1px 1px rgba(0,0,0,0.22), inset 0 0 ${shadowSpread}px rgba(255,255,255,${clamp(0.04 * rimBoost, 0, 0.1).toFixed(3)})`;

    host.style.setProperty('--lg-bg', `rgba(${r}, ${g}, ${b}, ${effectiveTint})`);
    host.style.setProperty('--lg-shadow', innerShadow);
    host.style.setProperty('--lg-rim-alpha', rimBoost.toFixed(2));
    host.setAttribute('data-ala-glass-ready', '1');

    // On Chromium with a mounted SVG filter, keep backdrop-filter strictly `url(#id)` —
    // frost/saturation/brightness/mask all happen INSIDE the filter so zero corners can bleed.
    const fallbackBackdrop = `blur(${effectiveBlur}px) saturate(${Math.round(effectiveSat * 100)}%) brightness(1.05)`;
    host.style.setProperty('--lg-backdrop', hasReadyFilter ? `url(#${filterId})` : fallbackBackdrop);

    let lastW = 0;
    let lastH = 0;
    let lastR = 0;
    let lastThick = 0;
    let lastRefr = 0;

    const measure = () => {
      const rect = host.getBoundingClientRect();
      // Prefer unscaled layout box (offsetWidth/Height) so clip-path & SVG filter match
      // local coordinates even while the host is scaling with transform springs.
      const nw = Math.round((host as HTMLElement).offsetWidth || rect.width);
      const nh = Math.round((host as HTMLElement).offsetHeight || rect.height);
      if (nw < 12 || nh < 12) return;
      const cs = window.getComputedStyle(host);
      const rawR = parseFloat(cs.borderTopLeftRadius) || nh / 2;
      const nr = Math.min(Math.round(rawR), Math.floor(Math.min(nw, nh) / 2));

      // Always keep clip-path locked tightly to the capsule radius on every browser.
      host.style.setProperty('--lg-clip', `inset(0 round ${nr}px)`);

      if (!isChromiumEngine) return;

      const sizeChanged = Math.abs(nw - lastW) >= 3 || Math.abs(nh - lastH) >= 3 || Math.abs(nr - lastR) >= 2;
      const opticChanged =
        Math.abs(effectiveThickness - lastThick) >= 0.01 || Math.abs(refraction - lastRefr) >= 0.01;
      if (!sizeChanged && !opticChanged) return;

      lastW = nw;
      lastH = nh;
      lastR = nr;
      lastThick = effectiveThickness;
      lastRefr = refraction;

      const { dispUrl, maskUrl, scale } = getDisplacementMaps(nw, nh, nr, effectiveThickness, refraction);
      if (!dispUrl) {
        host.style.setProperty('--lg-backdrop', fallbackBackdrop);
        return;
      }
      setGeom({ w: nw, h: nh, r: nr, dispUrl, maskUrl, scale });
      host.style.setProperty('--lg-backdrop', `url(#${filterId})`);
    };

    measure();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(host);

    const onMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      host.style.setProperty('--lg-x', `${(e.clientX - rect.left).toFixed(1)}px`);
      host.style.setProperty('--lg-y', `${(e.clientY - rect.top).toFixed(1)}px`);
    };
    const onEnter = () => host.style.setProperty('--lg-glare-opacity', '1');
    const onLeave = () => host.style.setProperty('--lg-glare-opacity', '0');

    host.addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerenter', onEnter, { passive: true });
    host.addEventListener('pointerleave', onLeave, { passive: true });

    return () => {
      ro?.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerenter', onEnter);
      host.removeEventListener('pointerleave', onLeave);
    };
  }, [
    disabled,
    effectiveTint,
    effectiveBlur,
    effectiveThickness,
    effectiveSat,
    effectiveRim,
    floating,
    swell,
    r,
    g,
    b,
    isLightTint,
    refraction,
    filterId,
    hasReadyFilter,
  ]);

  if (disabled) return null;

  const scaleG = geom?.scale ?? 0;
  const useDisp = scaleG > 0.25 && !!geom?.dispUrl;
  const usePrism = useDisp && dispersion >= 0.02;
  const split = dispersion * 0.72;
  const scaleR = +(scaleG * (1 + split)).toFixed(2);
  const scaleB = +(scaleG * Math.max(0.15, 1 - split)).toFixed(2);
  const preSource = effectiveBlur > 0 ? 'blurred' : 'SourceGraphic';
  const postDisp = useDisp ? 'refracted' : preSource;

  return (
    <>
      <style href="ala-liquid-glass" precedence="default">
        {ALA_GLASS_CSS}
      </style>
      <div
        ref={anchorRef}
        aria-hidden
        style={{
          position: 'fixed',
          width: 0,
          height: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
          left: -9999,
          top: -9999,
        }}
      >
        {isChromiumEngine && geom && (
          <svg
            width={geom.w}
            height={geom.h}
            viewBox={`0 0 ${geom.w} ${geom.h}`}
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <filter
                id={filterId}
                x="0"
                y="0"
                width={geom.w}
                height={geom.h}
                filterUnits="userSpaceOnUse"
                primitiveUnits="userSpaceOnUse"
                colorInterpolationFilters="sRGB"
              >
                {effectiveBlur > 0 && (
                  <feGaussianBlur
                    in="SourceGraphic"
                    stdDeviation={effectiveBlur}
                    edgeMode="duplicate"
                    result="blurred"
                  />
                )}
                {useDisp && (
                  <feImage
                    href={geom.dispUrl}
                    x="0"
                    y="0"
                    width={geom.w}
                    height={geom.h}
                    preserveAspectRatio="none"
                    result="map"
                  />
                )}
                {usePrism ? (
                  <>
                    <feDisplacementMap
                      in={preSource}
                      in2="map"
                      scale={scaleR}
                      xChannelSelector="R"
                      yChannelSelector="G"
                      result="dispR"
                    />
                    <feColorMatrix
                      in="dispR"
                      type="matrix"
                      values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                      result="chR"
                    />
                    <feDisplacementMap
                      in={preSource}
                      in2="map"
                      scale={scaleG}
                      xChannelSelector="R"
                      yChannelSelector="G"
                      result="dispG"
                    />
                    <feColorMatrix
                      in="dispG"
                      type="matrix"
                      values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                      result="chG"
                    />
                    <feDisplacementMap
                      in={preSource}
                      in2="map"
                      scale={scaleB}
                      xChannelSelector="R"
                      yChannelSelector="G"
                      result="dispB"
                    />
                    <feColorMatrix
                      in="dispB"
                      type="matrix"
                      values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                      result="chB"
                    />
                    <feBlend in="chR" in2="chG" mode="screen" result="chRG" />
                    <feBlend in="chRG" in2="chB" mode="screen" result="refracted" />
                  </>
                ) : useDisp ? (
                  <feDisplacementMap
                    in={preSource}
                    in2="map"
                    scale={scaleG}
                    xChannelSelector="R"
                    yChannelSelector="G"
                    result="refracted"
                  />
                ) : null}
                <feColorMatrix in={postDisp} type="saturate" values={String(effectiveSat)} result="sat" />
                <feComponentTransfer in="sat" result="graded">
                  <feFuncR type="linear" slope="1.05" />
                  <feFuncG type="linear" slope="1.05" />
                  <feFuncB type="linear" slope="1.05" />
                </feComponentTransfer>
                <feImage
                  href={geom.maskUrl}
                  x="0"
                  y="0"
                  width={geom.w}
                  height={geom.h}
                  preserveAspectRatio="none"
                  result="capsuleMask"
                />
                <feComposite in="graded" in2="capsuleMask" operator="in" />
              </filter>
            </defs>
          </svg>
        )}
      </div>
      <div data-ala-glass-sheen="" aria-hidden />
      <div data-ala-glass-rim="" aria-hidden />
      <div data-ala-glass-glare="" aria-hidden />
    </>
  );
}

/** Spread onto the host View/Pressable/TouchableOpacity that owns <AlaGlassLayer />. */
export const alaGlassHostProps: Record<string, any> = {
  dataSet: { glassHost: '' },
};

/** Style overrides keeping the capsule strictly clipped with zero corner bleed. */
export const alaGlassHostStyle = {
  overflow: 'hidden',
} as unknown as ViewStyle;

/** Color-matched GPU Liquid Glass config driven by user (or partner-synced) settings. */
export function getChatChromeGlass(
  themeId: string | undefined,
  isAmoled: boolean,
  showWallpaper: boolean,
  rawSettings?: Partial<AlaLiquidGlassSettings> | null
): AlaGlassConfig {
  const isLightSurface = !isAmoled && !showWallpaper && (themeId === 'light' || themeId === 'pink');
  const fallback = isLightSurface ? DEFAULT_LIQUID_GLASS_LIGHT : DEFAULT_LIQUID_GLASS_DARK;
  const s = normalizeLiquidGlass(rawSettings, fallback);
  const tintColor = isAmoled
    ? 'rgb(10, 10, 14)'
    : showWallpaper
      ? 'rgb(22, 24, 30)'
      : themeId === 'light'
        ? 'rgb(255, 255, 255)'
        : themeId === 'pink'
          ? 'rgb(252, 231, 243)'
          : 'rgb(30, 32, 38)';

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
