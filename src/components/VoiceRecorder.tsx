import React, { useState, useEffect, useRef } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform, ActivityIndicator } from "react-native";
import { Trash2, Send } from "lucide-react-native";
import { useTheme } from "../context/ThemeContext";

interface VoiceRecorderProps {
  onSendAudio: (blob: Blob, mimeType: string) => Promise<void>;
  onCancel: () => void;
}

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/ogg",
  "audio/mp4",
];

function pickSupportedMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  return MIME_CANDIDATES.find((candidate) => {
    try {
      return MediaRecorder.isTypeSupported(candidate);
    } catch {
      return false;
    }
  });
}

export default function VoiceRecorder({ onSendAudio, onCancel }: VoiceRecorderProps) {
  const { theme } = useTheme();
  const [seconds, setSeconds] = useState(0);
  const [sending, setSending] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);
  const mimeTypeRef = useRef<string>("audio/webm");

  useEffect(() => {
    startRecording();
    return () => {
      stopTimer();
      const rec = mediaRecorderRef.current;
      if (rec) {
        rec.onstop = null;
        rec.ondataavailable = null;
        try {
          if (rec.state !== "inactive") rec.stop();
        } catch {}
        try {
          rec.stream?.getTracks?.().forEach((track) => track.stop());
        } catch {}
      }
    };
  }, []);

  const startTimer = () => {
    stopTimer();
    timerRef.current = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startRecording = async () => {
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      if (typeof MediaRecorder === "undefined") {
        alert("Voice recording is not supported in this browser.");
        onCancel();
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const chosenMime = pickSupportedMimeType();
        const recorder = chosenMime
          ? new MediaRecorder(stream, { mimeType: chosenMime })
          : new MediaRecorder(stream);

        mimeTypeRef.current = recorder.mimeType || chosenMime || "audio/webm";
        mediaRecorderRef.current = recorder;
        audioChunksRef.current = [];

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.start(250);
        startTimer();
      } catch (err: any) {
        console.error("Microphone access denied or unsupported:", err);
        alert(
          err?.name === "NotAllowedError"
            ? "Microphone permission denied! Please allow microphone access in your browser to record voice notes."
            : `Could not start voice recording: ${err?.message || "unknown error"}`
        );
        onCancel();
      }
    } else {
      alert("Voice recording is supported on web browsers.");
      onCancel();
    }
  };

  const handleFinishAndSend = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || sending) return;
    setSending(true);
    stopTimer();

    const finalMime = recorder.mimeType || mimeTypeRef.current || "audio/webm";

    const finalize = async () => {
      const audioBlob = new Blob(audioChunksRef.current, { type: finalMime });
      try {
        recorder.stream?.getTracks?.().forEach((track) => track.stop());
      } catch {}
      if (audioBlob.size === 0) {
        console.error("Voice recording produced an empty audio blob.");
        setSending(false);
        alert("Voice message was empty. Please try recording again.");
        onCancel();
        return;
      }
      try {
        await onSendAudio(audioBlob, finalMime);
      } catch (e: any) {
        console.error("Failed sending voice message:", e);
      } finally {
        setSending(false);
      }
    };

    if (recorder.state === "inactive") {
      finalize();
      return;
    }

    recorder.onstop = finalize;
    try {
      // Do NOT call requestData() right before stop(); stop() flushes buffered data reliably
      // across Chrome Android & Safari before firing onstop.
      recorder.stop();
    } catch (e) {
      console.error("MediaRecorder.stop failed:", e);
      finalize();
    }
  };

  const handleDiscard = () => {
    stopTimer();
    const rec = mediaRecorderRef.current;
    if (rec) {
      rec.onstop = null;
      rec.ondataavailable = null;
      try {
        if (rec.state !== "inactive") rec.stop();
      } catch {}
      try {
        rec.stream?.getTracks?.().forEach((track) => track.stop());
      } catch {}
    }
    audioChunksRef.current = [];
    onCancel();
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.surface }]}>
      <TouchableOpacity style={styles.trashBtn} onPress={handleDiscard} disabled={sending}>
        <Trash2 size={20} color="#f43f5e" />
      </TouchableOpacity>

      <View style={styles.recIndicator}>
        <View style={styles.redDot} />
        <Text style={[styles.timerText, { color: theme.text }]}>{formatTimer(seconds)}</Text>
      </View>

      <TouchableOpacity
        style={[styles.sendBtn, { backgroundColor: theme.accent, opacity: sending || seconds < 1 ? 0.55 : 1 }]}
        onPress={handleFinishAndSend}
        disabled={sending || seconds < 1}
      >
        {sending ? (
          <ActivityIndicator size="small" color="#ffffff" />
        ) : (
          <Send size={18} color="#ffffff" style={{ marginLeft: 2 }} />
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flex: 1,
    height: 46,
    borderRadius: 9999,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  trashBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(244,63,94,0.15)",
  },
  recIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  redDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#f43f5e",
  },
  timerText: {
    fontSize: 15,
    fontWeight: "700",
  },
  sendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: "center",
    alignItems: "center",
  },
});
