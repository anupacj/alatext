import { Platform } from "react-native";

let userExitedFullscreen = false;

export function isFullscreenActive(): boolean {
  if (Platform.OS !== "web" || typeof document === "undefined") return false;
  return !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
}

export function wasFullscreenManuallyExited(): boolean {
  return userExitedFullscreen;
}

export function setUserExitedFullscreen(exited: boolean) {
  userExitedFullscreen = exited;
}

export function isMobileDevice(): boolean {
  if (Platform.OS !== "web") return true;
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isTouch = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);
  const isNarrow = window.innerWidth < 768;
  return isMobileUA || (isTouch && isNarrow);
}

/**
 * Extra-strict mobile check for automatic fullscreen entry/re-entry.
 * Never returns true on desktop PC browsers (even narrow-resized windows or
 * touchscreen laptops using a mouse/trackpad with `pointer: fine`).
 */
export function isStrictMobileDevice(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent || "";
  const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  if (!isMobileUA) {
    try {
      if (typeof window.matchMedia === "function" && window.matchMedia("(pointer: fine)").matches) {
        return false;
      }
    } catch (e) {}
  }
  return isMobileDevice();
}

export function canRequestFullscreen(): boolean {
  if (Platform.OS !== "web" || typeof document === "undefined") return false;
  const el = document.documentElement as any;
  return !!(el?.requestFullscreen || el?.webkitRequestFullscreen || el?.mozRequestFullScreen || el?.msRequestFullscreen);
}

export function tryEnterFullscreen(forceOnDesktop = false, isManual = false) {
  if (Platform.OS !== "web" || typeof document === "undefined" || typeof window === "undefined") return;
  if (forceOnDesktop || isManual) {
    userExitedFullscreen = false;
  }
  if (isFullscreenActive()) return;

  // STRICT REQUIREMENT: Only enter fullscreen automatically on MOBILE devices. Never on Web PC.
  if (!forceOnDesktop && !isStrictMobileDevice()) {
    return;
  }

  try {
    const el = document.documentElement as any;
    const rfs = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
    if (rfs) {
      let p: any;
      try {
        p = rfs.call(el, { navigationUI: "hide" });
      } catch (err) {
        try {
          p = rfs.call(el);
        } catch (e2) {}
      }
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
    }
  } catch (e) {}
}

/**
 * Best-effort fullscreen restore strictly for mobile devices.
 * Respects manual user exit and completely no-ops on desktop PC.
 */
export function tryRestoreFullscreenOnMobile() {
  if (Platform.OS !== "web" || typeof document === "undefined" || typeof window === "undefined") return;
  if (userExitedFullscreen) return;
  if (isFullscreenActive()) return;
  if (!isStrictMobileDevice()) return;
  tryEnterFullscreen(false, false);
}

export function exitFullscreen() {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  userExitedFullscreen = true;
  try {
    const doc = document as any;
    const efs = doc.exitFullscreen || doc.webkitExitFullscreen || doc.mozCancelFullScreen || doc.msExitFullscreen;
    if (efs) {
      const p = efs.call(doc);
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
    }
  } catch (e) {}
}
