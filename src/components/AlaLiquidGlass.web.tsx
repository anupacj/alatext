import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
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

/**
 * True 60/120 FPS GPU-composited Liquid Glass for Web (zero CPU DOM snapshots, zero 120ms throttle).
 *
 * - Chromium (Chrome Desktop / Android, Edge, Brave, Samsung Internet):
 *   Real Snell's Law convex-bezel capsule SDF displacement map (`<feImage>` + `<feDisplacementMap>`)
 *   with 3-channel RGB chromatic dispersion applied directly via `backdrop-filter: url(#id)`.
 *   Runs natively on the browser's GPU compositor against the live scrolling pixels behind the pill.
 * - Safari / iOS WebKit / Firefox (where `backdrop-filter: url(#svg)` is unsupported):
 *   Crisp clear-glass fallback with `saturate() + brightness() + subtle blur` + layered specular rims.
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

const mapCache = new Map<string, { dispUrl: string; scale: number }>();
const MAX_CACHE = 40;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Generates a smooth Snell's Law convex-bezel displacement map for a rounded rectangle / capsule.
 * Encodes (dx, dy) into R/G channels around (128, 128) with exact capsule SDF normals so corners
 * stay razor-smooth and the flat center has zero distortion.
 */
function getDisplacementMap(w: number, h: number, radius: number, refractionStrength: number) {
  const rw = Math.max(16, Math.round(w));
  const rh = Math.max(16, Math.round(h));
  const r = Math.min(Math.round(radius), Math.floor(Math.min(rw, rh) / 2));
  const bezel = Math.min(Math.min(rw, rh) * 0.44, 18);
  const key = `${rw}x${rh}:${r}:${Math.round(refractionStrength * 100)}`;

  const cached = mapCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = rw;
  canvas.height = rh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dispUrl: '', scale: 0 };

  const img = ctx.createImageData(rw, rh);
  const data = img.data;

  const halfW = rw * 0.5;
  const halfH = rh * 0.5;
  const innerW = Math.max(0, halfW - r);
  const innerH = Math.max(0, halfH - r);

  // Precompute max refraction displacement across the convex squircle bezel (IOR 1.0 -> 1.52).
  const n2 = 1.52;
  const samples = 128;
  const profile = new Float32Array(samples + 1);
  let maxDisp = 0;

  for (let i = 0; i <= samples; i++) {
    const t = i / samples; // 0 at outer rim, 1 at flat top
    const u = 1 - t;
    // Smooth convex squircle height curve: h(t) = (1 - (1-t)^4)^(1/4)
    const u3 = u * u * u;
    const u4 = u3 * u;
    const base = Math.max(0.0001, 1 - u4);
    const height = Math.pow(base, 0.25);
    // Analytic derivative dh/dt = (1-t)^3 * (1 - (1-t)^4)^(-3/4)
    const slope = Math.min(8, u3 * Math.pow(base, -0.75));
    const incident = Math.atan(slope);
    const sinRefr = Math.sin(incident) / n2;
    const refracted = Math.asin(clamp(sinRefr, -0.999, 0.999));
    // Smoothly taper displacement at the very edge and end at exactly 0 on the flat center.
    const edgeSmooth = Math.min(1, t * 6);
    const raw = Math.tan(incident - refracted) * (height * bezel * 0.55 + 2.5) * edgeSmooth;
    profile[i] = raw;
    if (raw > maxDisp) maxDisp = raw;
  }

  // Normalize map to [-1, 1] and let SVG `scale` restore physical pixel magnitude.
  const scale = Math.max(6, Math.min(34, maxDisp * 2.0 * refractionStrength));

  for (let y = 0; y < rh; y++) {
    const py = y + 0.5 - halfH;
    const ay = Math.abs(py);
    const qy = ay - innerH;
    const oy = qy > 0 ? qy : 0;
    const sy = py < 0 ? -1 : 1;

    for (let x = 0; x < rw; x++) {
      const px = x + 0.5 - halfW;
      const ax = Math.abs(px);
      const qx = ax - innerW;
      const ox = qx > 0 ? qx : 0;
      const sx = px < 0 ? -1 : 1;

      const outDist = Math.hypot(ox, oy);
      const insideMax = Math.max(qx, qy);
      const sdf = outDist + (insideMax < 0 ? insideMax : 0) - r; // negative inside
      const distIn = -sdf;

      const idx = (y * rw + x) * 4;
      if (distIn <= 0 || distIn >= bezel || maxDisp <= 0.0001) {
        // Flat crystal-clear center (or outside): neutral (128, 128) = zero distortion.
        data[idx] = 128;
        data[idx + 1] = 128;
        data[idx + 2] = 128;
        data[idx + 3] = 255;
        continue;
      }

      // Smooth inward unit normal along the exact capsule SDF gradient.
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

      // Inward pull magnifies/bends background cleanly around the rim like a convex glass bezel.
      data[idx] = clamp(Math.round(128 + nx * mag * 127), 0, 255);
      data[idx + 1] = clamp(Math.round(128 + ny * mag * 127), 0, 255);
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const result = { dispUrl: canvas.toDataURL('image/png'), scale };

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

/** Global CSS injected once for silky glass glare & press response (no DOM snapshotting). */
const ALA_GLASS_CSS = `
[data-glass-host]{
  position:relative;
  isolation:isolate;
  -webkit-tap-highlight-color:transparent;
}
[data-glass-host][data-ala-glass-ready]{
  background-color:var(--lg-bg)!important;
  border-color:transparent!important;
  box-shadow:var(--lg-shadow)!important;
  backdrop-filter:var(--lg-backdrop)!important;
  -webkit-backdrop-filter:var(--lg-backdrop)!important;
}
[data-glass-host] > [data-ala-glass-rim]{
  position:absolute;
  inset:0;
  border-radius:inherit;
  pointer-events:none;
  z-index:0;
  padding:1.25px;
  background:linear-gradient(
    145deg,
    rgba(255,255,255,0.68) 0%,
    rgba(255,255,255,0.18) 28%,
    rgba(255,255,255,0.03) 50%,
    rgba(255,255,255,0.14) 76%,
    rgba(255,255,255,0.48) 100%
  );
  -webkit-mask:linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite:xor;
  mask:linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  mask-composite:exclude;
}
[data-glass-host] > [data-ala-glass-glare]{
  position:absolute;
  inset:0;
  border-radius:inherit;
  pointer-events:none;
  z-index:0;
  opacity:var(--lg-glare-opacity, 0);
  transition:opacity 0.24s ease;
  background:radial-gradient(
    110px circle at var(--lg-x, 50%) var(--lg-y, 20%),
    rgba(255,255,255,0.28) 0%,
    rgba(255,255,255,0.06) 45%,
    rgba(255,255,255,0) 72%
  );
}
[data-glass-host] > [data-ala-glass-sheen]{
  position:absolute;
  inset:0;
  border-radius:inherit;
  pointer-events:none;
  z-index:0;
  background:linear-gradient(
    180deg,
    rgba(255,255,255,0.16) 0%,
    rgba(255,255,255,0.04) 24%,
    rgba(255,255,255,0) 56%,
    rgba(255,255,255,0.05) 100%
  );
}
[data-glass-host][data-ala-glass-swell="1"]{
  transition:transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.28s ease;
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
  tint = 0.14,
  blur = 0,
  floating = false,
  swell = false,
  disabled = false,
  optics,
}: AlaGlassConfig): React.ReactElement | null {
  const anchorRef = useRef<HTMLDivElement>(null);
  const reactId = useId();
  const filterId = `ala-lg-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [geom, setGeom] = useState<{ w: number; h: number; dispUrl: string; scale: number } | null>(null);

  const [r, g, b] = parseRgbString(optics?.tintColor);
  const isLightTint = 0.2126 * r + 0.7152 * g + 0.0722 * b > 175;
  const refraction = optics?.refraction ?? 1.25;
  const dispersion = optics?.dispersion ?? 0.22;
  const effectiveTint = clamp(tint, 0, 0.45);
  const effectiveBlur = Math.max(0, blur);

  useIsoLayoutEffect(() => {
    if (disabled || typeof window === 'undefined') return;
    const anchor = anchorRef.current;
    const host = anchor?.parentElement;
    if (!host) return;

    if (swell) host.setAttribute('data-ala-glass-swell', '1');
    else host.removeAttribute('data-ala-glass-swell');

    // Store glass look in custom properties so React re-renders (typing/scroll/resize) never overwrite them.
    const fillAlpha = effectiveTint;
    const shadowBlur = floating ? 32 : 20;
    const shadowY = floating ? 10 : 6;
    const shadowAlpha = floating ? 0.34 : 0.24;

    host.style.setProperty('--lg-bg', `rgba(${r}, ${g}, ${b}, ${fillAlpha})`);
    host.style.setProperty(
      '--lg-shadow',
      isLightTint
        ? `0 ${shadowY}px ${shadowBlur}px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -1px 0 rgba(255,255,255,0.35), inset 0 0 14px rgba(255,255,255,0.18)`
        : `0 ${shadowY}px ${shadowBlur}px rgba(0,0,0,${shadowAlpha}), inset 0 1px 0.5px rgba(255,255,255,0.42), inset 0 -1px 0.5px rgba(255,255,255,0.12), inset 0 0 16px rgba(255,255,255,0.06)`
    );
    host.setAttribute('data-ala-glass-ready', '1');

    // Apply pure GPU backdrop-filter directly via CSS var — runs natively at 60/120 FPS!
    const applyFilter = (useSvg: boolean) => {
      const blurPart = effectiveBlur > 0 ? ` blur(${effectiveBlur}px)` : '';
      const filterStr = useSvg
        ? `url(#${filterId})${blurPart} saturate(155%) brightness(1.04)`
        : `blur(${Math.max(effectiveBlur, 2)}px) saturate(185%) brightness(1.06)`;
      host.style.setProperty('--lg-backdrop', filterStr);
    };

    if (!isChromiumEngine) {
      applyFilter(false);
    }

    let lastW = 0;
    let lastH = 0;
    let lastR = 0;

    const measure = () => {
      if (!isChromiumEngine) return;
      const rect = host.getBoundingClientRect();
      const nw = Math.round(rect.width);
      const nh = Math.round(rect.height);
      if (nw < 12 || nh < 12) return;
      const cs = window.getComputedStyle(host);
      const nr = Math.round(parseFloat(cs.borderTopLeftRadius) || nh / 2);

      // Ignore sub-pixel / tiny animation jitter so spring resizing stays buttery smooth.
      if (Math.abs(nw - lastW) < 4 && Math.abs(nh - lastH) < 4 && Math.abs(nr - lastR) < 3) {
        return;
      }
      lastW = nw;
      lastH = nh;
      lastR = nr;

      const { dispUrl, scale } = getDisplacementMap(nw, nh, nr, refraction);
      if (!dispUrl) {
        applyFilter(false);
        return;
      }
      setGeom({ w: nw, h: nh, dispUrl, scale });
      applyFilter(true);
    };

    measure();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(host);

    // Lightweight GPU pointer-glare highlight (mutates CSS vars only — zero React re-renders).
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
      host.removeAttribute('data-ala-glass-swell');
      host.removeAttribute('data-ala-glass-ready');
      host.style.removeProperty('--lg-glare-opacity');
      host.style.removeProperty('--lg-bg');
      host.style.removeProperty('--lg-shadow');
      host.style.removeProperty('--lg-backdrop');
    };
  }, [disabled, effectiveTint, effectiveBlur, floating, swell, r, g, b, isLightTint, refraction, filterId]);

  if (disabled) return null;

  const scaleG = geom?.scale ?? 18;
  const split = clamp(dispersion, 0, 0.5) * 0.48;
  const scaleR = +(scaleG * (1 + split)).toFixed(2);
  const scaleB = +(scaleG * (1 - split)).toFixed(2);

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
                <feImage
                  href={geom.dispUrl}
                  x="0"
                  y="0"
                  width={geom.w}
                  height={geom.h}
                  preserveAspectRatio="none"
                  result="map"
                />
                {/* Chromatic RGB prism dispersion along the curved glass bezel */}
                <feDisplacementMap
                  in="SourceGraphic"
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
                  in="SourceGraphic"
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
                  in="SourceGraphic"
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
                <feBlend in="chRG" in2="chB" mode="screen" />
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

/** Style overrides keeping the outer glass shadow, rim light, and backdrop-filter crisp. */
export const alaGlassHostStyle = {
  overflow: 'visible',
  isolation: 'isolate',
} as unknown as ViewStyle;

/** Exact color-matched clear liquid glass optics (zero frosting, 60/120fps GPU refraction). */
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
        refraction: 1.15,
        dispersion: 0.22,
      },
    };
  }
  if (showWallpaper) {
    return {
      surface: 'liquid',
      tint: 0.12,
      blur: 0,
      optics: {
        tintColor: 'rgb(20, 20, 30)',
        refraction: 1.25,
        dispersion: 0.28,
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
        refraction: 1.2,
        dispersion: 0.24,
      },
    };
  }
  if (themeId === 'pink') {
    return {
      surface: 'liquid',
      tint: 0.16,
      blur: 0,
      optics: {
        tintColor: 'rgb(252, 231, 243)',
        refraction: 1.2,
        dispersion: 0.24,
      },
    };
  }
  return {
    surface: 'liquid',
    tint: 0.14,
    blur: 0,
    optics: {
      tintColor: 'rgb(43, 45, 49)',
      refraction: 1.2,
      dispersion: 0.24,
    },
  };
}
