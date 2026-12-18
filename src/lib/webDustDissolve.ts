/**
 * Web-compatible Dust dissolve particle effect matching dissolve-ui's `dust` preset:
 * snapshots the target DOM element's bubble/text/media onto an offscreen canvas,
 * breaks it into grains (capped at maxGrains), and drifts them away left-edge-first.
 */

export interface WebDustOptions {
  grain?: number;
  duration?: number;
  maxGrains?: number;
}

interface GrainParticle {
  x: number;
  y: number;
  size: number;
  color: string;
  delay: number;
  life: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function findVisibleBubbleElement(root: HTMLElement): HTMLElement {
  const candidates = Array.from(root.querySelectorAll<HTMLElement>("*"));
  let best = root;
  let bestScore = 0;

  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width < 12 || rect.height < 12) continue;
    const cs = window.getComputedStyle(el);
    const bg = cs.backgroundColor;
    const hasBg = bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent";
    const hasGrad = cs.backgroundImage && cs.backgroundImage !== "none";
    const isImg = el.tagName === "IMG";
    if (hasBg || hasGrad || isImg) {
      const area = rect.width * rect.height;
      if (area > bestScore) {
        bestScore = area;
        best = el;
      }
    }
  }
  return best;
}

function captureElementToCanvas(target: HTMLElement): {
  canvas: HTMLCanvasElement;
  rect: DOMRect;
} | null {
  const rect = target.getBoundingClientRect();
  const w = Math.round(rect.width);
  const h = Math.round(rect.height);
  if (w <= 0 || h <= 0) return null;

  const offscreen = document.createElement("canvas");
  offscreen.width = w;
  offscreen.height = h;
  const ctx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  // Draw backgrounds of target & children
  const allEls = [target, ...Array.from(target.querySelectorAll<HTMLElement>("*"))];
  for (const el of allEls) {
    const er = el.getBoundingClientRect();
    if (er.width <= 0 || er.height <= 0) continue;
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) {
      continue;
    }

    const lx = er.left - rect.left;
    const ly = er.top - rect.top;
    const radius = parseFloat(cs.borderTopLeftRadius) || 0;
    const bg = cs.backgroundColor;

    if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") {
      ctx.save();
      drawRoundedRect(ctx, lx, ly, er.width, er.height, radius);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.restore();
    } else if (cs.backgroundImage && cs.backgroundImage.includes("gradient(")) {
      const colorMatches = cs.backgroundImage.match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g);
      if (colorMatches && colorMatches.length >= 2) {
        ctx.save();
        drawRoundedRect(ctx, lx, ly, er.width, er.height, radius);
        const grad = ctx.createLinearGradient(lx, ly, lx + er.width, ly + er.height);
        colorMatches.forEach((col, i) => {
          grad.addColorStop(i / (colorMatches.length - 1), col);
        });
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      }
    }

    if (el.tagName === "IMG") {
      const imgEl = el as HTMLImageElement;
      if (imgEl.complete && imgEl.naturalWidth > 0) {
        try {
          ctx.save();
          drawRoundedRect(ctx, lx, ly, er.width, er.height, radius);
          ctx.clip();
          ctx.drawImage(imgEl, lx, ly, er.width, er.height);
          ctx.restore();
          // Test if canvas became tainted by CORS
          ctx.getImageData(0, 0, 1, 1);
        } catch {
          // Cross-origin image without CORS: recreate clean canvas & draw a soft tinted block
          const clean = document.createElement("canvas");
          clean.width = w;
          clean.height = h;
          const c2 = clean.getContext("2d", { willReadFrequently: true });
          if (c2) {
            c2.fillStyle = "rgba(180, 195, 220, 0.75)";
            drawRoundedRect(c2, lx, ly, er.width, er.height, radius || 12);
            c2.fill();
            return { canvas: clean, rect };
          }
        }
      }
    }
  }

  // Draw visible text nodes
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node.textContent;
    if (!text || !text.trim()) continue;
    const parent = node.parentElement;
    if (!parent) continue;
    const cs = window.getComputedStyle(parent);
    if (cs.display === "none" || cs.visibility === "hidden") continue;

    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = range.getClientRects();
    if (!rects.length) continue;

    ctx.save();
    ctx.fillStyle = cs.color || "#ffffff";
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.textBaseline = "top";
    const first = rects[0];
    ctx.fillText(text.trim(), first.left - rect.left, first.top - rect.top, first.width + 4);
    ctx.restore();
  }

  return { canvas: offscreen, rect };
}

export function webDustDissolve(
  element: HTMLElement | null | undefined,
  opts: WebDustOptions = {}
): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined" || !element) {
    return Promise.resolve();
  }

  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return Promise.resolve();
  }

  const target = findVisibleBubbleElement(element);
  const captured = captureElementToCanvas(target);
  if (!captured) return Promise.resolve();

  const { canvas: srcCanvas, rect } = captured;
  const srcCtx = srcCanvas.getContext("2d", { willReadFrequently: true });
  if (!srcCtx) return Promise.resolve();

  let imgData: ImageData;
  try {
    imgData = srcCtx.getImageData(0, 0, srcCanvas.width, srcCanvas.height);
  } catch {
    return Promise.resolve();
  }

  const baseGrain = Math.max(1, opts.grain ?? 2);
  const duration = Math.max(200, opts.duration ?? 1800);
  const maxGrains = opts.maxGrains ?? 6000;

  // Compute step so total sampled points stay <= maxGrains
  let step = baseGrain;
  while (
    Math.ceil(srcCanvas.width / step) * Math.ceil(srcCanvas.height / step) > maxGrains
  ) {
    step += 1;
  }

  const particles: GrainParticle[] = [];
  const data = imgData.data;
  const w = srcCanvas.width;
  const h = srcCanvas.height;

  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const idx = (y * w + x) * 4;
      const a = data[idx + 3];
      if (a < 18) continue;

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const nx = x / Math.max(1, w);
      const jitter = Math.random();
      // Left edge first, sweeping right with organic scatter
      const delay = nx * duration * 0.42 + jitter * duration * 0.14;
      const life = duration * (0.44 + Math.random() * 0.28);

      particles.push({
        x: rect.left + x,
        y: rect.top + y,
        size: Math.max(baseGrain, step * 0.95),
        color: `rgba(${r},${g},${b},${(a / 255).toFixed(3)})`,
        delay,
        life,
        vx: 45 + Math.random() * 115 + nx * 25,
        vy: -18 - Math.random() * 48 + (Math.random() - 0.5) * 24,
        ax: 25 + Math.random() * 40,
        ay: -12 + (Math.random() - 0.5) * 20,
      });
    }
  }

  if (particles.length === 0) return Promise.resolve();

  const overlay = document.createElement("canvas");
  overlay.width = Math.round(window.innerWidth * (window.devicePixelRatio || 1));
  overlay.height = Math.round(window.innerHeight * (window.devicePixelRatio || 1));
  overlay.style.position = "fixed";
  overlay.style.inset = "0";
  overlay.style.width = "100vw";
  overlay.style.height = "100vh";
  overlay.style.pointerEvents = "none";
  overlay.style.zIndex = "999999";
  document.body.appendChild(overlay);

  const ctx = overlay.getContext("2d");
  if (!ctx) {
    overlay.remove();
    return Promise.resolve();
  }
  const dpr = window.devicePixelRatio || 1;
  ctx.scale(dpr, dpr);

  return new Promise<void>((resolve) => {
    const start = performance.now();

    const frame = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      let alive = false;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (elapsed < p.delay) {
          alive = true;
          ctx.globalAlpha = 1;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y, p.size, p.size);
          continue;
        }

        const t = (elapsed - p.delay) / p.life;
        if (t >= 1) continue;

        alive = true;
        const sec = (elapsed - p.delay) / 1000;
        const px = p.x + p.vx * sec + 0.5 * p.ax * sec * sec;
        const py = p.y + p.vy * sec + 0.5 * p.ay * sec * sec;
        const alpha = 1 - smoothstep(t);
        const s = p.size * (1 - 0.35 * t);

        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(px, py, s, s);
      }

      if (alive && elapsed < duration + 250) {
        requestAnimationFrame(frame);
      } else {
        overlay.remove();
        resolve();
      }
    };

    requestAnimationFrame(frame);
  });
}
