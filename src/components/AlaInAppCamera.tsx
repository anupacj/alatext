import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { X, RefreshCw, Image as ImageIcon, Camera } from "lucide-react-native";

export interface AlaInAppCameraProps {
  visible: boolean;
  onClose: () => void;
  onCapture: (result: { file: Blob; previewUrl: string; mimeType: string }) => void;
  onOpenGallery?: () => void;
  onFallbackSystemCamera?: () => void;
}

/**
 * Full-screen in-app Web/PWA camera (`navigator.mediaDevices.getUserMedia`).
 * Never leaves the browser tab or exits DOM fullscreen!
 */
export default function AlaInAppCamera({
  visible,
  onClose,
  onCapture,
  onOpenGallery,
  onFallbackSystemCamera,
}: AlaInAppCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [zoom, setZoom] = useState<1 | 2>(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);

  const stopStream = useCallback(() => {
    const s = streamRef.current;
    streamRef.current = null;
    if (s) {
      try {
        s.getTracks().forEach((t) => t.stop());
      } catch {}
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch {}
    }
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      if (Platform.OS !== "web" || typeof navigator === "undefined") return;
      stopStream();
      setIsLoading(true);
      setErrorMsg(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setIsLoading(false);
        setErrorMsg("Camera API isn't available on this browser.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setIsLoading(false);
      } catch (err: any) {
        setIsLoading(false);
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setErrorMsg("Camera permission was denied. Allow camera access or open the gallery.");
        } else if (name === "NotFoundError") {
          setErrorMsg("No camera detected on this device.");
        } else {
          setErrorMsg(err?.message || "Couldn't open the camera.");
        }
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (!visible || Platform.OS !== "web") {
      stopStream();
      return;
    }
    setZoom(1);
    startCamera(facingMode);
    return () => {
      stopStream();
    };
  }, [visible, facingMode, startCamera, stopStream]);

  const handleFlip = useCallback(() => {
    setZoom(1);
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  }, []);

  const handleCapture = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    try {
      if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(18);
    } catch {}
    setFlash(true);
    setTimeout(() => setFlash(false), 160);

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    // Apply digital zoom crop if 2x selected
    const srcW = vw / zoom;
    const srcH = vh / zoom;
    const srcX = (vw - srcW) / 2;
    const srcY = (vh - srcH) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(srcW);
    canvas.height = Math.round(srcH);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, srcX, srcY, srcW, srcH, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const previewUrl = URL.createObjectURL(blob);
        stopStream();
        onCapture({ file: blob, previewUrl, mimeType: "image/jpeg" });
      },
      "image/jpeg",
      0.92
    );
  }, [facingMode, zoom, stopStream, onCapture]);

  if (!visible || Platform.OS !== "web") return null;

  return (
    <View style={styles.root}>
      {/* Live Camera Video */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `${facingMode === "user" ? "scaleX(-1) " : ""}scale(${zoom})`,
          transition: "transform 0.22s ease",
          backgroundColor: "#000",
        }}
      />

      {/* Shutter Flash */}
      {flash && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(255,255,255,0.85)", zIndex: 40 }]}
        />
      )}

      {/* Loading / Error states */}
      {isLoading && !errorMsg && (
        <View style={styles.centerOverlay}>
          <ActivityIndicator size="large" color="#ffffff" />
          <Text style={styles.statusText}>Opening camera…</Text>
        </View>
      )}

      {errorMsg && (
        <View style={styles.centerOverlay}>
          <Camera size={40} color="rgba(255,255,255,0.65)" />
          <Text style={styles.errorText}>{errorMsg}</Text>
          <View style={styles.fallbackRow}>
            {onFallbackSystemCamera && (
              <TouchableOpacity
                onPress={() => {
                  stopStream();
                  onClose();
                  onFallbackSystemCamera();
                }}
                style={styles.fallbackBtn}
                activeOpacity={0.78}
              >
                <Text style={styles.fallbackBtnText}>System Camera</Text>
              </TouchableOpacity>
            )}
            {onOpenGallery && (
              <TouchableOpacity
                onPress={() => {
                  stopStream();
                  onClose();
                  onOpenGallery();
                }}
                style={[styles.fallbackBtn, { backgroundColor: "rgba(255,255,255,0.22)" }]}
                activeOpacity={0.78}
              >
                <Text style={styles.fallbackBtnText}>Open Gallery</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => {
            stopStream();
            onClose();
          }}
          style={styles.glassCircleBtn}
          activeOpacity={0.72}
          accessibilityLabel="Close camera"
        >
          <X size={22} color="#ffffff" />
        </TouchableOpacity>

        {!errorMsg && (
          <TouchableOpacity
            onPress={() => setZoom((z) => (z === 1 ? 2 : 1))}
            style={styles.zoomPill}
            activeOpacity={0.75}
          >
            <Text style={styles.zoomText}>{zoom}×</Text>
          </TouchableOpacity>
        )}

        <View style={{ width: 42 }} />
      </View>

      {/* Bottom Shutter Bar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          onPress={() => {
            stopStream();
            onClose();
            onOpenGallery?.();
          }}
          style={styles.glassCircleBtn}
          activeOpacity={0.72}
          accessibilityLabel="Choose from gallery"
        >
          <ImageIcon size={21} color="#ffffff" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleCapture}
          disabled={isLoading || !!errorMsg}
          activeOpacity={0.8}
          style={[styles.shutterOuter, (isLoading || !!errorMsg) && { opacity: 0.4 }]}
          accessibilityLabel="Take photo"
        >
          <View style={styles.shutterInner} />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleFlip}
          disabled={isLoading || !!errorMsg}
          style={[styles.glassCircleBtn, (isLoading || !!errorMsg) && { opacity: 0.4 }]}
          activeOpacity={0.72}
          accessibilityLabel="Switch camera"
        >
          <RefreshCw size={20} color="#ffffff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: "fixed" as any,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#000000",
    zIndex: 99990,
  },
  topBar: {
    position: "absolute",
    top: 20,
    left: 16,
    right: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    zIndex: 10,
  },
  bottomBar: {
    position: "absolute",
    bottom: 34,
    left: 24,
    right: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    zIndex: 10,
  },
  glassCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(18, 20, 26, 0.45)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
    alignItems: "center",
    justifyContent: "center",
    backdropFilter: "blur(14px)",
    WebkitBackdropFilter: "blur(14px)",
    cursor: "pointer",
  } as any,
  zoomPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(18, 20, 26, 0.48)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.24)",
    backdropFilter: "blur(14px)",
    WebkitBackdropFilter: "blur(14px)",
    cursor: "pointer",
  } as any,
  zoomText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Josefin Sans",
  },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  } as any,
  shutterInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: "#ffffff",
  },
  centerOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    gap: 14,
    zIndex: 5,
  },
  statusText: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 14,
    fontFamily: "Josefin Sans",
  },
  errorText: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 14.5,
    fontFamily: "Josefin Sans",
    textAlign: "center",
    lineHeight: 21,
  },
  fallbackRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  fallbackBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    cursor: "pointer",
  } as any,
  fallbackBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "600",
    fontFamily: "Josefin Sans",
  },
});
