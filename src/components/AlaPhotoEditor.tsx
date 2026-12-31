import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  X,
  RotateCw,
  Crop,
  Pencil,
  Type,
  Undo2,
  Send,
  RotateCcw,
  Check,
} from "lucide-react-native";

const BRUSH_COLORS = ["#ffffff", "#000000", "#ef4444", "#facc15", "#22c55e", "#38bdf8", "#f472b6"];
const BRUSH_SIZES = [4, 8, 14];

type ToolMode = "none" | "crop" | "draw" | "text";

type Stroke = {
  color: string;
  width: number;
  points: { x: number; y: number }[]; // normalized 0..1 on current image rect
};

type TextItem = {
  id: string;
  text: string;
  color: string;
  x: number; // normalized 0..1
  y: number;
};

type CropRect = {
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
};

export interface AlaPhotoEditorProps {
  visible: boolean;
  previewUrl: string;
  initialCaption: string;
  compressionMode: "fast" | "original";
  accentColor?: string;
  onChangeCompression: (mode: "fast" | "original") => void;
  onCaptionChange: (text: string) => void;
  onRetake: () => void;
  onCancel: () => void;
  onSend: (edited?: { file: Blob; previewUrl: string; mimeType: string; caption: string }) => void;
}

/**
 * Full-screen WhatsApp-style Web Photo Editor (crop, rotate 90°, freehand draw,
 * draggable text overlays, undo, Fast/HD toggle, caption).
 * Sends the original untouched file when no edits were made.
 */
export default function AlaPhotoEditor({
  visible,
  previewUrl,
  initialCaption,
  compressionMode,
  accentColor = "#3b82f6",
  onChangeCompression,
  onCaptionChange,
  onRetake,
  onCancel,
  onSend,
}: AlaPhotoEditorProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseImgRef = useRef<HTMLImageElement | null>(null);

  const [tool, setTool] = useState<ToolMode>("none");
  const [rotation, setRotation] = useState<number>(0); // 0, 90, 180, 270
  const [activeColor, setActiveColor] = useState<string>("#ffffff");
  const [brushSize, setBrushSize] = useState<number>(8);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [texts, setTexts] = useState<TextItem[]>([]);
  const [draftText, setDraftText] = useState("");
  const [cropRect, setCropRect] = useState<CropRect>({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
  const [appliedCrop, setAppliedCrop] = useState<CropRect | null>(null);
  const [imgRect, setImgRect] = useState<{ left: number; top: number; width: number; height: number }>({
    left: 0,
    top: 0,
    width: 300,
    height: 300,
  });
  const [isExporting, setIsExporting] = useState(false);

  const activeStrokeRef = useRef<Stroke | null>(null);
  const draggingTextRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const cropDragRef = useRef<{ mode: "move" | "br" | "tl"; startX: number; startY: number; orig: CropRect } | null>(null);

  // Reset editor state when a new image opens
  useEffect(() => {
    if (!visible) return;
    setTool("none");
    setRotation(0);
    setStrokes([]);
    setTexts([]);
    setAppliedCrop(null);
    setCropRect({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
    setDraftText("");
    setIsExporting(false);
  }, [visible, previewUrl]);

  // Compute exact rendered image rectangle inside stage (handles rotation cleanly!)
  const updateImageRect = useCallback(() => {
    const stage = stageRef.current;
    const img = baseImgRef.current;
    if (!stage || !img || !img.naturalWidth || !img.naturalHeight) return;

    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    const rotated = rotation % 180 !== 0;
    const crop = appliedCrop || { x: 0, y: 0, w: 1, h: 1 };
    const natW = img.naturalWidth * (rotated ? crop.h : crop.w);
    const natH = img.naturalHeight * (rotated ? crop.w : crop.h);
    const effW = rotated ? natH : natW;
    const effH = rotated ? natW : natH;

    const scale = Math.min((sw - 16) / effW, (sh - 16) / effH);
    const width = Math.max(40, effW * scale);
    const height = Math.max(40, effH * scale);
    setImgRect({
      left: (sw - width) / 2,
      top: (sh - height) / 2,
      width,
      height,
    });
  }, [rotation, appliedCrop]);

  useEffect(() => {
    if (!visible || Platform.OS !== "web") return;
    updateImageRect();
    window.addEventListener("resize", updateImageRect);
    return () => window.removeEventListener("resize", updateImageRect);
  }, [visible, updateImageRect, previewUrl]);

  // Render preview image + rotation + crop + strokes onto display canvas
  useEffect(() => {
    if (!visible || Platform.OS !== "web") return;
    const canvas = drawCanvasRef.current;
    const img = baseImgRef.current;
    if (!canvas || !img || !img.naturalWidth || imgRect.width < 10) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(imgRect.width * dpr);
    canvas.height = Math.round(imgRect.height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, imgRect.width, imgRect.height);

    // Draw rotated + cropped image
    ctx.save();
    ctx.translate(imgRect.width / 2, imgRect.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    const crop = appliedCrop || { x: 0, y: 0, w: 1, h: 1 };
    const sx = img.naturalWidth * crop.x;
    const sy = img.naturalHeight * crop.y;
    const sw = img.naturalWidth * crop.w;
    const sh = img.naturalHeight * crop.h;
    const drawW = rotation % 180 !== 0 ? imgRect.height : imgRect.width;
    const drawH = rotation % 180 !== 0 ? imgRect.width : imgRect.height;
    ctx.drawImage(img, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Draw freehand strokes
    for (const st of strokes) {
      if (st.points.length < 2) continue;
      ctx.beginPath();
      ctx.strokeStyle = st.color;
      ctx.lineWidth = st.width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.moveTo(st.points[0].x * imgRect.width, st.points[0].y * imgRect.height);
      for (let i = 1; i < st.points.length; i++) {
        ctx.lineTo(st.points[i].x * imgRect.width, st.points[i].y * imgRect.height);
      }
      ctx.stroke();
    }
  }, [visible, imgRect, rotation, appliedCrop, strokes]);

  const toNormPoint = (clientX: number, clientY: number) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const r = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (clientY - r.top) / r.height)),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool !== "draw") return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const pt = toNormPoint(e.clientX, e.clientY);
    const newStroke: Stroke = { color: activeColor, width: brushSize, points: [pt, pt] };
    activeStrokeRef.current = newStroke;
    setStrokes((prev) => [...prev, newStroke]);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool !== "draw" || !activeStrokeRef.current) return;
    const pt = toNormPoint(e.clientX, e.clientY);
    activeStrokeRef.current.points.push(pt);
    setStrokes((prev) => {
      const next = [...prev];
      next[next.length - 1] = { ...activeStrokeRef.current! };
      return next;
    });
  };

  const handleCanvasPointerUp = () => {
    activeStrokeRef.current = null;
  };

  const handleRotate = () => {
    setRotation((r) => (r + 90) % 360);
    setAppliedCrop(null);
    setCropRect({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
  };

  const handleUndo = () => {
    if (strokes.length > 0) {
      setStrokes((prev) => prev.slice(0, -1));
    } else if (texts.length > 0) {
      setTexts((prev) => prev.slice(0, -1));
    } else if (appliedCrop) {
      setAppliedCrop(null);
    }
  };

  const applyAspectPreset = (ratio: number | null) => {
    if (!ratio || imgRect.width <= 0 || imgRect.height <= 0) {
      setCropRect({ x: 0.06, y: 0.06, w: 0.88, h: 0.88 });
      return;
    }
    const imgRatio = imgRect.width / imgRect.height;
    let w = 0.86;
    let h = (w * imgRatio) / ratio;
    if (h > 0.86) {
      h = 0.86;
      w = (h * ratio) / imgRatio;
    }
    setCropRect({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
  };

  const handleApplyCrop = () => {
    if (appliedCrop) {
      setAppliedCrop({
        x: appliedCrop.x + cropRect.x * appliedCrop.w,
        y: appliedCrop.y + cropRect.y * appliedCrop.h,
        w: cropRect.w * appliedCrop.w,
        h: cropRect.h * appliedCrop.h,
      });
    } else {
      setAppliedCrop(cropRect);
    }
    setTool("none");
  };

  const handleAddText = () => {
    const clean = draftText.trim();
    if (!clean) {
      setTool("none");
      return;
    }
    setTexts((prev) => [
      ...prev,
      { id: `t-${Date.now()}`, text: clean, color: activeColor, x: 0.5, y: 0.5 },
    ]);
    setDraftText("");
    setTool("none");
  };

  const handleCropPointerDown = (mode: "move" | "br" | "tl", e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    cropDragRef.current = { mode, startX: e.clientX, startY: e.clientY, orig: { ...cropRect } };
  };

  const handleCropPointerMove = (e: React.PointerEvent) => {
    const drag = cropDragRef.current;
    if (!drag || imgRect.width < 10 || imgRect.height < 10) return;
    const dx = (e.clientX - drag.startX) / imgRect.width;
    const dy = (e.clientY - drag.startY) / imgRect.height;
    const minSize = 0.16;
    if (drag.mode === "move") {
      const nx = Math.max(0, Math.min(1 - drag.orig.w, drag.orig.x + dx));
      const ny = Math.max(0, Math.min(1 - drag.orig.h, drag.orig.y + dy));
      setCropRect({ ...drag.orig, x: nx, y: ny });
    } else if (drag.mode === "br") {
      const nw = Math.max(minSize, Math.min(1 - drag.orig.x, drag.orig.w + dx));
      const nh = Math.max(minSize, Math.min(1 - drag.orig.y, drag.orig.h + dy));
      setCropRect({ ...drag.orig, w: nw, h: nh });
    } else if (drag.mode === "tl") {
      const nx = Math.max(0, Math.min(drag.orig.x + drag.orig.w - minSize, drag.orig.x + dx));
      const ny = Math.max(0, Math.min(drag.orig.y + drag.orig.h - minSize, drag.orig.y + dy));
      setCropRect({ x: nx, y: ny, w: drag.orig.x + drag.orig.w - nx, h: drag.orig.y + drag.orig.h - ny });
    }
  };

  const handleCropPointerUp = () => {
    cropDragRef.current = null;
  };

  const handleConfirmSend = async () => {
    const hasEdits = rotation !== 0 || !!appliedCrop || strokes.length > 0 || texts.length > 0;
    if (!hasEdits) {
      onSend();
      return;
    }
    const img = baseImgRef.current;
    if (!img || !img.naturalWidth) {
      onSend();
      return;
    }
    setIsExporting(true);
    try {
      const crop = appliedCrop || { x: 0, y: 0, w: 1, h: 1 };
      const sx = img.naturalWidth * crop.x;
      const sy = img.naturalHeight * crop.y;
      const sw = img.naturalWidth * crop.w;
      const sh = img.naturalHeight * crop.h;
      const rotated = rotation % 180 !== 0;

      const outW = Math.round(rotated ? sh : sw);
      const outH = Math.round(rotated ? sw : sh);
      const maxDim = compressionMode === "fast" ? 1280 : 2400;
      const scale = Math.min(1, maxDim / Math.max(outW, outH));
      const finalW = Math.max(1, Math.round(outW * scale));
      const finalH = Math.max(1, Math.round(outH * scale));

      const outCanvas = document.createElement("canvas");
      outCanvas.width = finalW;
      outCanvas.height = finalH;
      const ctx = outCanvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      ctx.save();
      ctx.translate(finalW / 2, finalH / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      const dw = rotated ? finalH : finalW;
      const dh = rotated ? finalW : finalH;
      ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();

      const strokeScale = finalW / Math.max(1, imgRect.width);
      for (const st of strokes) {
        if (st.points.length < 2) continue;
        ctx.beginPath();
        ctx.strokeStyle = st.color;
        ctx.lineWidth = st.width * strokeScale;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.moveTo(st.points[0].x * finalW, st.points[0].y * finalH);
        for (let i = 1; i < st.points.length; i++) {
          ctx.lineTo(st.points[i].x * finalW, st.points[i].y * finalH);
        }
        ctx.stroke();
      }

      for (const t of texts) {
        const fontPx = Math.max(18, Math.round(28 * strokeScale));
        ctx.font = `700 ${fontPx}px "Josefin Sans", system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(0,0,0,0.65)";
        ctx.shadowBlur = Math.round(fontPx * 0.25);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x * finalW, t.y * finalH);
      }

      outCanvas.toBlob(
        (blob) => {
          setIsExporting(false);
          if (!blob) {
            onSend();
            return;
          }
          const url = URL.createObjectURL(blob);
          onSend({
            file: blob,
            previewUrl: url,
            mimeType: "image/jpeg",
            caption: initialCaption,
          });
        },
        "image/jpeg",
        compressionMode === "fast" ? 0.82 : 0.94
      );
    } catch {
      setIsExporting(false);
      onSend();
    }
  };

  if (!visible || Platform.OS !== "web") return null;

  return (
    <View style={styles.root}>
      {/* Hidden source image used for exact dimensions & canvas rendering */}
      <img
        ref={baseImgRef}
        src={previewUrl}
        crossOrigin="anonymous"
        alt=""
        onLoad={updateImageRect}
        style={{ display: "none" }}
      />

      {/* Top Glass Toolbar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onCancel} style={styles.glassCircle} activeOpacity={0.75}>
          <X size={21} color="#fff" />
        </TouchableOpacity>

        <View style={styles.toolsRow}>
          <TouchableOpacity
            onPress={() => onChangeCompression(compressionMode === "fast" ? "original" : "fast")}
            style={[styles.hdPill, compressionMode === "original" && styles.hdPillActive]}
            activeOpacity={0.75}
          >
            <Text style={styles.hdText}>{compressionMode === "original" ? "HD" : "FAST"}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleRotate} style={styles.glassCircle} activeOpacity={0.75}>
            <RotateCw size={18} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setTool((t) => (t === "crop" ? "none" : "crop"))}
            style={[styles.glassCircle, tool === "crop" && { backgroundColor: accentColor }]}
            activeOpacity={0.75}
          >
            <Crop size={18} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setTool((t) => (t === "draw" ? "none" : "draw"))}
            style={[styles.glassCircle, tool === "draw" && { backgroundColor: accentColor }]}
            activeOpacity={0.75}
          >
            <Pencil size={18} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setTool((t) => (t === "text" ? "none" : "text"))}
            style={[styles.glassCircle, tool === "text" && { backgroundColor: accentColor }]}
            activeOpacity={0.75}
          >
            <Type size={18} color="#fff" />
          </TouchableOpacity>

          {(strokes.length > 0 || texts.length > 0 || appliedCrop) && (
            <TouchableOpacity onPress={handleUndo} style={styles.glassCircle} activeOpacity={0.75}>
              <Undo2 size={18} color="#fff" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Sub-toolbar for active tool */}
      {(tool === "draw" || tool === "text") && (
        <View style={styles.subToolbar}>
          {BRUSH_COLORS.map((c) => (
            <TouchableOpacity
              key={c}
              onPress={() => setActiveColor(c)}
              style={[
                styles.colorDot,
                { backgroundColor: c },
                activeColor === c && styles.colorDotSelected,
              ]}
            />
          ))}
          {tool === "draw" && (
            <View style={{ flexDirection: "row", gap: 6, marginLeft: 8 }}>
              {BRUSH_SIZES.map((s) => (
                <TouchableOpacity
                  key={s}
                  onPress={() => setBrushSize(s)}
                  style={[styles.sizeBtn, brushSize === s && { backgroundColor: "rgba(255,255,255,0.28)" }]}
                >
                  <View style={{ width: s + 2, height: s + 2, borderRadius: 99, backgroundColor: activeColor }} />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      )}

      {tool === "crop" && (
        <View style={styles.subToolbar}>
          {[
            { label: "Free", r: null },
            { label: "1:1", r: 1 },
            { label: "4:5", r: 4 / 5 },
            { label: "16:9", r: 16 / 9 },
          ].map((p) => (
            <TouchableOpacity key={p.label} onPress={() => applyAspectPreset(p.r)} style={styles.presetChip}>
              <Text style={styles.presetChipText}>{p.label}</Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity onPress={handleApplyCrop} style={[styles.presetChip, { backgroundColor: accentColor }]}>
            <Check size={14} color="#fff" />
            <Text style={styles.presetChipText}>Apply</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Interactive Image + Canvas Stage */}
      <div ref={stageRef} style={{ position: "relative", flex: 1, width: "100%", overflow: "hidden" }}>
        <canvas
          ref={drawCanvasRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          style={{
            position: "absolute",
            left: imgRect.left,
            top: imgRect.top,
            width: imgRect.width,
            height: imgRect.height,
            borderRadius: 12,
            touchAction: "none",
            cursor: tool === "draw" ? "crosshair" : "default",
          }}
        />

        {/* Draggable text overlays */}
        {texts.map((t) => (
          <div
            key={t.id}
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
              draggingTextRef.current = { id: t.id, startX: e.clientX, startY: e.clientY, origX: t.x, origY: t.y };
            }}
            onPointerMove={(e) => {
              const d = draggingTextRef.current;
              if (!d || d.id !== t.id) return;
              const nx = Math.max(0.08, Math.min(0.92, d.origX + (e.clientX - d.startX) / Math.max(1, imgRect.width)));
              const ny = Math.max(0.08, Math.min(0.92, d.origY + (e.clientY - d.startY) / Math.max(1, imgRect.height)));
              setTexts((prev) => prev.map((it) => (it.id === t.id ? { ...it, x: nx, y: ny } : it)));
            }}
            onPointerUp={() => {
              draggingTextRef.current = null;
            }}
            style={{
              position: "absolute",
              left: imgRect.left + t.x * imgRect.width,
              top: imgRect.top + t.y * imgRect.height,
              transform: "translate(-50%, -50%)",
              color: t.color,
              fontFamily: '"Josefin Sans", system-ui, sans-serif',
              fontSize: 26,
              fontWeight: 700,
              textShadow: "0 2px 10px rgba(0,0,0,0.7)",
              cursor: "grab",
              userSelect: "none",
              touchAction: "none",
              whiteSpace: "nowrap",
              zIndex: 8,
            }}
          >
            {t.text}
          </div>
        ))}

        {/* Crop box overlay */}
        {tool === "crop" && (
          <div
            style={{
              position: "absolute",
              left: imgRect.left + cropRect.x * imgRect.width,
              top: imgRect.top + cropRect.y * imgRect.height,
              width: cropRect.w * imgRect.width,
              height: cropRect.h * imgRect.height,
              border: "2px solid #ffffff",
              boxShadow: "0 0 0 9999px rgba(0,0,0,0.56)",
              cursor: "move",
              touchAction: "none",
              zIndex: 12,
            }}
            onPointerDown={(e) => handleCropPointerDown("move", e)}
            onPointerMove={handleCropPointerMove}
            onPointerUp={handleCropPointerUp}
          >
            <div
              onPointerDown={(e) => handleCropPointerDown("tl", e)}
              onPointerMove={handleCropPointerMove}
              onPointerUp={handleCropPointerUp}
              style={{
                position: "absolute",
                top: -8,
                left: -8,
                width: 22,
                height: 22,
                borderTop: "4px solid #fff",
                borderLeft: "4px solid #fff",
                cursor: "nwse-resize",
                touchAction: "none",
              }}
            />
            <div
              onPointerDown={(e) => handleCropPointerDown("br", e)}
              onPointerMove={handleCropPointerMove}
              onPointerUp={handleCropPointerUp}
              style={{
                position: "absolute",
                bottom: -8,
                right: -8,
                width: 22,
                height: 22,
                borderBottom: "4px solid #fff",
                borderRight: "4px solid #fff",
                cursor: "nwse-resize",
                touchAction: "none",
              }}
            />
          </div>
        )}

        {/* Inline floating text input when adding text overlay */}
        {tool === "text" && (
          <View style={styles.textPromptOverlay}>
            <TextInput
              value={draftText}
              onChangeText={setDraftText}
              onSubmitEditing={handleAddText}
              autoFocus
              placeholder="Type text..."
              placeholderTextColor="rgba(255,255,255,0.5)"
              style={[styles.textPromptInput, { color: activeColor }]}
            />
            <TouchableOpacity onPress={handleAddText} style={[styles.presetChip, { backgroundColor: accentColor, marginTop: 10 }]}>
              <Text style={styles.presetChipText}>Done</Text>
            </TouchableOpacity>
          </View>
        )}
      </div>

      {/* Bottom Glass Caption & Send Bar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity onPress={onRetake} style={styles.glassCircle} activeOpacity={0.75} accessibilityLabel="Retake photo">
          <RotateCcw size={18} color="#fff" />
        </TouchableOpacity>

        <View style={styles.captionWrap}>
          <TextInput
            value={initialCaption}
            onChangeText={onCaptionChange}
            placeholder="Add a caption..."
            placeholderTextColor="rgba(255,255,255,0.5)"
            style={styles.captionInput}
          />
        </View>

        <TouchableOpacity
          onPress={handleConfirmSend}
          disabled={isExporting}
          style={[styles.sendCircle, { backgroundColor: accentColor }]}
          activeOpacity={0.82}
          accessibilityLabel="Send photo"
        >
          <Send size={19} color="#ffffff" />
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
    zIndex: 99992,
    flexDirection: "column",
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 10,
    zIndex: 20,
  },
  toolsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  glassCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(24, 26, 34, 0.62)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    backdropFilter: "blur(14px)",
    WebkitBackdropFilter: "blur(14px)",
    cursor: "pointer",
  } as any,
  hdPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: "rgba(24, 26, 34, 0.62)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    cursor: "pointer",
  } as any,
  hdPillActive: {
    borderColor: "#ffffff",
    backgroundColor: "rgba(255,255,255,0.24)",
  },
  hdText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "800",
    fontFamily: "Josefin Sans",
    letterSpacing: 0.6,
  },
  subToolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
    zIndex: 20,
  },
  colorDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.4)",
    cursor: "pointer",
  } as any,
  colorDotSelected: {
    transform: [{ scale: 1.22 }],
    borderColor: "#ffffff",
    borderWidth: 2.5,
  },
  sizeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  } as any,
  presetChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    cursor: "pointer",
  } as any,
  presetChipText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
    fontFamily: "Josefin Sans",
  },
  textPromptOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.52)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    zIndex: 30,
  },
  textPromptInput: {
    fontSize: 28,
    fontWeight: "700",
    fontFamily: "Josefin Sans",
    textAlign: "center",
    minWidth: 200,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.3)",
    outlineStyle: "none",
  } as any,
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    paddingBottom: 24,
    zIndex: 20,
  },
  captionWrap: {
    flex: 1,
    borderRadius: 999,
    backgroundColor: "rgba(24, 26, 34, 0.65)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 16,
    paddingVertical: 4,
    backdropFilter: "blur(14px)",
    WebkitBackdropFilter: "blur(14px)",
  } as any,
  captionInput: {
    color: "#ffffff",
    fontSize: 14.5,
    fontFamily: "Josefin Sans",
    paddingVertical: 7,
    outlineStyle: "none",
  } as any,
  sendCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  } as any,
});
