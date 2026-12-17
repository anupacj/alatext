import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Image,
  Platform,
  ScrollView,
} from "react-native";
import {
  Download,
  Copy,
  ExternalLink,
  X,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Layers,
} from "lucide-react-native";

export interface ZoomableImageViewerProps {
  visible: boolean;
  imageUrl?: string | null;
  images?: string[];
  initialIndex?: number;
  onClose: () => void;
  onDownload?: (url: string) => void;
  onCopy?: (url: string) => void;
  viewerToast?: string | null;
}

export const ZoomableImageViewer: React.FC<ZoomableImageViewerProps> = ({
  visible,
  imageUrl,
  images,
  initialIndex = 0,
  onClose,
  onDownload,
  onCopy,
  viewerToast,
}) => {
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  const containerRef = useRef<any>(null);
  const scaleRef = useRef(1);
  const translateRef = useRef({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number; startTx: number; startTy: number } | null>(null);
  const pinchStartRef = useRef<{
    dist: number;
    startScale: number;
    startTx: number;
    startTy: number;
    midX: number;
    midY: number;
  } | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingTransformRef = useRef<{ scale: number; x: number; y: number } | null>(null);
  const lastTapRef = useRef<number>(0);

  const applyTransform = useCallback((nextScale: number, nextX: number, nextY: number) => {
    const clampedScale = Math.min(5, Math.max(1, nextScale));
    const finalX = clampedScale <= 1.01 ? 0 : nextX;
    const finalY = clampedScale <= 1.01 ? 0 : nextY;
    scaleRef.current = clampedScale;
    translateRef.current = { x: finalX, y: finalY };
    pendingTransformRef.current = { scale: clampedScale, x: finalX, y: finalY };

    if (typeof requestAnimationFrame === "function") {
      if (rafRef.current == null) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = null;
          const p = pendingTransformRef.current;
          if (p) {
            setScale(p.scale);
            setTranslate({ x: p.x, y: p.y });
          }
        });
      }
    } else {
      setScale(clampedScale);
      setTranslate({ x: finalX, y: finalY });
    }
  }, []);

  // Consolidate images list
  const activeImages = useMemo(() => {
    if (images && images.length > 0) return images;
    if (imageUrl) return [imageUrl];
    return [];
  }, [images, imageUrl]);

  const totalImages = activeImages.length;
  const currentUrl = activeImages[currentIndex] || imageUrl || "";

  // Reset transformations and sync index when image list changes or viewer is opened
  useEffect(() => {
    if (visible) {
      scaleRef.current = 1;
      translateRef.current = { x: 0, y: 0 };
      pinchStartRef.current = null;
      dragStartRef.current = null;
      setScale(1);
      setTranslate({ x: 0, y: 0 });
      setIsDragging(false);
      const safeIdx = typeof initialIndex === "number" ? Math.max(0, Math.min(initialIndex, totalImages - 1)) : 0;
      setCurrentIndex(safeIdx >= 0 ? safeIdx : 0);
    }
    return () => {
      if (rafRef.current != null && typeof cancelAnimationFrame === "function") {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [visible, initialIndex, totalImages]);

  // Navigation handlers (WEB ONLY carousel)
  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      scaleRef.current = 1;
      translateRef.current = { x: 0, y: 0 };
      setScale(1);
      setTranslate({ x: 0, y: 0 });
      setCurrentIndex((prev) => Math.max(0, prev - 1));
    }
  }, [currentIndex]);

  const handleNext = useCallback(() => {
    if (currentIndex < totalImages - 1) {
      scaleRef.current = 1;
      translateRef.current = { x: 0, y: 0 };
      setScale(1);
      setTranslate({ x: 0, y: 0 });
      setCurrentIndex((prev) => Math.min(totalImages - 1, prev + 1));
    }
  }, [currentIndex, totalImages]);

  // Zoom helpers
  const handleZoomIn = useCallback(() => {
    const next = Math.min(5, Number((scaleRef.current + 0.5).toFixed(2)));
    applyTransform(next, translateRef.current.x, translateRef.current.y);
  }, [applyTransform]);

  const handleZoomOut = useCallback(() => {
    const next = Math.max(1, Number((scaleRef.current - 0.5).toFixed(2)));
    applyTransform(next, next === 1 ? 0 : translateRef.current.x, next === 1 ? 0 : translateRef.current.y);
  }, [applyTransform]);

  const handleResetZoom = useCallback(() => {
    applyTransform(1, 0, 0);
  }, [applyTransform]);

  const handleDoubleTap = useCallback(() => {
    if (scaleRef.current > 1.05) {
      applyTransform(1, 0, 0);
    } else {
      applyTransform(2.5, 0, 0);
    }
  }, [applyTransform]);

  // Web mouse wheel, native-feel mobile touch pinch/pan & keyboard shortcuts
  useEffect(() => {
    if (Platform.OS !== "web" || !visible) return;

    const el = containerRef.current as HTMLElement | null;
    if (!el) return;

    const getPoint = (t: Touch) => ({ x: t.clientX, y: t.clientY });
    const getCenterOffset = (mx: number, my: number) => {
      const rect = el.getBoundingClientRect();
      return {
        x: mx - (rect.left + rect.width / 2),
        y: my - (rect.top + rect.height / 2),
      };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const p0 = getPoint(e.touches[0]);
        const p1 = getPoint(e.touches[1]);
        const dist = Math.hypot(p0.x - p1.x, p0.y - p1.y);
        const mid = getCenterOffset((p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
        pinchStartRef.current = {
          dist: Math.max(dist, 10),
          startScale: scaleRef.current,
          startTx: translateRef.current.x,
          startTy: translateRef.current.y,
          midX: mid.x,
          midY: mid.y,
        };
        dragStartRef.current = null;
      } else if (e.touches.length === 1) {
        const p0 = getPoint(e.touches[0]);
        const now = Date.now();
        if (now - lastTapRef.current < 280) {
          e.preventDefault();
          handleDoubleTap();
          lastTapRef.current = 0;
          return;
        }
        lastTapRef.current = now;
        dragStartRef.current = {
          x: p0.x,
          y: p0.y,
          startTx: translateRef.current.x,
          startTy: translateRef.current.y,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartRef.current) {
        e.preventDefault();
        const p0 = getPoint(e.touches[0]);
        const p1 = getPoint(e.touches[1]);
        const dist = Math.hypot(p0.x - p1.x, p0.y - p1.y);
        const mid = getCenterOffset((p0.x + p1.x) / 2, (p0.y + p1.y) / 2);

        const ps = pinchStartRef.current;
        const ratio = dist / ps.dist;
        const nextScale = Math.min(5, Math.max(1, ps.startScale * ratio));
        const actualRatio = nextScale / ps.startScale;

        // Keep pinch midpoint anchored + follow two-finger pan
        const nextTx = mid.x - (ps.midX - ps.startTx) * actualRatio;
        const nextTy = mid.y - (ps.midY - ps.startTy) * actualRatio;
        applyTransform(nextScale, nextTx, nextTy);
      } else if (e.touches.length === 1 && dragStartRef.current) {
        const p0 = getPoint(e.touches[0]);
        const dx = p0.x - dragStartRef.current.x;
        const dy = p0.y - dragStartRef.current.y;
        if (scaleRef.current > 1.02) {
          e.preventDefault();
          applyTransform(
            scaleRef.current,
            dragStartRef.current.startTx + dx,
            dragStartRef.current.startTy + dy
          );
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 1 && pinchStartRef.current) {
        // Smoothly transition from 2 fingers to 1-finger pan without jumping
        const p0 = getPoint(e.touches[0]);
        pinchStartRef.current = null;
        dragStartRef.current = {
          x: p0.x,
          y: p0.y,
          startTx: translateRef.current.x,
          startTy: translateRef.current.y,
        };
        return;
      }

      if (e.touches.length === 0) {
        if (dragStartRef.current && scaleRef.current <= 1.02 && totalImages > 1 && e.changedTouches.length > 0) {
          const dx = e.changedTouches[0].clientX - dragStartRef.current.x;
          if (dx < -60) handleNext();
          else if (dx > 60) handlePrev();
        }
        pinchStartRef.current = null;
        dragStartRef.current = null;
        if (scaleRef.current <= 1.02) {
          applyTransform(1, 0, 0);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      const next = Math.min(5, Math.max(1, Number((scaleRef.current + delta).toFixed(2))));
      applyTransform(next, next <= 1.01 ? 0 : translateRef.current.x, next <= 1.01 ? 0 : translateRef.current.y);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "+" || e.key === "=") {
        handleZoomIn();
      } else if (e.key === "-" || e.key === "_") {
        handleZoomOut();
      } else if (e.key === "0") {
        handleResetZoom();
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: false });
    el.addEventListener("touchcancel", onTouchEnd, { passive: false });
    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [visible, totalImages, onClose, handlePrev, handleNext, handleZoomIn, handleZoomOut, handleResetZoom, handleDoubleTap, applyTransform]);

  // Pointer/Mouse Drag on Web (mouse only; touch uses dedicated multi-touch handlers above)
  const handlePointerDown = (e: any) => {
    const pType = e.pointerType ?? e.nativeEvent?.pointerType;
    if (pType === "touch") return;
    if (e.button !== 0 && e.nativeEvent?.button !== 0) return; // only left click
    const clientX = e.clientX ?? e.nativeEvent?.clientX ?? 0;
    const clientY = e.clientY ?? e.nativeEvent?.clientY ?? 0;
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      handleDoubleTap();
      lastTapRef.current = 0;
      return;
    }
    lastTapRef.current = now;

    setIsDragging(true);
    dragStartRef.current = {
      x: clientX,
      y: clientY,
      startTx: translateRef.current.x,
      startTy: translateRef.current.y,
    };
    if (e.target?.setPointerCapture && e.pointerId) {
      try { e.target.setPointerCapture(e.pointerId); } catch {}
    }
  };

  const handlePointerMove = (e: any) => {
    const pType = e.pointerType ?? e.nativeEvent?.pointerType;
    if (pType === "touch") return;
    if (!isDragging || !dragStartRef.current) return;
    const clientX = e.clientX ?? e.nativeEvent?.clientX ?? 0;
    const clientY = e.clientY ?? e.nativeEvent?.clientY ?? 0;
    const dx = clientX - dragStartRef.current.x;
    const dy = clientY - dragStartRef.current.y;

    if (scaleRef.current > 1.01) {
      applyTransform(
        scaleRef.current,
        dragStartRef.current.startTx + dx,
        dragStartRef.current.startTy + dy
      );
    }
  };

  const handlePointerUp = (e: any) => {
    const pType = e.pointerType ?? e.nativeEvent?.pointerType;
    if (pType === "touch") return;
    if (isDragging && dragStartRef.current) {
      const clientX = e.clientX ?? e.nativeEvent?.clientX ?? 0;
      const dx = clientX - dragStartRef.current.x;

      // Web gesture: Swipe left/right when at 1x scale to change photo
      if (Platform.OS === "web" && scaleRef.current <= 1.02 && totalImages > 1) {
        if (dx < -60) {
          handleNext();
        } else if (dx > 60) {
          handlePrev();
        }
      }

      setIsDragging(false);
      dragStartRef.current = null;
    }
  };

  // Touch Pinch & Pan for Native Mobile
  const handleTouchStart = (e: any) => {
    const touches = e.nativeEvent.touches;
    if (!touches) return;

    if (touches.length === 2) {
      const dx = touches[0].pageX - touches[1].pageX;
      const dy = touches[0].pageY - touches[1].pageY;
      pinchStartRef.current = {
        dist: Math.max(Math.hypot(dx, dy), 10),
        startScale: scaleRef.current,
        startTx: translateRef.current.x,
        startTy: translateRef.current.y,
        midX: (touches[0].pageX + touches[1].pageX) / 2,
        midY: (touches[0].pageY + touches[1].pageY) / 2,
      };
      dragStartRef.current = null;
    } else if (touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        handleDoubleTap();
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;

      if (scaleRef.current > 1.01) {
        dragStartRef.current = {
          x: touches[0].pageX,
          y: touches[0].pageY,
          startTx: translateRef.current.x,
          startTy: translateRef.current.y,
        };
      }
    }
  };

  const handleTouchMove = (e: any) => {
    const touches = e.nativeEvent.touches;
    if (!touches) return;

    if (touches.length === 2 && pinchStartRef.current) {
      const dx = touches[0].pageX - touches[1].pageX;
      const dy = touches[0].pageY - touches[1].pageY;
      const dist = Math.hypot(dx, dy);
      const midX = (touches[0].pageX + touches[1].pageX) / 2;
      const midY = (touches[0].pageY + touches[1].pageY) / 2;
      const ps = pinchStartRef.current;
      const nextScale = Math.min(5, Math.max(1, ps.startScale * (dist / ps.dist)));
      const nextTx = ps.startTx + (midX - ps.midX);
      const nextTy = ps.startTy + (midY - ps.midY);
      applyTransform(nextScale, nextTx, nextTy);
    } else if (touches.length === 1 && dragStartRef.current && scaleRef.current > 1.01) {
      const dx = touches[0].pageX - dragStartRef.current.x;
      const dy = touches[0].pageY - dragStartRef.current.y;
      applyTransform(
        scaleRef.current,
        dragStartRef.current.startTx + dx,
        dragStartRef.current.startTy + dy
      );
    }
  };

  const handleTouchEnd = (e: any) => {
    const touches = e?.nativeEvent?.touches;
    if (touches && touches.length === 1 && pinchStartRef.current) {
      pinchStartRef.current = null;
      dragStartRef.current = {
        x: touches[0].pageX,
        y: touches[0].pageY,
        startTx: translateRef.current.x,
        startTy: translateRef.current.y,
      };
      return;
    }
    pinchStartRef.current = null;
    dragStartRef.current = null;
    if (scaleRef.current <= 1.02) {
      applyTransform(1, 0, 0);
    }
  };

  if (!visible || !currentUrl) return null;

  const isWeb = Platform.OS === "web";
  const hasMultiple = totalImages > 1;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        {/* Main Image Viewport */}
        <View
          ref={containerRef}
          style={styles.imageContainer}
          // @ts-ignore
          onPointerDown={isWeb ? handlePointerDown : undefined}
          // @ts-ignore
          onPointerMove={isWeb ? handlePointerMove : undefined}
          // @ts-ignore
          onPointerUp={isWeb ? handlePointerUp : undefined}
          onTouchStart={!isWeb ? handleTouchStart : undefined}
          onTouchMove={!isWeb ? handleTouchMove : undefined}
          onTouchEnd={!isWeb ? handleTouchEnd : undefined}
        >
          <Image
            source={{ uri: currentUrl }}
            style={[
              styles.fullImage,
              {
                transform: [
                  { translateX: translate.x },
                  { translateY: translate.y },
                  { scale },
                ],
              },
            ]}
            resizeMode="contain"
          />
        </View>

        {/* WEB ONLY: Left Chevron Arrow Button */}
        {isWeb && hasMultiple && currentIndex > 0 && (
          <TouchableOpacity
            style={[styles.navBtn, styles.navBtnLeft]}
            onPress={handlePrev}
            activeOpacity={0.8}
            accessibilityLabel="Previous photo"
          >
            <ChevronLeft size={28} color="#ffffff" />
          </TouchableOpacity>
        )}

        {/* WEB ONLY: Right Chevron Arrow Button */}
        {isWeb && hasMultiple && currentIndex < totalImages - 1 && (
          <TouchableOpacity
            style={[styles.navBtn, styles.navBtnRight]}
            onPress={handleNext}
            activeOpacity={0.8}
            accessibilityLabel="Next photo"
          >
            <ChevronRight size={28} color="#ffffff" />
          </TouchableOpacity>
        )}

        {/* WEB ONLY: Top-Left Clump Counter Pill */}
        {isWeb && hasMultiple && (
          <View style={styles.counterBadge}>
            <Layers size={14} color="#f43f5e" />
            <Text style={styles.counterBadgeText}>
              {currentIndex + 1} / {totalImages}
            </Text>
          </View>
        )}

        {/* Top-Right Floating Toolbar */}
        <View style={styles.toolbar}>
          {/* Zoom Out */}
          <TouchableOpacity
            style={[styles.toolBtn, scale <= 1 && styles.toolBtnDisabled]}
            onPress={handleZoomOut}
            disabled={scale <= 1}
            accessibilityLabel="Zoom out"
          >
            <ZoomOut size={17} color={scale <= 1 ? "rgba(255,255,255,0.3)" : "#ffffff"} />
          </TouchableOpacity>

          {/* Zoom Badge */}
          <TouchableOpacity
            style={styles.zoomBadge}
            onPress={handleResetZoom}
            accessibilityLabel="Reset zoom"
          >
            <Text style={styles.zoomBadgeText}>{Math.round(scale * 100)}%</Text>
          </TouchableOpacity>

          {/* Zoom In */}
          <TouchableOpacity
            style={[styles.toolBtn, scale >= 5 && styles.toolBtnDisabled]}
            onPress={handleZoomIn}
            disabled={scale >= 5}
            accessibilityLabel="Zoom in"
          >
            <ZoomIn size={17} color={scale >= 5 ? "rgba(255,255,255,0.3)" : "#ffffff"} />
          </TouchableOpacity>

          <View style={styles.toolbarDivider} />

          {/* Download Button */}
          {onDownload && (
            <TouchableOpacity
              style={styles.toolBtn}
              onPress={() => onDownload(currentUrl)}
              accessibilityLabel="Download photo"
            >
              <Download size={17} color="#ffffff" />
            </TouchableOpacity>
          )}

          {/* Copy Button */}
          {onCopy && (
            <TouchableOpacity
              style={styles.toolBtn}
              onPress={() => onCopy(currentUrl)}
              accessibilityLabel="Copy photo"
            >
              <Copy size={17} color="#ffffff" />
            </TouchableOpacity>
          )}

          {/* Open Original in Web */}
          {isWeb && (
            <TouchableOpacity
              style={styles.toolBtn}
              onPress={() => window.open(currentUrl, "_blank")}
              accessibilityLabel="Open original"
            >
              <ExternalLink size={17} color="#ffffff" />
            </TouchableOpacity>
          )}

          {/* Close Button */}
          <TouchableOpacity
            style={[styles.toolBtn, styles.closeBtn]}
            onPress={onClose}
            accessibilityLabel="Close viewer"
          >
            <X size={18} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* WEB ONLY: Bottom Thumbnail Strip for Album Clumps */}
        {isWeb && hasMultiple && (
          <View style={styles.thumbnailStripContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbnailStripContent}
            >
              {activeImages.map((uri, idx) => {
                const isActive = idx === currentIndex;
                return (
                  <TouchableOpacity
                    key={`${uri}-${idx}`}
                    onPress={() => {
                      setScale(1);
                      setTranslate({ x: 0, y: 0 });
                      setCurrentIndex(idx);
                    }}
                    style={[
                      styles.thumbnailItem,
                      isActive && styles.thumbnailItemActive,
                    ]}
                    activeOpacity={0.8}
                  >
                    <Image source={{ uri }} style={styles.thumbnailImg} resizeMode="cover" />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Bottom Zoom & Pan Hint */}
        {scale > 1 && (
          <View style={[styles.panHint, isWeb && hasMultiple && { bottom: 90 }]}>
            <Text style={styles.panHintText}>Drag to pan • Double-tap or click % to reset</Text>
          </View>
        )}

        {/* Viewer Toast Notification */}
        {viewerToast && (
          <View style={styles.toastContainer}>
            <Text style={styles.toastText}>{viewerToast}</Text>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.94)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 999999,
  },
  imageContainer: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    ...(Platform.OS === "web"
      ? ({
          touchAction: "none",
          userSelect: "none",
          WebkitUserSelect: "none",
        } as any)
      : {}),
  },
  fullImage: {
    width: "100%",
    height: "85%",
  },
  navBtn: {
    position: "absolute",
    top: "50%",
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(24, 24, 30, 0.78)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    zIndex: 2000,
    marginTop: -26,
    ...(Platform.OS === "web"
      ? ({
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          cursor: "pointer",
          boxShadow: "0 4px 16px rgba(0, 0, 0, 0.45)",
          transition: "transform 0.15s ease, background-color 0.15s ease",
        } as any)
      : {}),
  },
  navBtnLeft: {
    left: 24,
  },
  navBtnRight: {
    right: 24,
  },
  counterBadge: {
    position: "absolute",
    top: Platform.OS === "web" ? 24 : 52,
    left: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(18, 18, 22, 0.85)",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    zIndex: 1000,
    ...(Platform.OS === "web"
      ? ({
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
        } as any)
      : {}),
  },
  counterBadgeText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Josefin Sans",
    letterSpacing: 0.5,
  },
  toolbar: {
    position: "absolute",
    top: Platform.OS === "web" ? 24 : 52,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(18, 18, 22, 0.82)",
    borderRadius: 24,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    zIndex: 1000,
    ...(Platform.OS === "web"
      ? ({
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
        } as any)
      : {}),
  },
  toolBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    justifyContent: "center",
    alignItems: "center",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  toolBtnDisabled: {
    opacity: 0.4,
    ...(Platform.OS === "web" ? ({ cursor: "default" } as any) : {}),
  },
  closeBtn: {
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    marginLeft: 2,
  },
  toolbarDivider: {
    width: 1,
    height: 20,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    marginHorizontal: 3,
  },
  zoomBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    minWidth: 46,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  zoomBadgeText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
    fontFamily: "Josefin Sans",
    letterSpacing: 0.3,
  },
  thumbnailStripContainer: {
    position: "absolute",
    bottom: 24,
    left: 20,
    right: 20,
    alignItems: "center",
    zIndex: 1500,
  },
  thumbnailStripContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(18, 18, 24, 0.82)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    maxWidth: "90%",
    ...(Platform.OS === "web"
      ? ({
          backdropFilter: "blur(14px)",
          WebkitBackdropFilter: "blur(14px)",
        } as any)
      : {}),
  },
  thumbnailItem: {
    width: 48,
    height: 48,
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "transparent",
    opacity: 0.5,
    ...(Platform.OS === "web"
      ? ({
          cursor: "pointer",
          transition: "opacity 0.15s ease, border-color 0.15s ease, transform 0.15s ease",
        } as any)
      : {}),
  },
  thumbnailItemActive: {
    borderColor: "#f43f5e",
    opacity: 1,
    transform: [{ scale: 1.08 }],
  },
  thumbnailImg: {
    width: "100%",
    height: "100%",
  },
  panHint: {
    position: "absolute",
    bottom: 30,
    alignSelf: "center",
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    zIndex: 1000,
  },
  panHintText: {
    color: "rgba(255, 255, 255, 0.75)",
    fontSize: 12,
    fontFamily: "Josefin Sans",
  },
  toastContainer: {
    position: "absolute",
    bottom: 48,
    alignSelf: "center",
    backgroundColor: "rgba(24, 24, 28, 0.94)",
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    zIndex: 1001,
  },
  toastText: {
    color: "#ffffff",
    fontSize: 14,
    fontFamily: "Josefin Sans",
    fontWeight: "600",
  },
});

export default ZoomableImageViewer;
