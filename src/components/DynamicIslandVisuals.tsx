import React, { useEffect, useRef, useMemo, useState } from "react";
import { View, Text, StyleSheet, Animated, Easing, Platform, TouchableOpacity, Image, PanResponder, NativeModules } from "react-native";
import { User, Heart, ChevronLeft, MoreVertical, Volume2, Phone, Video, PhoneOff, Mic, MicOff, VideoOff, ChevronUp, Sparkles, Info, Compass, MapPin, RotateCcw, Navigation, Lock, ArrowUpRight, Battery, BatteryCharging, BatteryLow, BatteryWarning, Smile } from "lucide-react-native";
import { BlurView } from "expo-blur";
import { NotchConfig, DynamicIslandAudioEvent } from "../utils/notchConfig";
import { formatCoupleDistance, formatDataAge } from "../utils/coupleRadar";
import { CoupleMood, isMoodActive, formatMoodRemaining } from "../utils/coupleMood";
import { triggerHeartbeatHaptic } from "../utils/heartbeatHaptics";

// --- FORMAT DURATION HELPER ---
export function formatCallDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

// --- ANIMATED EQUALIZER BARS ---
export function DynamicEqualizerBars({
  color = "#10b981",
  active = true,
}: {
  color?: string;
  active?: boolean;
}) {
  const anim1 = useRef(new Animated.Value(4)).current;
  const anim2 = useRef(new Animated.Value(10)).current;
  const anim3 = useRef(new Animated.Value(6)).current;
  const anim4 = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    if (!active) {
      anim1.setValue(4);
      anim2.setValue(4);
      anim3.setValue(4);
      anim4.setValue(4);
      return;
    }

    const createLoop = (anim: Animated.Value, minVal: number, maxVal: number, duration: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: maxVal,
            duration: duration,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: minVal,
            duration: duration,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: false,
          }),
        ])
      );
    };

    const loop1 = createLoop(anim1, 3, 14, 320);
    const loop2 = createLoop(anim2, 4, 16, 440);
    const loop3 = createLoop(anim3, 3, 12, 360);
    const loop4 = createLoop(anim4, 4, 15, 480);

    loop1.start();
    loop2.start();
    loop3.start();
    loop4.start();

    return () => {
      loop1.stop();
      loop2.stop();
      loop3.stop();
      loop4.stop();
    };
  }, [active]);

  return (
    <View style={visualStyles.equalizerRow}>
      <Animated.View style={[visualStyles.eqBar, { backgroundColor: color, height: anim1 }]} />
      <Animated.View style={[visualStyles.eqBar, { backgroundColor: color, height: anim2 }]} />
      <Animated.View style={[visualStyles.eqBar, { backgroundColor: color, height: anim3 }]} />
      <Animated.View style={[visualStyles.eqBar, { backgroundColor: color, height: anim4 }]} />
    </View>
  );
}

// --- ANIMATED TYPING DOTS ---
export function DynamicTypingDots({
  color = "#5865F2",
  active = true,
}: {
  color?: string;
  active?: boolean;
}) {
  const dot1 = useRef(new Animated.Value(0.4)).current;
  const dot2 = useRef(new Animated.Value(0.4)).current;
  const dot3 = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    if (!active) {
      dot1.setValue(0.4);
      dot2.setValue(0.4);
      dot3.setValue(0.4);
      return;
    }

    const animateDot = (anim: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 320,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: 0.35,
            duration: 320,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: false,
          }),
          Animated.delay(Math.max(0, 400 - delay)),
        ])
      );
    };

    const l1 = animateDot(dot1, 0);
    const l2 = animateDot(dot2, 160);
    const l3 = animateDot(dot3, 320);

    l1.start();
    l2.start();
    l3.start();

    return () => {
      l1.stop();
      l2.stop();
      l3.stop();
    };
  }, [active]);

  return (
    <View style={visualStyles.typingRow}>
      <Animated.View
        style={[
          visualStyles.typingDot,
          {
            backgroundColor: color,
            opacity: dot1,
            transform: [
              {
                scale: dot1.interpolate({
                  inputRange: [0.35, 1],
                  outputRange: [0.75, 1.25],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          visualStyles.typingDot,
          {
            backgroundColor: color,
            opacity: dot2,
            transform: [
              {
                scale: dot2.interpolate({
                  inputRange: [0.35, 1],
                  outputRange: [0.75, 1.25],
                }),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          visualStyles.typingDot,
          {
            backgroundColor: color,
            opacity: dot3,
            transform: [
              {
                scale: dot3.interpolate({
                  inputRange: [0.35, 1],
                  outputRange: [0.75, 1.25],
                }),
              },
            ],
          },
        ]}
      />
    </View>
  );
}

// --- CAMERA TARGET CROSSHAIR GUIDE ---
export function DynamicCameraGuide({
  topOffset = 0,
  size = 20,
}: {
  topOffset?: number;
  size?: number;
}) {
  return (
    <View
      pointerEvents="none"
      style={[
        visualStyles.guideContainer,
        {
          top: Math.max(4, 14 + topOffset),
          width: size,
          height: size,
          transform: [{ translateX: -size / 2 }],
        },
      ]}
    >
      <View style={[visualStyles.guideRing, { width: size, height: size, borderRadius: size / 2 }]}>
        <View style={visualStyles.guideCenterDot} />
      </View>
      <View style={visualStyles.guideCrossH} />
      <View style={visualStyles.guideCrossV} />
    </View>
  );
}

// Helper to get cardinal direction abbreviation from degrees
function getCompassDirection(deg: number): string {
  const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const index = Math.round(((deg %= 360) < 0 ? deg + 360 : deg) / 45) % 8;
  return directions[index];
}

// Helper to get partner status text (Active now, timezone offset, or napping soon)
function getPartnerStatusText({
  isOnline,
  radarPartnerLoc,
  lastSeenText,
}: {
  isOnline?: boolean;
  radarPartnerLoc?: { lat: number; lng: number } | null;
  lastSeenText?: string;
}): string {
  if (isOnline) return "Active now";

  // Check solar time from GPS longitude if available
  if (radarPartnerLoc && typeof radarPartnerLoc.lng === "number") {
    const myTzOffsetHours = -new Date().getTimezoneOffset() / 60;
    const partnerTzOffsetHours = Math.round(radarPartnerLoc.lng / 15);
    const diffHours = Math.round(partnerTzOffsetHours - myTzOffsetHours);

    const nowUtc = new Date();
    const partnerHour = (nowUtc.getUTCHours() + partnerTzOffsetHours + 24) % 24;

    if (partnerHour >= 22 || partnerHour < 6) {
      return "napping soon";
    }

    if (diffHours === 0) {
      return "Same timezone";
    } else if (diffHours > 0) {
      return `+${diffHours}h ahead`;
    } else {
      return `${diffHours}h behind`;
    }
  }

  // Fallback to checking local time if late night
  const curHour = new Date().getHours();
  if (curHour >= 22 || curHour < 6) {
    return "napping soon";
  }

  if (lastSeenText && !lastSeenText.includes("Offline")) {
    return lastSeenText.replace(/^[○●]\s*/, "");
  }

  return "Offline";
}

export interface BatteryStatusInfo {
  level: number;
  charging?: boolean;
}

export interface BatteryIslandAlert {
  who: "self" | "partner";
  name: string;
  level: number;
  severity: "low" | "critical";
}

function getBatteryColor(level: number, charging?: boolean): string {
  if (charging) return "#34d399";
  if (level <= 10) return "#ef4444";
  if (level <= 20) return "#f59e0b";
  return "#34d399";
}

function BatteryGlyph({
  level,
  charging,
  size = 11,
  strokeWidth = 1.75,
}: {
  level: number;
  charging?: boolean;
  size?: number;
  strokeWidth?: number;
}) {
  const color = getBatteryColor(level, charging);
  if (charging) return <BatteryCharging size={size} strokeWidth={strokeWidth} color={color} />;
  if (level <= 10) return <BatteryWarning size={size} strokeWidth={strokeWidth} color={color} />;
  if (level <= 20) return <BatteryLow size={size} strokeWidth={strokeWidth} color={color} />;
  return <Battery size={size} strokeWidth={strokeWidth} color={color} />;
}

/**
 * iOS Dynamic Island Low / Critically Low Battery expansion card.
 */
export function DynamicIslandLowBatteryView({
  alert,
  onDismiss,
}: {
  alert: BatteryIslandAlert;
  onDismiss?: () => void;
}) {
  const isCritical = alert.severity === "critical" || alert.level <= 10;
  const accent = isCritical ? "#ef4444" : "#f59e0b";
  const badgeBg = isCritical ? "rgba(239, 68, 68, 0.18)" : "rgba(245, 158, 11, 0.18)";
  const badgeBorder = isCritical ? "rgba(239, 68, 68, 0.42)" : "rgba(245, 158, 11, 0.38)";
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!isCritical) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1, duration: 550, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 550, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isCritical, pulseAnim]);

  const titleText =
    alert.who === "partner"
      ? isCritical
        ? `${alert.name} · Critical Battery`
        : `${alert.name} · Low Battery`
      : isCritical
        ? "Critically Low Battery"
        : "Low Battery";

  const subtitleText =
    alert.who === "partner"
      ? alert.level <= 5
        ? `Phone may turn off soon (${alert.level}%)`
        : `${alert.level}% remaining on their device`
      : alert.level <= 5
        ? `Plug in charger now · ${alert.level}% left`
        : `${alert.level}% battery remaining`;

  const clampedPct = Math.max(4, Math.min(100, Math.round(alert.level)));
  const statusLabel = isCritical ? "CRITICAL" : "LOW POWER";

  return (
    <TouchableOpacity
      style={visualStyles.lowBatContainer}
      activeOpacity={0.85}
      onPress={onDismiss}
    >
      {/* Top Row: Left & Right Wings flanking the front camera punch-hole */}
      <View style={visualStyles.lowBatTopRow}>
        <View style={visualStyles.lowBatTopLeft}>
          <View style={[visualStyles.lowBatStatusDot, { backgroundColor: accent }]} />
          <Text style={[visualStyles.lowBatStatusLabel, { color: accent }]} numberOfLines={1}>
            {statusLabel}
          </Text>
        </View>

        {/* Center dead-zone spacer for front camera cutout */}
        <View style={{ width: 54 }} />

        <View style={visualStyles.lowBatTopRight}>
          <Text style={[visualStyles.lowBatPctText, { color: accent }]}>
            {alert.level}%
          </Text>
          <View style={visualStyles.lowBatShellRow}>
            <View style={[visualStyles.lowBatShell, { borderColor: badgeBorder }]}>
              <View
                style={[
                  visualStyles.lowBatFill,
                  { width: `${clampedPct}%`, backgroundColor: accent },
                ]}
              />
            </View>
            <View style={[visualStyles.lowBatNub, { backgroundColor: badgeBorder }]} />
          </View>
        </View>
      </View>

      {/* Bottom Row: Full-width Alert Details cleanly below the camera cutout */}
      <View style={visualStyles.lowBatBottomRow}>
        <Animated.View
          style={[
            visualStyles.lowBatBadge,
            { backgroundColor: badgeBg, borderColor: badgeBorder, transform: [{ scale: pulseAnim }] },
          ]}
        >
          <BatteryGlyph level={alert.level} size={18} strokeWidth={2.1} />
        </Animated.View>

        <View style={visualStyles.lowBatTextCol}>
          <Text style={visualStyles.lowBatTitle} numberOfLines={1}>
            {titleText}
          </Text>
          <Text style={[visualStyles.lowBatSubtitle, { color: isCritical ? "#fca5a5" : "#fcd34d" }]} numberOfLines={1}>
            {subtitleText}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// --- EXPANDED DYNAMIC ISLAND CARD VIEW (MINIMAL APPLE CAPSULE) ---
export function DynamicIslandExpandedView({
  targetUser,
  isTargetOnline = false,
  lastSeenText = "",
  radarPartnerLoc = null,
  partnerMood = null,
  myMood = null,
  onOpenMoodPicker,
  theme,
  audioState,
  isTyping,
  typingUsername,
  isCalling = false,
  callDuration = 0,
  callType = "audio",
  callStatus = "idle",
  callIsMuted = false,
  callIsVideoOff = false,
  localStream = null,
  remoteStream = null,
  audioVolume = 0,
  radarDistanceKm = null,
  radarBearing = null,
  radarLastUpdated = null,
  onRefreshRadar,
  onStartCall,
  onAcceptCall,
  onRejectCall,
  onEndCall,
  onToggleMute,
  onToggleVideo,
  onHeartPing,
  onOpenVault,
  onOpenChatInfo,
  onCollapse,
  blurTarget,
  selfBattery = null,
  partnerBattery = null,
}: {
  targetUser?: any;
  isTargetOnline?: boolean;
  lastSeenText?: string;
  radarPartnerLoc?: { lat: number; lng: number } | null;
  partnerMood?: CoupleMood | null;
  myMood?: CoupleMood | null;
  onOpenMoodPicker?: () => void;
  theme?: any;
  audioState?: DynamicIslandAudioEvent;
  isTyping?: boolean;
  typingUsername?: string | null;
  isCalling?: boolean;
  callDuration?: number;
  callType?: "audio" | "video";
  callStatus?: "idle" | "calling" | "ringing" | "connected" | "ended";
  callIsMuted?: boolean;
  callIsVideoOff?: boolean;
  localStream?: MediaStream | null;
  remoteStream?: MediaStream | null;
  audioVolume?: number;
  radarDistanceKm?: number | null;
  radarBearing?: number | null;
  radarLastUpdated?: number | null;
  onRefreshRadar?: () => void;
  onStartCall: (type: "audio" | "video") => void;
  onAcceptCall?: () => void;
  onRejectCall?: () => void;
  onEndCall: () => void;
  onToggleMute?: () => void;
  onToggleVideo?: () => void;
  onHeartPing: () => void;
  onOpenVault?: () => void;
  onOpenChatInfo: () => void;
  onCollapse: () => void;
  blurTarget?: any;
  selfBattery?: BatteryStatusInfo | null;
  partnerBattery?: BatteryStatusInfo | null;
}) {
  const contactName =
    targetUser?.nickname || targetUser?.display_name || targetUser?.username || "Partner";

  const statusText = useMemo(() => {
    return getPartnerStatusText({
      isOnline: isTargetOnline,
      radarPartnerLoc,
      lastSeenText,
    });
  }, [isTargetOnline, radarPartnerLoc, lastSeenText]);

  const [deviceTime, setDeviceTime] = useState(() => {
    const d = new Date();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  });
  const [localBattery, setLocalBattery] = useState<BatteryStatusInfo | null>(null);

  useEffect(() => {
    const updateTime = () => {
      const d = new Date();
      setDeviceTime(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };
    const interval = setInterval(updateTime, 10000);

    // Only poll locally as a fallback when parent does not supply battery props
    const shouldPollLocal = selfBattery === null && partnerBattery === null;
    const fetchBattery = async () => {
      if (!shouldPollLocal) return;
      try {
        if (NativeModules.AlaBattery?.getBatteryLevel) {
          const level = await NativeModules.AlaBattery.getBatteryLevel();
          if (typeof level === 'number' && level >= 0) {
            setLocalBattery({ level });
            return;
          }
        }
        if (typeof navigator !== 'undefined' && 'getBattery' in navigator) {
          const b = await (navigator as any).getBattery();
          setLocalBattery({ level: Math.round(b.level * 100), charging: Boolean(b.charging) });
        }
      } catch {}
    };
    if (shouldPollLocal) fetchBattery();
    const batteryInterval = shouldPollLocal ? setInterval(fetchBattery, 30000) : null;

    return () => {
      clearInterval(interval);
      if (batteryInterval) clearInterval(batteryInterval);
    };
  }, [selfBattery === null && partnerBattery === null]);

  const effectiveBattery = partnerBattery ?? selfBattery ?? localBattery;
  const isShowingPartnerBattery = partnerBattery !== null;
  const partnerFirstLabel = useMemo(() => {
    const trimmed = String(contactName || "").trim();
    return trimmed ? trimmed.split(/\s+/)[0] : "Partner";
  }, [contactName]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return gestureState.dy > 12 && Math.abs(gestureState.dy) > Math.abs(gestureState.dx) * 1.5;
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > 20) {
          onOpenVault?.();
        }
      },
    })
  ).current;

  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  const needleAnim = useRef(new Animated.Value(radarBearing ?? 0)).current;

  useEffect(() => {
    if (radarBearing !== null && radarBearing !== undefined) {
      Animated.spring(needleAnim, {
        toValue: radarBearing,
        friction: 7,
        tension: 40,
        useNativeDriver: false,
      }).start();
    }
  }, [radarBearing]);

  const spinInterpolation = needleAnim.interpolate({
    inputRange: [-360, 360],
    outputRange: ["-360deg", "360deg"],
  });

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
      remoteVideoRef.current.play().catch(() => {});
    }
  }, [remoteStream]);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
      localVideoRef.current.play().catch(() => {});
    }
  }, [localStream]);

  const isCallActive = isCalling || callStatus !== "idle";

  return (
    <View {...panResponder.panHandlers} style={[visualStyles.expandedContainer, { overflow: "hidden" }]}>
      {/* Top Header Row */}
      <View style={visualStyles.expandedTopRow}>
        <View
          style={[
            visualStyles.expandedAvatar,
            {
              backgroundColor:
                callStatus === "ringing"
                  ? "#10b981"
                  : isCallActive
                  ? (callType === "video" ? "#a855f7" : "#10b981")
                  : theme?.accent || "#5865F2",
            },
          ]}
        >
          {isCallActive ? (
            callType === "video" ? (
              <Video size={16} color="#ffffff" />
            ) : (
              <Phone size={16} color="#ffffff" />
            )
          ) : targetUser?.avatar_url ? (
            <Image source={{ uri: targetUser.avatar_url }} style={visualStyles.avatarImg} />
          ) : (
            <User size={16} color="#ffffff" />
          )}
        </View>

        <View style={{ flex: 1, marginLeft: 10, justifyContent: "center" }}>
          <Text style={visualStyles.expandedTitle} numberOfLines={1}>
            {contactName}
          </Text>

          {callStatus === "calling" ? (
            <Text style={[visualStyles.expandedSubtitle, { color: "#38bdf8", fontWeight: "600" }]}>
              Calling {callType === "video" ? "HD Video..." : "HD Audio..."}
            </Text>
          ) : callStatus === "ringing" ? (
            <Text style={[visualStyles.expandedSubtitle, { color: "#10b981", fontWeight: "bold" }]}>
              Incoming {callType === "video" ? "Video Call..." : "Audio Call..."}
            </Text>
          ) : callStatus === "connected" || isCalling ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={[visualStyles.expandedSubtitle, { color: "#10b981", fontWeight: "bold" }]}>
                {formatCallDuration(callDuration)}
              </Text>
              <Text style={visualStyles.expandedSubtitle}>
                • {callType === "video" ? "HD Video Active" : "HD Audio Connected"}
              </Text>
            </View>
          ) : audioState?.isPlaying ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text
                style={[visualStyles.expandedSubtitle, { color: "#10b981", fontWeight: "bold" }]}
                numberOfLines={1}
              >
                {audioState.title ? `Playing ${audioState.title}` : "Voice Note Playing"}
              </Text>
              <DynamicEqualizerBars color="#10b981" active={true} />
            </View>
          ) : isTyping ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Text
                style={[visualStyles.expandedSubtitle, { color: theme?.accent || "#5865F2", fontWeight: "bold" }]}
              >
                {typingUsername ? `${typingUsername} is typing` : "typing message..."}
              </Text>
              <DynamicTypingDots color={theme?.accent || "#5865F2"} active={true} />
            </View>
          ) : statusText ? (
            <Text style={[visualStyles.expandedSubtitle, { color: "rgba(255,255,255,0.6)", marginTop: 1 }]} numberOfLines={1}>
              {statusText}
            </Text>
          ) : null}
        </View>

        {/* Top-Right Cluster: Clean Device Time & Partner (or Self fallback) Battery % */}
        <View style={visualStyles.headerStatusCluster}>
          <View style={visualStyles.statusMetaPill}>
            <Text style={visualStyles.statusTimeText}>{deviceTime}</Text>
            {effectiveBattery !== null && (
              <>
                <View style={visualStyles.statusDotSep} />
                {isShowingPartnerBattery && (
                  <Text style={visualStyles.statusPartnerTag} numberOfLines={1}>
                    {partnerFirstLabel}
                  </Text>
                )}
                <BatteryGlyph
                  level={effectiveBattery.level}
                  charging={effectiveBattery.charging}
                  size={11}
                  strokeWidth={1.75}
                />
                <Text
                  style={[
                    visualStyles.statusBatteryText,
                    { color: getBatteryColor(effectiveBattery.level, effectiveBattery.charging) },
                  ]}
                >
                  {effectiveBattery.level}%
                </Text>
              </>
            )}
          </View>
          <TouchableOpacity
            style={visualStyles.expandedCollapseBtn}
            onPress={onCollapse}
            activeOpacity={0.7}
            accessibilityLabel="Collapse Island"
          >
            <ChevronUp size={15} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Video Stream Stage (When in active Video call) */}
      {callStatus === "connected" && callType === "video" && (
        <View style={visualStyles.videoStage}>
          {Platform.OS === "web" ? (
            <video
              ref={remoteVideoRef as any}
              autoPlay
              playsInline
              style={{
                width: "100%",
                height: 120,
                borderRadius: 18,
                backgroundColor: "#000",
                objectFit: "cover",
              } as any}
            />
          ) : (
            <View style={[visualStyles.videoPlaceholder, { height: 120 }]}>
              <Video size={28} color="#a855f7" />
              <Text style={{ color: "#fff", fontSize: 12, marginTop: 4 }}>HD Video Active</Text>
            </View>
          )}

          {/* Picture in picture local preview */}
          {Platform.OS === "web" && localStream && !callIsVideoOff && (
            <video
              ref={localVideoRef as any}
              autoPlay
              playsInline
              muted
              style={{
                position: "absolute",
                top: 8,
                right: 8,
                width: 64,
                height: 48,
                borderRadius: 10,
                borderWidth: 1.5,
                borderColor: "#fff",
                backgroundColor: "#222",
                objectFit: "cover",
                transform: "scaleX(-1)",
              } as any}
            />
          )}
        </View>
      )}

      {/* Calling Row or Minimal Couple Deck */}
      {callStatus === "ringing" ? (
        <View style={[visualStyles.callingRow, { justifyContent: "space-around" }]}>
          <TouchableOpacity
            style={[visualStyles.callHangupBtn, { backgroundColor: "#ef4444", paddingHorizontal: 20 }]}
            onPress={onRejectCall}
            activeOpacity={0.8}
          >
            <PhoneOff size={16} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={visualStyles.callHangupText}>Decline</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[visualStyles.callHangupBtn, { backgroundColor: "#10b981", paddingHorizontal: 22 }]}
            onPress={onAcceptCall}
            activeOpacity={0.8}
          >
            <Phone size={16} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={visualStyles.callHangupText}>Accept</Text>
          </TouchableOpacity>
        </View>
      ) : callStatus === "calling" ? (
        <View style={visualStyles.callingRow}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={[visualStyles.callingPulseRing, { backgroundColor: "rgba(56, 189, 248, 0.2)" }]}>
              <DynamicEqualizerBars color="#38bdf8" active={true} />
            </View>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 12, fontFamily: "Josefin Sans" }}>
              Ringing...
            </Text>
          </View>

          <TouchableOpacity
            style={visualStyles.callHangupBtn}
            onPress={onEndCall}
            activeOpacity={0.8}
          >
            <PhoneOff size={16} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={visualStyles.callHangupText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      ) : callStatus === "connected" || isCalling ? (
        <View style={visualStyles.callingRow}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={visualStyles.callingPulseRing}>
              <DynamicEqualizerBars color="#10b981" active={true} />
            </View>

            {onToggleMute && (
              <TouchableOpacity
                onPress={onToggleMute}
                style={[
                  visualStyles.callIconControlBtn,
                  callIsMuted && { backgroundColor: "rgba(239, 68, 68, 0.3)", borderColor: "#ef4444" },
                ]}
                activeOpacity={0.7}
              >
                {callIsMuted ? <MicOff size={15} color="#ef4444" /> : <Mic size={15} color="#ffffff" />}
              </TouchableOpacity>
            )}

            {callType === "video" && onToggleVideo && (
              <TouchableOpacity
                onPress={onToggleVideo}
                style={[
                  visualStyles.callIconControlBtn,
                  callIsVideoOff && { backgroundColor: "rgba(239, 68, 68, 0.3)", borderColor: "#ef4444" },
                ]}
                activeOpacity={0.7}
              >
                {callIsVideoOff ? <VideoOff size={15} color="#ef4444" /> : <Video size={15} color="#ffffff" />}
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={visualStyles.callHangupBtn}
            onPress={onEndCall}
            activeOpacity={0.8}
          >
            <PhoneOff size={16} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={visualStyles.callHangupText}>End Call</Text>
          </TouchableOpacity>
        </View>
      ) : (
        /* Minimal Apple Capsule Deck */
        <>
          {/* Middle Row: Balanced 2-column Mood (left) + Distance (right) */}
          <View style={visualStyles.middleInfoRow}>
            <View style={visualStyles.middleMoodCol}>
              {partnerMood && isMoodActive(partnerMood) ? (
                <View style={visualStyles.partnerMoodBadge}>
                  <Text style={visualStyles.partnerMoodEmoji}>{partnerMood.emoji}</Text>
                  <Text style={visualStyles.partnerMoodText} numberOfLines={1}>
                    {partnerMood.text} · {formatMoodRemaining(partnerMood.timestamp)}
                  </Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={visualStyles.myMoodSmallBtn}
                  onPress={onOpenMoodPicker}
                  activeOpacity={0.75}
                >
                  <Smile size={12} strokeWidth={1.6} color="rgba(255,255,255,0.7)" />
                  <Text style={visualStyles.myMoodSmallBtnText} numberOfLines={1}>
                    {myMood && isMoodActive(myMood)
                      ? `${myMood.emoji} ${myMood.text}`
                      : "Set 6h mood"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              style={visualStyles.middleDistanceCol}
              onPress={onRefreshRadar}
              activeOpacity={0.75}
            >
              <Animated.View style={{ transform: [{ rotate: spinInterpolation }] }}>
                <ArrowUpRight size={12} strokeWidth={1.75} color="#f43f5e" />
              </Animated.View>
              <Text style={visualStyles.middleDistanceText} numberOfLines={1}>
                {formatCoupleDistance(radarDistanceKm)}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Bottom Actions: Balanced widths + nested capsule radii */}
          <View style={visualStyles.coupleActionsRow}>
            <TouchableOpacity
              style={[visualStyles.actionTrioBtn, { flex: 1.45 }]}
              onPress={onHeartPing}
              activeOpacity={0.8}
            >
              <Heart size={12} color="#f43f5e" fill="#f43f5e" />
              <Text style={visualStyles.actionTrioBtnText} numberOfLines={1}>
                Thinking of You
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={visualStyles.actionTrioBtn}
              onPress={onOpenVault}
              activeOpacity={0.8}
            >
              <Lock size={12} strokeWidth={1.6} color="#a855f7" />
              <Text style={visualStyles.actionTrioBtnText} numberOfLines={1}>
                Vault
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={visualStyles.actionTrioBtn}
              onPress={onOpenChatInfo}
              activeOpacity={0.8}
            >
              <User size={12} strokeWidth={1.6} color="#ffffff" />
              <Text style={visualStyles.actionTrioBtnText} numberOfLines={1}>
                Profile
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
}

// --- INTERACTIVE CALIBRATION PREVIEW FOR SETTINGS ---
export function DynamicIslandPreviewMockup({
  notchConfig,
  theme,
  testTyping = false,
  testAudio = false,
  testHeart = false,
  testExpanded = false,
  testCalling = false,
}: {
  notchConfig: NotchConfig;
  theme: any;
  testTyping?: boolean;
  testAudio?: boolean;
  testHeart?: boolean;
  testExpanded?: boolean;
  testCalling?: boolean;
}) {
  const isAmoled = theme?.id === "black";
  const { mode, topOffset, islandHeight, dynamicAnimationsEnabled, cameraTargetGuide } = notchConfig;

  let mockPaddingTop = 24;
  if (mode === "dynamic_island") {
    mockPaddingTop = Math.max(6, 12 + topOffset);
  } else if (mode === "floating_breathe") {
    mockPaddingTop = 38 + topOffset;
  } else if (mode === "edge_dot") {
    mockPaddingTop = 26 + topOffset;
  } else {
    mockPaddingTop = 24 + topOffset;
  }

  const isWideActive = testTyping || testAudio || testHeart;
  const isBigCard = (testExpanded || testCalling) && mode === "dynamic_island";
  const effectiveHeight = isBigCard ? 130 : mode === "dynamic_island" ? (islandHeight || 46) : 46;

  // Spring push away simulation for side pills
  const sidePillShift = isBigCard ? 50 : isWideActive ? 12 : 0;
  const sidePillOpacity = isBigCard ? 0 : 1;

  return (
    <View style={[visualStyles.mockupFrame, isBigCard && { height: 230 }]}>
      {/* Phone chassis top bezel */}
      <View style={visualStyles.mockupChassisBezel}>
        <View style={visualStyles.mockupSpeakerEarpiece} />
      </View>

      {/* Camera punch-hole simulation */}
      <View
        style={[
          visualStyles.mockupCameraPunchHole,
          mode === "edge_dot" && { left: 24, transform: [] },
        ]}
      >
        <View style={visualStyles.mockupCameraLens} />
      </View>

      {/* Target Reticle if enabled */}
      {cameraTargetGuide && (
        <View
          style={[
            visualStyles.mockupTargetReticle,
            mode === "edge_dot" ? { left: 24, transform: [] } : { left: "50%", transform: [{ translateX: -12 }] },
          ]}
        >
          <View style={visualStyles.mockupTargetInner} />
        </View>
      )}

      {/* Header Container inside Mockup */}
      <View style={[visualStyles.mockupHeaderRow, { paddingTop: mockPaddingTop }]}>
        {/* Back Button Pill (Pushed away to the left) */}
        <View
          style={[
            visualStyles.mockupBackPill,
            {
              height: 46,
              borderRadius: 23,
              transform: [{ translateX: -sidePillShift }],
              opacity: sidePillOpacity,
            },
          ]}
        >
          <ChevronLeft size={18} color="#ffffff" />
        </View>

        {/* Center Dynamic Island Pill (Expands larger) */}
        <View
          style={[
            visualStyles.mockupCenterPill,
            {
              height: effectiveHeight,
              borderRadius: isBigCard ? 24 : effectiveHeight / 2,
              backgroundColor: mode === "dynamic_island"
                ? (isAmoled ? "#000000" : "rgba(10, 12, 18, 0.96)")
                : "rgba(255, 255, 255, 0.08)",
              borderColor: testHeart
                ? "#f43f5e"
                : mode === "dynamic_island"
                ? "rgba(255, 255, 255, 0.18)"
                : "rgba(255, 255, 255, 0.12)",
              marginHorizontal: isBigCard ? -40 : isWideActive ? -8 : 0,
            },
            testHeart && {
              shadowColor: "#f43f5e",
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.8,
              shadowRadius: 14,
              elevation: 8,
              ...(Platform.OS === "web" ? { boxShadow: "0 0 16px rgba(244, 63, 94, 0.6)" } : {}),
            },
          ]}
        >
          {isBigCard ? (
            <View style={{ flex: 1, padding: 10, justifyContent: "space-between" }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View
                  style={[
                    visualStyles.expandedAvatar,
                    { backgroundColor: testCalling ? "#10b981" : theme?.accent || "#5865F2" },
                  ]}
                >
                  {testCalling ? <Phone size={14} color="#fff" /> : <User size={14} color="#fff" />}
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={visualStyles.mockupTitle} numberOfLines={1}>
                    Partner
                  </Text>
                  <Text style={[visualStyles.mockupSubtext, testCalling && { color: "#10b981", fontWeight: "bold" }]}>
                    {testCalling ? "00:18 • Calling HD..." : "● Online"}
                  </Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  {!testCalling && <Text style={visualStyles.headerStatusText}>Active now</Text>}
                  <View style={visualStyles.expandedCollapseBtn}>
                    <ChevronUp size={14} color="#fff" />
                  </View>
                </View>
              </View>

              {testCalling ? (
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 8 }}>
                  <DynamicEqualizerBars color="#10b981" active={true} />
                  <View style={visualStyles.callHangupBtn}>
                    <PhoneOff size={13} color="#fff" style={{ marginRight: 4 }} />
                    <Text style={{ color: "#fff", fontSize: 11, fontWeight: "bold" }}>End</Text>
                  </View>
                </View>
              ) : (
                <>
                  <View style={visualStyles.middleInfoRow}>
                    <View style={visualStyles.partnerMoodBadge}>
                      <Text style={{ fontSize: 11 }}>😴</Text>
                      <Text style={visualStyles.partnerMoodText}>Sleepy · 2h left</Text>
                    </View>
                    <View style={visualStyles.middleDistanceCol}>
                      <ArrowUpRight size={11} color="#f43f5e" />
                      <Text style={visualStyles.middleDistanceText}>14 km away</Text>
                    </View>
                  </View>

                  <View style={visualStyles.coupleActionsRow}>
                    <View style={visualStyles.actionTrioBtn}>
                      <Heart size={12} color="#f43f5e" fill="#f43f5e" />
                      <Text style={visualStyles.actionTrioBtnText}>Thinking of You</Text>
                    </View>
                    <View style={visualStyles.actionTrioBtn}>
                      <Lock size={12} color="#a855f7" />
                      <Text style={visualStyles.actionTrioBtnText}>Vault</Text>
                    </View>
                    <View style={visualStyles.actionTrioBtn}>
                      <User size={12} color="#ffffff" />
                      <Text style={visualStyles.actionTrioBtnText}>Profile</Text>
                    </View>
                  </View>
                </>
              )}
            </View>
          ) : (
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", paddingHorizontal: 6 }}>
              {/* Avatar */}
              <View
                style={[
                  visualStyles.mockupAvatar,
                  {
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: theme?.accent || "#5865F2",
                  },
                ]}
              >
                <User size={14} color="#ffffff" />
              </View>

              {/* Titles & Indicators */}
              <View style={{ flex: 1, marginLeft: 8, justifyContent: "center" }}>
                <Text style={visualStyles.mockupTitle} numberOfLines={1}>
                  {testAudio && dynamicAnimationsEnabled
                    ? "Voice Note (0:42)"
                    : testTyping && dynamicAnimationsEnabled
                    ? "Partner"
                    : "Partner"}
                </Text>

                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  {testAudio && dynamicAnimationsEnabled ? (
                    <Text style={[visualStyles.mockupSubtext, { color: "#10b981" }]}>
                      Playing audio letter...
                    </Text>
                  ) : testTyping && dynamicAnimationsEnabled ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <Text style={[visualStyles.mockupSubtext, { color: theme?.accent || "#5865F2" }]}>
                        typing
                      </Text>
                      <DynamicTypingDots color={theme?.accent || "#5865F2"} active={true} />
                    </View>
                  ) : (
                    <Text style={visualStyles.mockupSubtext}>
                      ● Online
                    </Text>
                  )}
                </View>
              </View>

              {/* Right Action within Island */}
              {dynamicAnimationsEnabled && testAudio ? (
                <View style={{ marginRight: 8 }}>
                  <DynamicEqualizerBars color="#10b981" active={true} />
                </View>
              ) : dynamicAnimationsEnabled && testTyping ? (
                <View style={{ marginRight: 8 }}>
                  <DynamicTypingDots color={theme?.accent || "#5865F2"} active={true} />
                </View>
              ) : null}
            </View>
          )}
        </View>

        {/* Right Action Pill (Pushed away to the right) */}
        <View
          style={[
            visualStyles.mockupRightPill,
            {
              height: 46,
              borderRadius: 23,
              transform: [{ translateX: sidePillShift }],
              opacity: sidePillOpacity,
            },
          ]}
        >
          <Heart
            size={16}
            color={testHeart ? "#f43f5e" : "rgba(255, 255, 255, 0.4)"}
            fill={testHeart ? "#f43f5e" : "transparent"}
          />
          <MoreVertical size={16} color="rgba(255, 255, 255, 0.7)" />
        </View>
      </View>

      {/* Screen mock chat space */}
      {!isBigCard && (
        <View style={visualStyles.mockupChatContent}>
          <View style={visualStyles.mockupChatBubbleLeft}>
            <Text style={visualStyles.mockupBubbleText}>Notice the spring physics pushing pills away!</Text>
          </View>
          <View style={visualStyles.mockupChatBubbleRight}>
            <Text style={visualStyles.mockupBubbleTextRight}>Center capsule expands smoothly.</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const visualStyles = StyleSheet.create({
  equalizerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 2,
    height: 16,
  },
  eqBar: {
    width: 3,
    borderRadius: 1.5,
  },
  typingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  typingDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  guideContainer: {
    position: "absolute",
    left: "50%",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 999,
  },
  guideRing: {
    borderWidth: 1.5,
    borderColor: "#06b6d4",
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(6, 182, 212, 0.15)",
  },
  guideCenterDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#06b6d4",
  },
  guideCrossH: {
    position: "absolute",
    width: 14,
    height: 1,
    backgroundColor: "rgba(6, 182, 212, 0.6)",
  },
  guideCrossV: {
    position: "absolute",
    height: 14,
    width: 1,
    backgroundColor: "rgba(6, 182, 212, 0.6)",
  },
  expandedContainer: {
    flex: 1,
    width: "100%",
    height: "100%",
    backgroundColor: "#000000",
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    justifyContent: "space-between",
  },
  expandedTopRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  expandedAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  expandedTitle: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "bold",
    fontFamily: "Josefin Sans",
  },
  expandedSubtitle: {
    color: "rgba(255, 255, 255, 0.6)",
    fontSize: 11,
    fontFamily: "Josefin Sans",
    marginTop: 1,
  },
  expandedCollapseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    justifyContent: "center",
    alignItems: "center",
  },
  quickActionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.08)",
  },
  quickActionBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  quickActionIconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: "center",
    alignItems: "center",
  },
  quickActionText: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 10,
    fontWeight: "600",
    fontFamily: "Josefin Sans",
  },
  headerStatusCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusMetaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  statusTimeText: {
    fontSize: 11,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.85)",
    fontFamily: "Josefin Sans",
    fontVariant: ["tabular-nums"],
  },
  statusDotSep: {
    width: 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
  statusBatteryText: {
    fontSize: 11,
    fontWeight: "600",
    fontFamily: "Josefin Sans",
    fontVariant: ["tabular-nums"],
  },
  headerStatusText: {
    color: "rgba(255, 255, 255, 0.55)",
    fontSize: 10,
    fontFamily: "Josefin Sans",
    fontWeight: "500",
    textAlign: "right",
  },
  middleInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  middleMoodCol: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  partnerMoodBadge: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "rgba(244, 63, 94, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.22)",
  },
  partnerMoodEmoji: {
    fontSize: 11,
  },
  partnerMoodText: {
    color: "#ffffff",
    fontSize: 10.5,
    fontWeight: "600",
    fontFamily: "Josefin Sans",
    flexShrink: 1,
  },
  myMoodSmallBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  myMoodSmallBtnText: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 10.5,
    fontWeight: "500",
    fontFamily: "Josefin Sans",
  },
  middleDistanceCol: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  middleDistanceText: {
    color: "rgba(255, 255, 255, 0.85)",
    fontSize: 10.5,
    fontWeight: "500",
    fontFamily: "Josefin Sans",
    fontVariant: ["tabular-nums"],
  },
  avatarImg: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  coupleActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  actionTrioBtn: {
    flex: 1,
    height: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 8,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  actionTrioBtnText: {
    color: "rgba(255, 255, 255, 0.92)",
    fontSize: 11,
    fontWeight: "600",
    fontFamily: "Josefin Sans",
  },
  callingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.08)",
  },
  callingPulseRing: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(16, 185, 129, 0.16)",
    justifyContent: "center",
    alignItems: "center",
  },
  callHangupBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ef4444",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 9999,
  },
  callHangupText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "bold",
    fontFamily: "Josefin Sans",
  },
  callIconControlBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  videoStage: {
    width: "100%",
    height: 120,
    borderRadius: 18,
    overflow: "hidden",
    position: "relative",
    marginVertical: 6,
    backgroundColor: "#000000",
  },
  videoPlaceholder: {
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(168, 85, 247, 0.12)",
    borderRadius: 18,
  },
  mockupFrame: {
    width: "100%",
    height: 190,
    backgroundColor: "#0d0f14",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.14)",
    overflow: "hidden",
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 6,
  },
  mockupChassisBezel: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 6,
    backgroundColor: "#050608",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 30,
  },
  mockupSpeakerEarpiece: {
    width: 38,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: "#22252e",
  },
  mockupCameraPunchHole: {
    position: "absolute",
    top: 9,
    left: "50%",
    transform: [{ translateX: -6 }],
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#000000",
    borderWidth: 1,
    borderColor: "#1e222d",
    zIndex: 25,
    justifyContent: "center",
    alignItems: "center",
  },
  mockupCameraLens: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#0b1526",
  },
  mockupTargetReticle: {
    position: "absolute",
    top: 3,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#06b6d4",
    borderStyle: "dashed",
    backgroundColor: "rgba(6, 182, 212, 0.2)",
    zIndex: 26,
    justifyContent: "center",
    alignItems: "center",
  },
  mockupTargetInner: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#06b6d4",
  },
  mockupHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 12,
    gap: 6,
    zIndex: 20,
  },
  mockupBackPill: {
    width: 36,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    justifyContent: "center",
    alignItems: "center",
  },
  mockupCenterPill: {
    flex: 1,
    borderWidth: 1,
    overflow: "hidden",
  },
  mockupAvatar: {
    justifyContent: "center",
    alignItems: "center",
  },
  mockupTitle: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "bold",
    fontFamily: "Josefin Sans",
  },
  mockupSubtext: {
    color: "rgba(255, 255, 255, 0.5)",
    fontSize: 10,
    fontFamily: "Josefin Sans",
  },
  mockupRightPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
  },
  mockActionChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  mockupChatContent: {
    flex: 1,
    padding: 12,
    justifyContent: "flex-end",
    gap: 6,
  },
  mockupChatBubbleLeft: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 12,
    maxWidth: "80%",
  },
  mockupChatBubbleRight: {
    alignSelf: "flex-end",
    backgroundColor: "#5865F2",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 12,
    maxWidth: "80%",
  },
  mockupBubbleText: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 11,
    fontFamily: "Josefin Sans",
  },
  mockupBubbleTextRight: {
    color: "#ffffff",
    fontSize: 11,
    fontFamily: "Josefin Sans",
  },
  statusPartnerTag: {
    color: "rgba(255, 255, 255, 0.56)",
    fontSize: 9.5,
    fontWeight: "600",
    maxWidth: 44,
    letterSpacing: -0.1,
  },
  lowBatContainer: {
    flex: 1,
    width: "100%",
    height: "100%",
    flexDirection: "column",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 6,
  },
  lowBatTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 24,
  },
  lowBatTopLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    overflow: "hidden",
  },
  lowBatStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  lowBatStatusLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  lowBatTopRight: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  lowBatBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  lowBatBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  lowBatTextCol: {
    flex: 1,
    justifyContent: "center",
    gap: 2,
  },
  lowBatTitle: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  lowBatSubtitle: {
    fontSize: 11.5,
    fontWeight: "600",
    letterSpacing: -0.1,
  },
  lowBatPctText: {
    fontSize: 13.5,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.3,
  },
  lowBatShellRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 1.5,
  },
  lowBatShell: {
    width: 28,
    height: 11,
    borderRadius: 3.5,
    borderWidth: 1.2,
    padding: 1.5,
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
    overflow: "hidden",
  },
  lowBatFill: {
    height: "100%",
    borderRadius: 1.5,
  },
  lowBatNub: {
    width: 2,
    height: 4.5,
    borderTopRightRadius: 1.5,
    borderBottomRightRadius: 1.5,
  },
});
