import React, { useEffect, useState, useRef, useCallback, useMemo } from "react";
import {
  StyleSheet, Text, View, FlatList, TextInput, TouchableOpacity, ScrollView,
  Image, SafeAreaView, KeyboardAvoidingView, Platform, Pressable,
  LayoutAnimation, UIManager, Modal, ActivityIndicator, PanResponder, Vibration,
  Animated as RNAnimated, Easing, Dimensions, useWindowDimensions, Keyboard, AppState,
} from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, useAnimatedProps, withSpring, withDelay, withTiming, withSequence, LinearTransition, interpolate, Extrapolation, Easing as ReanimatedEasing } from "react-native-reanimated";
import Svg, { Circle, Path, Defs, ClipPath, Image as SvgImage } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, Phone, Video, Hash, Plus, Send, User, MoreVertical, Trash2, Edit2, X, Check, CheckCheck, Reply, Heart, Smile, Type, Sticker, Users, Mic, Pin, Search, Settings, Info, ChevronUp, ChevronDown, PanelLeftClose, PanelLeftOpen, Download, Copy, ExternalLink, Sparkles, Bold, Italic, Strikethrough, Code, Keyboard as KeyboardIcon, Ghost, FileText, Lock, Navigation, Camera, RotateCcw } from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import CustomEmojiPicker from '../components/CustomEmojiPicker';
import { AlaGlassKeyboard } from "../components/AlaGlassKeyboard";
import {
  AlaGlassLayer,
  alaGlassHostProps,
  alaGlassHostStyle,
  getChatChromeGlass,
} from "../components/AlaLiquidGlass";
import { normalizeLiquidGlass } from "../lib/liquidGlassSettings";
import AlaGlassMorphMenu, { type AlaGlassMenuItem } from "../components/AlaGlassMorphMenu";
import AsyncStorage from "@react-native-async-storage/async-storage";
import ChatSettingsModal, { FONT_OPTIONS } from '../components/ChatSettingsModal';
import StickerPicker from '../components/StickerPicker';
import { HeartPing } from "../components/HeartPing";
import ShinyText from "../components/ShinyText";
import { DoodleOverlay } from "../components/DoodleOverlay";
import ChatInfoModal from "../components/ChatInfoModal";
import ZoomableImageViewer from "../components/ZoomableImageViewer";
import LinkPreviewCard from "../components/LinkPreviewCard";
import {
  isFullscreenActive,
  isStrictMobileDevice,
  canRequestFullscreen,
  tryRestoreFullscreenOnMobile,
  wasFullscreenManuallyExited,
} from "../lib/fullscreen";
import AudioPlayerBubble from "../components/AudioPlayerBubble";
import VideoPlayerBubble from "../components/VideoPlayerBubble";
import VoiceRecorder from "../components/VoiceRecorder";
import ChatSidebar from "../components/ChatSidebar";
import { BlurView, BlurTargetView } from "expo-blur";
import { useDissolve } from "dissolve-ui";
import { webDustDissolve } from "../lib/webDustDissolve";
import {
  getInitialCachedMessages,
  prewarmChatCache,
  saveCachedMessages,
  addMessageToLocalCache,
  clearChatUnreadInCache,
  syncPendingPushMessagesFromIDB,
} from "../lib/chatCache";
import { AppleIntelligenceGlow } from "../components/AppleIntelligenceGlow";
import { FloatingHearts } from "../components/FloatingHearts";
import { SleepyByeBlocker, type SleepyByeNote, type SleepyByeNotesState } from "../components/SleepyByeBlocker";
import AlaInAppCamera from "../components/AlaInAppCamera";
import AlaPhotoEditor from "../components/AlaPhotoEditor";
import { BlurRevealShimmerText } from "../components/BlurRevealShimmerText";
import { ParallaxWallpaper } from "../components/ParallaxWallpaper";
import { detectEndlessByes, countByesInText } from "../lib/byeDetector";
import { isLoveMessage } from "../lib/loveDetector";
import { getDailyByeQuote } from "../lib/sleepyByeQuotes";
import {
  HEART_PING_PREFIX,
  pickHeartPingPhrase,
  isHeartPingSystemContent,
  stripHeartPingPrefix,
  formatHeartPingTime,
} from "../lib/heartPingQuotes";
import { renderFormattedContent, getSafeFontFamily } from "../lib/formatText";
import { LottieSticker } from "../components/LottieSticker";
import { supabase } from "../lib/supabase";
import { uploadImageToR2, uploadChatImageToR2, uploadAudioToR2, uploadVideoToR2, uploadBlobToR2, getWebCompatibleImageUrl } from "../lib/r2";
import { isHeicOrHeif, convertHeicToJpegWeb, compressImageWeb } from "../lib/webMediaProcessor";
import { compressImageFileWeb } from "../lib/webImageCompress";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { isFeatureEnabled, UserProfile } from "../lib/features";
import {
  WallpaperDeckConfig,
  loadDeckFromLocal,
  saveDeckToLocal,
  fetchDeckFromCloud,
  persistDeckToCloud,
  broadcastDeckUpdate,
  getActiveSlot,
  getAllSlots,
  getNextRotatedSlot,
  getSlotByMood,
  createDefaultDeck,
  normalizeDeck,
  mergeDecks,
  getSmartBubbleColors,
  resolveSmartBubbleColors,
  checkPartnerWallpaperUpdate,
} from "../utils/wallpaperDeck";
import {
  ChatAvatarMap,
  loadChatAvatarsFromLocal,
  saveChatAvatarToLocal,
  fetchChatAvatarsFromCloud,
} from "../utils/chatAvatar";
import { tabTitleManager } from "../utils/tabTitleManager";
import { playNotificationChime } from "../utils/soundManager";
import { EmojiAutocomplete, searchEmojis, EmojiMatch } from "../components/EmojiAutocomplete";
import { addMemory, saveNote } from "../utils/memoriesAndNotes";
import {
  NotchConfig,
  DEFAULT_NOTCH_CONFIG,
  subscribeNotchConfig,
  subscribeAudioState,
  DynamicIslandAudioEvent,
} from "../utils/notchConfig";
import {
  DynamicEqualizerBars,
  DynamicTypingDots,
  DynamicCameraGuide,
  DynamicIslandExpandedView,
  DynamicIslandLowBatteryView,
  BatteryStatusInfo,
  BatteryIslandAlert,
} from "../components/DynamicIslandVisuals";
import {
  readCurrentDeviceBattery,
  syncBatteryToCloud,
  fetchPartnerBatteryFromCloud,
  getStoredPartnerBattery,
  saveStoredPartnerBattery,
  consumeBatteryAlertIfDue,
} from "../utils/batterySync";
import {
  RadarLocation,
  calculateDistanceKm,
  calculateBearing,
  getStoredPartnerLocation,
  savePartnerLocation,
  getStoredMyLocation,
  saveMyLocation,
  getCurrentDeviceLocation,
  RADAR_UPDATE_INTERVAL_MS,
  RADAR_EXPIRY_TTL_MS,
  syncLocationToCloud,
  fetchPartnerLocationFromCloud,
  formatCoupleDistance,
} from "../utils/coupleRadar";
import {
  CoupleMood,
  MOOD_PRESETS,
  isMoodActive,
  formatMoodRemaining,
  getStoredPartnerMood,
  savePartnerMood,
  clearPartnerMood,
  getStoredMyMood,
  saveMyMood,
  clearMyMood,
} from "../utils/coupleMood";
import { triggerHeartbeatHaptic } from "../utils/heartbeatHaptics";
import {
  initiateCall,
  acceptIncomingCall,
  rejectIncomingCall,
  endActiveCall,
  toggleMicMute,
  toggleVideoCamera,
  subscribeCallState,
  registerUserForIncomingCalls,
  handleIncomingCallInvite,
  getCallState,
  WebRTCCallState,
} from "../utils/webrtcCall";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const PAGE_SIZE = 50;

interface Message {
  id: string;
  sender: string;
  sender_id: string;
  text: string;
  type: "text" | "image" | "video" | "audio" | "sticker" | "alert" | "deleted" | "system" | "document" | "file";
  created_at: string;
  created_at_ts: number;
  time: string;
  avatar: string | null;
  isMe: boolean;
  reply_to_id?: string | null;
  reply_to_content?: string | null;
  reply_to_sender?: string | null;
  custom_font?: string | null;
  status?: "sending" | "failed" | "sent";
  client_id?: string;
  upload_progress?: number;
  is_local_preview?: boolean;
}

function SendingDots() {
  const [dots, setDots] = useState(".");
  useEffect(() => {
    const int = setInterval(() => {
      setDots(d => d.length >= 3 ? "." : d + ".");
    }, 400);
    return () => clearInterval(int);
  }, []);
  return <>{dots}</>;
}

function StableTypingDots({ color }: { color: string }) {
  const [count, setCount] = useState(1);
  useEffect(() => {
    const int = setInterval(() => {
      setCount((c) => (c >= 3 ? 1 : c + 1));
    }, 400);
    return () => clearInterval(int);
  }, []);
  return (
    <Text>
      <Text style={{ color, opacity: count >= 1 ? 1 : 0 }}>.</Text>
      <Text style={{ color, opacity: count >= 2 ? 1 : 0 }}>.</Text>
      <Text style={{ color, opacity: count >= 3 ? 1 : 0 }}>.</Text>
    </Text>
  );
}

export default function ChatScreen() {
  const { width, height } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 768;
  const { theme } = useTheme();
  const isAmoled = theme.id === "black";
  const styles = React.useMemo(() => createStyles(isAmoled, theme, isDesktop), [isAmoled, theme, isDesktop]);
  const { id, name, avatar, isGroup: isGroupParam, jumpToMsgId } = useLocalSearchParams();
  const { user } = useAuth();
  const router = useRouter();

  const [messages, setMessages] = useState<Message[]>(() => {
    return (id ? getInitialCachedMessages(id as string) : []) as Message[];
  });
  const messagesRef = useRef<Message[]>([]);
  messagesRef.current = messages;

  // Instant synchronous pre-warm on screen mount
  useEffect(() => {
    if (id) {
      prewarmChatCache(id as string).then((cached) => {
        if (cached && cached.length > 0) {
          setMessages((prev) => (prev.length === 0 ? cached : prev));
        }
      });
    }
  }, [id]);
  const [inputText, setInputText] = useState("");
  const [targetUser, setTargetUser] = useState<any>(null);
  const [groupChatData, setGroupChatData] = useState<any>(null);
  const [groupMemberCount, setGroupMemberCount] = useState<number>(0);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [infoVisible, setInfoVisible] = useState(false);
  const [chatSettings, setChatSettings] = useState<any>(null);
  const chatSettingsRef = useRef<any>(null);
  chatSettingsRef.current = chatSettings;
  const [chatAvatars, setChatAvatars] = useState<ChatAvatarMap>({});
  const [wallpaperDeck, setWallpaperDeck] = useState<WallpaperDeckConfig | null>(null);
  const wallpaperDeckRef = useRef<WallpaperDeckConfig | null>(null);
  wallpaperDeckRef.current = wallpaperDeck;
  const wallpaperSyncTimerRef = useRef<any>(null);
  // showWallpaper must come AFTER chatSettings useState - never show wallpaper in AMOLED
  const showWallpaper = !isAmoled && !!chatSettings?.wallpaper_url;

  // Notch & Dynamic Island state
  const [notchConfig, setNotchConfig] = useState<NotchConfig>(DEFAULT_NOTCH_CONFIG);
  const [audioState, setAudioState] = useState<DynamicIslandAudioEvent>({ isPlaying: false });

  useEffect(() => {
    const unsubNotch = subscribeNotchConfig(cfg => setNotchConfig(cfg));
    const unsubAudio = subscribeAudioState(ev => setAudioState(ev));
    return () => {
      unsubNotch();
      unsubAudio();
    };
  }, []);

  const headerPaddingTop = React.useMemo(() => {
    if (isDesktop) return 16;
    const base = Platform.OS === "ios" ? 52 : 44;
    const offset = notchConfig.topOffset || 0;

    if (notchConfig.mode === "dynamic_island") {
      // Anchors snugly to top around camera cutout
      return Math.max(8, 20 + offset);
    } else if (notchConfig.mode === "floating_breathe") {
      // Drops header down to give open space for camera cutout
      return base + 16 + offset;
    } else if (notchConfig.mode === "edge_dot") {
      return base + 4 + offset;
    } else {
      // Classic
      return base + offset;
    }
  }, [isDesktop, notchConfig.mode, notchConfig.topOffset]);

  const effectivePillHeight = React.useMemo(() => {
    if (!isDesktop && notchConfig.mode === "dynamic_island") {
      return notchConfig.islandHeight || 46;
    }
    return 46;
  }, [isDesktop, notchConfig.mode, notchConfig.islandHeight]);

  const isDynamicIslandActive = !isDesktop && notchConfig.mode === "dynamic_island";

  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<{ id: string; text: string; sender: string } | null>(null);
  const [displayedReply, setDisplayedReply] = useState<{ id: string; text: string; sender: string } | null>(null);
  const [replyBannerHeight, setReplyBannerHeight] = useState(0);
  const replyBannerProgress = useSharedValue(0);
  const replyHideTimerRef = useRef<any>(null);

  const [isTyping, setIsTyping] = useState(false);
  const [renderTypingBanner, setRenderTypingBanner] = useState(false);
  const [typingBannerHeight, setTypingBannerHeight] = useState(0);
  const typingHideTimerRef = useRef<any>(null);
  const ghostScrollRef = useRef<ScrollView>(null);
  const typingMeasuredRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const typingContainerWidthRef = useRef<number>(0);
  const [typingContainerWidth, setTypingContainerWidth] = useState<number>(0);

  const typingLift = useSharedValue(0);
  const typingBannerProgress = useSharedValue(0);
  const typingBannerWidth = useSharedValue(0);
  const typingBannerHeightAnim = useSharedValue(0);
  const GHOST_MAX_HEIGHT = 160;
  const LIST_LIFT_BUFFER = 260;
  const PILL_CORNER_RADIUS = 23;

  useEffect(() => {
    if (typingHideTimerRef.current) {
      clearTimeout(typingHideTimerRef.current);
      typingHideTimerRef.current = null;
    }
    if (isTyping) {
      setRenderTypingBanner(true);
      typingBannerProgress.value = withSpring(1, {
        damping: 18,
        stiffness: 260,
        mass: 0.62,
      });
    } else {
      // Smooth spring collapse back toward the typing bar
      typingBannerProgress.value = withSpring(0, {
        damping: 20,
        stiffness: 280,
        mass: 0.6,
      });
      if (typingBannerHeightAnim.value > 0) {
        typingBannerHeightAnim.value = withSpring(0, {
          damping: 22,
          stiffness: 260,
          mass: 0.68,
        });
      }
      typingHideTimerRef.current = setTimeout(() => {
        setRenderTypingBanner(false);
        typingMeasuredRef.current = { w: 0, h: 0 };
        typingBannerWidth.value = 0;
        typingBannerHeightAnim.value = 0;
        setTypingBannerHeight(0);
      }, 240);
    }
    return () => {
      if (typingHideTimerRef.current) clearTimeout(typingHideTimerRef.current);
    };
  }, [isTyping]);

  useEffect(() => {
    if (replyHideTimerRef.current) {
      clearTimeout(replyHideTimerRef.current);
      replyHideTimerRef.current = null;
    }
    if (replyingTo) {
      setDisplayedReply(replyingTo);
      replyBannerProgress.value = withSpring(1, {
        damping: 17,
        stiffness: 250,
        mass: 0.65,
      });
    } else {
      replyBannerProgress.value = withTiming(0, { duration: 150 });
      replyHideTimerRef.current = setTimeout(() => {
        setDisplayedReply(null);
        setReplyBannerHeight(0);
      }, 170);
    }
    return () => {
      if (replyHideTimerRef.current) clearTimeout(replyHideTimerRef.current);
    };
  }, [replyingTo]);

  useEffect(() => {
    const typingOffset = isTyping ? (typingBannerHeight > 0 ? typingBannerHeight + 10 : 48) : 0;
    const replyOffset = replyingTo ? (replyBannerHeight > 0 ? replyBannerHeight + 8 : 54) : 0;
    typingLift.value = withSpring(typingOffset + replyOffset, {
      damping: 19,
      stiffness: 220,
      mass: 0.7,
    });
  }, [isTyping, typingBannerHeight, replyingTo, replyBannerHeight]);

  const handleTypingBannerMeasure = useCallback((e: any) => {
    const measuredW = Math.ceil(e.nativeEvent.layout.width);
    const rawH = Math.ceil(e.nativeEvent.layout.height);
    if (measuredW <= 0 || rawH <= 0) return;
    const maxW = typingContainerWidthRef.current > 0 ? typingContainerWidthRef.current : 0;
    const rawW = maxW > 0 ? Math.min(measuredW + 4, maxW) : measuredW + 4;
    const clampedH = Math.min(rawH, GHOST_MAX_HEIGHT);
    const prev = typingMeasuredRef.current;
    if (Math.abs(prev.w - rawW) < 1 && Math.abs(prev.h - clampedH) < 1) return;
    const isFirst = prev.w === 0 || prev.h === 0;
    typingMeasuredRef.current = { w: rawW, h: clampedH };
    setTypingBannerHeight(clampedH);
    if (isFirst) {
      typingBannerWidth.value = rawW;
      typingBannerHeightAnim.value = clampedH;
    } else {
      typingBannerWidth.value = withSpring(rawW, {
        damping: 20,
        stiffness: 260,
        mass: 0.65,
      });
      typingBannerHeightAnim.value = withSpring(clampedH, {
        damping: 20,
        stiffness: 260,
        mass: 0.65,
      });
    }
  }, []);

  const typingListAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -typingLift.value }],
  }));

  const typingBannerAnimatedStyle = useAnimatedStyle(() => {
    const p = typingBannerProgress.value;
    return {
      opacity: interpolate(p, [0, 1], [0, 1], Extrapolation.CLAMP),
      ...(typingBannerWidth.value > 0 ? { width: typingBannerWidth.value } : {}),
      ...(typingBannerHeightAnim.value > 0 ? { height: typingBannerHeightAnim.value } : {}),
      transform: [
        { translateY: interpolate(p, [0, 1], [10, 0], Extrapolation.CLAMP) },
        { scale: interpolate(p, [0, 1], [0.92, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  const replyBannerAnimatedStyle = useAnimatedStyle(() => {
    const p = replyBannerProgress.value;
    return {
      opacity: interpolate(p, [0, 1], [0, 1], Extrapolation.CLAMP),
      transform: [
        { translateY: interpolate(p, [0, 1], [14, 0], Extrapolation.CLAMP) },
        { scale: interpolate(p, [0, 1], [0.95, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  const [typingUsername, setTypingUsername] = useState<string | null>(null);
  const [ghostText, setGhostText] = useState<string | null>(null);
  const [isGlassKeyboardOpen, setIsGlassKeyboardOpen] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    active: boolean;
    current: number;
    total: number;
    percent: number;
  }>({ active: false, current: 0, total: 0, percent: 0 });
  const [imageViewerData, setImageViewerData] = useState<{
    url: string | null;
    images: string[];
    initialIndex: number;
  }>({ url: null, images: [], initialIndex: 0 });

  const setImageViewerUrl = useCallback((url: string | null, allImages?: string[], index?: number) => {
    if (!url) {
      setImageViewerData({ url: null, images: [], initialIndex: 0 });
      return;
    }
    const imgList = (allImages && allImages.length > 0) ? allImages : [url];
    const activeIdx = typeof index === "number" ? index : Math.max(0, imgList.indexOf(url));
    setImageViewerData({
      url,
      images: imgList,
      initialIndex: activeIdx >= 0 ? activeIdx : 0,
    });
  }, []);

  const imageViewerUrl = imageViewerData.url;
  const [isGroup, setIsGroup] = useState(isGroupParam === "true");
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null);
  const myProfileRef = useRef<UserProfile | null>(null);
  myProfileRef.current = myProfile;
  const [publicFeatures, setPublicFeatures] = useState<string[]>([]);
  const publicFeaturesRef = useRef<string[]>([]);
  publicFeaturesRef.current = publicFeatures;
  // Anniversary Pairing & Countdown Pill State
  const [anniversaryPairing, setAnniversaryPairing] = useState<any>(null);
  const [anniversaryCountdown, setAnniversaryCountdown] = useState<string>("");
  const [isAnniversaryUnlocked, setIsAnniversaryUnlocked] = useState(false);
  const [hasReplyLetter, setHasReplyLetter] = useState(false);
  const [pillLockedNotice, setPillLockedNotice] = useState<string | null>(null);
  const pillNoticeTimeoutRef = useRef<any>(null);
  const [presenceNow, setPresenceNow] = useState<number>(() => Date.now());
  const [isPartnerPresent, setIsPartnerPresent] = useState<boolean>(false);
  const partnerHeartbeatLocalRef = useRef<number>(0);

  useEffect(() => {
    const tick = () => {
      if (AppState.currentState && AppState.currentState !== "active") return;
      if (Platform.OS === "web" && typeof document !== "undefined" && document.visibilityState !== "visible") return;
      setPresenceNow(Date.now());
    };
    const timer = setInterval(tick, 15 * 1000);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") tick(); });
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.addEventListener("visibilitychange", tick);
    }
    return () => {
      clearInterval(timer);
      sub.remove();
      if (Platform.OS === "web" && typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", tick);
      }
    };
  }, []);

  const targetUpdatedMs = targetUser?.updated_at ? new Date(targetUser.updated_at).getTime() : 0;
  const isTargetOnline = Boolean(
    isPartnerPresent ||
      (partnerHeartbeatLocalRef.current > 0 && presenceNow - partnerHeartbeatLocalRef.current < 70 * 1000) ||
      (targetUpdatedMs > 0 && !isNaN(targetUpdatedMs) && presenceNow - targetUpdatedMs < 70 * 1000)
  );

  const formatLastSeenText = (targetUserObj: any, isOnline: boolean) => {
    if (isOnline) return "Online";
    const lastActive = targetUserObj?.updated_at || targetUserObj?.last_read_at;
    if (!lastActive) return "Offline";

    const activeDate = new Date(lastActive);
    if (isNaN(activeDate.getTime())) return "Offline";
    const now = new Date(presenceNow);
    const diffMs = Math.max(0, now.getTime() - activeDate.getTime());
    const diffMins = Math.floor(diffMs / (1000 * 60));

    if (diffMins < 1) return "Just now";

    // Compact time-only format to prevent camera punch-hole / cutout collision
    const timeStr = activeDate.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

    const isToday = now.toDateString() === activeDate.toDateString();
    if (isToday) return timeStr;

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday = yesterday.toDateString() === activeDate.toDateString();
    if (isYesterday) return `Yesterday ${timeStr}`;

    return `${activeDate.toLocaleDateString([], { month: "short", day: "numeric" })} ${timeStr}`;
  };
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [stickerPickerOpen, setStickerPickerOpen] = useState(false);
  const [fontPickerOpen, setFontPickerOpen] = useState(false);
  const [messageFont, setMessageFont] = useState<string | null>(null);
  const [isShimmerActive, setIsShimmerActive] = useState(false);
  const [emojiMatches, setEmojiMatches] = useState<EmojiMatch[]>([]);
  const [selectedEmojiIdx, setSelectedEmojiIdx] = useState(0);
  const [viewerToast, setViewerToast] = useState<string | null>(null);
  const [customAlert, setCustomAlert] = useState<any>(null);
  const [pingVisible, setPingVisible] = useState(false);
  const [isHeartPreparing, setIsHeartPreparing] = useState(false);
  const [isHeartGlowing, setIsHeartGlowing] = useState(false);
  const [thinkingOfYou, setThinkingOfYou] = useState<{ text: string; leftText?: string; rightText?: string } | null>(null);
  const [thinkingIslandPhase, setThinkingIslandPhase] = useState<null | "reveal" | "collapse" | "thinking_expanded">(null);
  const [thinkingDisplayName, setThinkingDisplayName] = useState<string>("Someone");
  const thinkingSequenceTimersRef = useRef<any[]>([]);
  const [loveGlowActive, setLoveGlowActive] = useState(false);
  const [floatingHeartsActive, setFloatingHeartsActive] = useState(false);
  const heartAnim = useRef(new RNAnimated.Value(1)).current;
  const pillBorderGlowAnim = useRef(new RNAnimated.Value(0)).current;
  const thinkingAnim = useRef(new RNAnimated.Value(0)).current;
  const heartPrepareTimerRef = useRef<any>(null);
  const heartTimerRef = useRef<any>(null);
  const thinkingTimerRef = useRef<any>(null);
  const loveGlowTimerRef = useRef<any>(null);
  const lastLoveTriggerMsgIdRef = useRef<string | null>(null);
  const lastLoveTriggerTimeRef = useRef<number>(0);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [pinnedMessage, setPinnedMessage] = useState<{ id: string; text: string; sender: string } | null>(null);
  const [myNicknameFromPartner, setMyNicknameFromPartner] = useState<string | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const highlightTimerRef = useRef<any>(null);

  // Dynamic Island Spring States & Real WebRTC In-Call States
  const islandAnim = useRef(new RNAnimated.Value(0)).current;
  const [isIslandExpanded, setIsIslandExpanded] = useState(false);
  const [callState, setCallState] = useState<WebRTCCallState>(() => getCallState());
  const [myBattery, setMyBattery] = useState<BatteryStatusInfo | null>(null);
  const [partnerBattery, setPartnerBattery] = useState<BatteryStatusInfo | null>(null);
  const [batteryIslandAlert, setBatteryIslandAlert] = useState<BatteryIslandAlert | null>(null);
  const myBatteryRef = useRef<BatteryStatusInfo | null>(null);
  const targetUserRef = useRef<any>(null);
  const batteryAlertTimeoutRef = useRef<any>(null);
  const lastBroadcastBatteryRef = useRef<{ level: number; charging: boolean } | null>(null);

  useEffect(() => {
    targetUserRef.current = targetUser;
  }, [targetUser]);

  useEffect(() => {
    setPartnerBattery(null);
    setBatteryIslandAlert(null);
    lastBroadcastBatteryRef.current = null;
  }, [id]);

  const evaluateBatteryThresholds = useCallback(
    async (who: "self" | "partner", label: string, level: number, charging?: boolean) => {
      const chatIdStr = (Array.isArray(id) ? id[0] : id) as string;
      const alertKey = who === "self" ? "self" : `partner_${chatIdStr}`;
      const severity = await consumeBatteryAlertIfDue(alertKey, level, charging);
      if (!severity) return;

      if (batteryAlertTimeoutRef.current) {
        clearTimeout(batteryAlertTimeoutRef.current);
      }
      setBatteryIslandAlert({
        who,
        name: label,
        level: Math.round(level),
        severity,
      });
      batteryAlertTimeoutRef.current = setTimeout(() => {
        setBatteryIslandAlert(null);
      }, severity === "critical" ? 5200 : 4200);
    },
    [id]
  );

  // Sync & poll partner battery asynchronously via AsyncStorage + Supabase app_settings
  useEffect(() => {
    if (!id || isGroup) return;
    let active = true;
    const chatIdStr = (Array.isArray(id) ? id[0] : id) as string;

    getStoredPartnerBattery(chatIdStr).then((cached) => {
      if (active && cached) {
        setPartnerBattery((prev) => prev ?? { level: cached.level, charging: cached.charging });
      }
    });

    const pullPartnerBatteryFromCloud = async () => {
      const partnerId = targetUser?.id;
      if (!partnerId) return;
      const cloudBat = await fetchPartnerBatteryFromCloud(partnerId);
      if (!active || !cloudBat) return;
      setPartnerBattery({ level: cloudBat.level, charging: cloudBat.charging });
      saveStoredPartnerBattery(chatIdStr, cloudBat);

      if (Date.now() - cloudBat.timestamp < 20 * 60 * 1000) {
        const partnerLabel =
          targetUser?.nickname || targetUser?.display_name || targetUser?.username || "Partner";
        evaluateBatteryThresholds("partner", partnerLabel, cloudBat.level, cloudBat.charging);
      }
    };

    pullPartnerBatteryFromCloud();
    const cloudInterval = setInterval(pullPartnerBatteryFromCloud, 60 * 1000);
    return () => {
      active = false;
      clearInterval(cloudInterval);
    };
  }, [id, isGroup, targetUser?.id, targetUser?.nickname, targetUser?.display_name, targetUser?.username, evaluateBatteryThresholds]);

  useEffect(() => {
    let active = true;
    let batteryManager: any = null;

    const handleSelfBattery = (levelRaw: number, charging: boolean) => {
      if (!active || typeof levelRaw !== "number" || levelRaw < 0 || levelRaw > 100) return;
      const level = Math.round(levelRaw);
      const info: BatteryStatusInfo = { level, charging };
      myBatteryRef.current = info;
      setMyBattery((prev) =>
        prev && prev.level === level && Boolean(prev.charging) === charging ? prev : info
      );
      if (user?.id) {
        syncBatteryToCloud(user.id, info);
      }
      evaluateBatteryThresholds("self", "You", level, charging);

      const prevSent = lastBroadcastBatteryRef.current;
      if (!isGroup && user?.id && typingChannelRef.current) {
        if (!prevSent || prevSent.level !== level || prevSent.charging !== charging) {
          lastBroadcastBatteryRef.current = { level, charging };
          typingChannelRef.current.send({
            type: "broadcast",
            event: "battery_sync",
            payload: { user_id: user.id, level, charging },
          });
        }
      }
    };

    const pollNativeOrWeb = async () => {
      const bat = await readCurrentDeviceBattery();
      if (bat && active) {
        handleSelfBattery(bat.level, bat.charging);
      }
    };

    const onBatteryEvent = () => {
      if (!batteryManager) return;
      handleSelfBattery(Math.round(batteryManager.level * 100), Boolean(batteryManager.charging));
    };

    if (typeof navigator !== "undefined" && "getBattery" in navigator) {
      (navigator as any)
        .getBattery()
        .then((b: any) => {
          if (!active || !b) return;
          batteryManager = b;
          handleSelfBattery(Math.round(b.level * 100), Boolean(b.charging));
          b.addEventListener?.("levelchange", onBatteryEvent);
          b.addEventListener?.("chargingchange", onBatteryEvent);
        })
        .catch(() => {});
    } else {
      pollNativeOrWeb();
    }

    const pollTimer = setInterval(pollNativeOrWeb, 30000);
    return () => {
      active = false;
      clearInterval(pollTimer);
      if (batteryAlertTimeoutRef.current) {
        clearTimeout(batteryAlertTimeoutRef.current);
      }
      batteryManager?.removeEventListener?.("levelchange", onBatteryEvent);
      batteryManager?.removeEventListener?.("chargingchange", onBatteryEvent);
    };
  }, [isGroup, user?.id, evaluateBatteryThresholds]);

  useEffect(() => {
    const unsubCall = subscribeCallState((st) => {
      setCallState(st);
    });
    return unsubCall;
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const unsubRegister = registerUserForIncomingCalls(user.id);
    return unsubRegister;
  }, [user?.id]);

  useEffect(() => {
    if (!isDynamicIslandActive || !notchConfig.dynamicAnimationsEnabled) {
      RNAnimated.spring(islandAnim, {
        toValue: 0,
        friction: 6,
        tension: 85,
        useNativeDriver: false,
      }).start();
      return;
    }

    let target = 0;
    if (callState.status !== "idle") {
      target = 2; // Full expansion for active calling/ringing
    } else if (isIslandExpanded || thinkingIslandPhase === "reveal") {
      target = 2; // Full expansion for interactive card or Thinking of You reveal
    } else if (batteryIslandAlert) {
      target = 2; // iOS-style Low / Critical Battery Dynamic Island expansion
    } else if (thinkingIslandPhase === "collapse") {
      target = 0; // Brief return to normal pill before re-expanding
    } else if (isHeartGlowing || thinkingIslandPhase === "thinking_expanded") {
      target = 1; // Horizontal pill height (stays rock solid baseH)
    } else if (audioState.isPlaying || isTyping) {
      target = 1; // Active morph (stays rock solid baseH)
    } else {
      target = 0; // Resting pill
    }

    RNAnimated.spring(islandAnim, {
      toValue: target,
      friction: 6,
      tension: 85,
      useNativeDriver: false,
    }).start();
  }, [isDynamicIslandActive, notchConfig.dynamicAnimationsEnabled, callState.status, isIslandExpanded, thinkingIslandPhase, batteryIslandAlert, audioState.isPlaying, isTyping, isHeartGlowing]);

  // 6-Hour Ephemeral Mood States
  const [partnerMood, setPartnerMood] = useState<CoupleMood | null>(null);
  const [myMood, setMyMood] = useState<CoupleMood | null>(null);
  const [isMoodPickerOpen, setIsMoodPickerOpen] = useState(false);
  const [customMoodEmoji, setCustomMoodEmoji] = useState("✨");
  const [customMoodText, setCustomMoodText] = useState("");

  // Left pill collapses width to 0 when island expands so center island is 100% symmetrical
  const leftPillAnimatedStyle = isDynamicIslandActive
    ? {
        width: islandAnim.interpolate({
          inputRange: [0, 1, 1.4, 2, 2.35],
          outputRange: [effectivePillHeight, effectivePillHeight, 0, 0, 0],
        }),
        overflow: "hidden" as any,
        transform: [
          {
            translateX: islandAnim.interpolate({
              inputRange: [0, 1, 2, 2.35],
              outputRange: [0, 0, -32, -40],
            }),
          },
          {
            scale: islandAnim.interpolate({
              inputRange: [0, 1, 2, 2.35],
              outputRange: [1, 1, 0.5, 0.4],
            }),
          },
        ],
        opacity: islandAnim.interpolate({
          inputRange: [0, 1, 1.35, 2, 2.35],
          outputRange: [1, 1, 0, 0, 0],
        }),
      }
    : {};

  // Right pill collapses width to 0 when island expands so center island is 100% symmetrical;
  // during isHeartGlowing (1:1 chat), it shrinks to a solo heart circle matching left pill width
  const rightPillBaseWidth = isGroup ? effectivePillHeight : 86;
  const rightPillActiveWidth = isHeartGlowing && !isGroup ? effectivePillHeight : rightPillBaseWidth;
  const rightPillAnimatedStyle = isDynamicIslandActive
    ? {
        width: islandAnim.interpolate({
          inputRange: [0, 1, 1.4, 2, 2.35],
          outputRange: [rightPillBaseWidth, rightPillActiveWidth, 0, 0, 0],
        }),
        overflow: "hidden" as any,
        transform: [
          {
            translateX: islandAnim.interpolate({
              inputRange: [0, 1, 2, 2.35],
              outputRange: [0, 0, 32, 40],
            }),
          },
          {
            scale: islandAnim.interpolate({
              inputRange: [0, 1, 2, 2.35],
              outputRange: [1, 1, 0.5, 0.4],
            }),
          },
        ],
        opacity: islandAnim.interpolate({
          inputRange: [0, 1, 1.35, 2, 2.35],
          outputRange: [1, 1, 0, 0, 0],
        }),
      }
    : {};

  const baseH = effectivePillHeight;
  const isVideoConnected = callState.status === "connected" && callState.callType === "video";
  const isBatteryAlertActive =
    Boolean(batteryIslandAlert) &&
    callState.status === "idle" &&
    !isIslandExpanded &&
    thinkingIslandPhase !== "reveal";
  const expandedH = isVideoConnected
    ? 255
    : callState.status !== "idle"
      ? 178
      : isBatteryAlertActive
        ? Math.max(baseH + 8, 54)
        : 142;
  const dynamicBorderRadius = isBatteryAlertActive
    ? 27
    : notchConfig.islandBorderRadius || 32;

  const centerIslandAnimatedStyle = isDynamicIslandActive
    ? {
        height: islandAnim.interpolate({
          inputRange: [0, 1, 1.4, 2, 2.35],
          outputRange: [baseH, baseH, baseH, expandedH, expandedH + 40],
        }),
        borderRadius: islandAnim.interpolate({
          inputRange: [0, 1, 1.4, 2, 2.35],
          outputRange: [baseH / 2, baseH / 2, baseH / 2, dynamicBorderRadius, dynamicBorderRadius + 4],
        }),
        marginLeft: 0,
        marginRight: 0,
        transform: [
          {
            scale: islandAnim.interpolate({
              inputRange: [0, 0.5, 1, 1.5, 2, 2.35],
              outputRange: [1, 1.03, 1.01, 1.005, 1, 1.015],
            }),
          },
        ],
      }
    : {};

  // Couple Compass & Distance Radar State
  const [radarPartnerLoc, setRadarPartnerLoc] = useState<RadarLocation | null>(null);
  const [radarMyLoc, setRadarMyLoc] = useState<RadarLocation | null>(null);
  const lastRadarBroadcastRef = useRef<number>(0);

  const radarDistanceKm = useMemo(() => {
    if (!radarPartnerLoc || !radarMyLoc) return null;
    return calculateDistanceKm(radarMyLoc.lat, radarMyLoc.lng, radarPartnerLoc.lat, radarPartnerLoc.lng);
  }, [radarPartnerLoc, radarMyLoc]);

  const radarBearing = useMemo(() => {
    if (!radarPartnerLoc || !radarMyLoc) return null;
    return calculateBearing(radarMyLoc.lat, radarMyLoc.lng, radarPartnerLoc.lat, radarPartnerLoc.lng);
  }, [radarPartnerLoc, radarMyLoc]);

  const radarLastUpdated = radarPartnerLoc?.timestamp ?? null;

  // Refresh radar location:
  // - No 2h reset
  // - Asynchronous sync: Saves location to cloud and pulls partner's last known location from cloud
  // - Does NOT require both users to be online simultaneously
  const refreshRadarLocation = useCallback(async (force = false) => {
    if (isGroup || !id || !user) return;
    const now = Date.now();
    const chatIdStr = (Array.isArray(id) ? id[0] : id) as string;

    if (!force && now - lastRadarBroadcastRef.current < RADAR_UPDATE_INTERVAL_MS) {
      return;
    }

    lastRadarBroadcastRef.current = now;

    // 1. Asynchronously fetch partner's last recorded location from cloud
    if (targetUser?.id) {
      fetchPartnerLocationFromCloud(targetUser.id).then((cloudPartnerLoc) => {
        if (cloudPartnerLoc) {
          setRadarPartnerLoc(cloudPartnerLoc);
          savePartnerLocation(chatIdStr, cloudPartnerLoc);
        }
      });
    }

    // 2. Obtain device location safely
    const myNewLoc = await getCurrentDeviceLocation();
    if (!myNewLoc) return;

    setRadarMyLoc(myNewLoc);
    saveMyLocation(myNewLoc);

    // 3. Save my latest location to cloud so partner can read it whenever they come online later
    syncLocationToCloud(user.id, myNewLoc);

    // 4. Send Realtime broadcast in case partner is currently in the chat
    if (typingChannelRef.current) {
      try {
        typingChannelRef.current.send({
          type: "broadcast",
          event: "radar_ping",
          payload: {
            user_id: user.id,
            lat: myNewLoc.lat,
            lng: myNewLoc.lng,
            timestamp: myNewLoc.timestamp,
          },
        });
        typingChannelRef.current.send({
          type: "broadcast",
          event: "radar_request",
          payload: { user_id: user.id },
        });
      } catch (e) {}
    }
  }, [id, user, targetUser?.id, isGroup]);

  // Load cached radar locations on mount and set up periodic sync check
  useEffect(() => {
    if (!id || isGroup) return;
    const chatIdStr = (Array.isArray(id) ? id[0] : id) as string;

    getStoredPartnerLocation(chatIdStr).then((loc) => {
      if (loc) setRadarPartnerLoc(loc);
    });

    getStoredMyLocation().then((loc) => {
      if (loc) setRadarMyLoc(loc);
    });

    // Check cloud for partner's last known location
    if (targetUser?.id) {
      fetchPartnerLocationFromCloud(targetUser.id).then((cloudLoc) => {
        if (cloudLoc) {
          setRadarPartnerLoc(cloudLoc);
          savePartnerLocation(chatIdStr, cloudLoc);
        }
      });
    }

    // Check device location & broadcast once on entering chat
    refreshRadarLocation(true);

    const syncInterval = setInterval(() => {
      refreshRadarLocation(false);
    }, RADAR_UPDATE_INTERVAL_MS);

    return () => clearInterval(syncInterval);
  }, [id, isGroup, targetUser?.id]);

  // Load cached couple moods on mount and prune expired moods (>6 hours)
  useEffect(() => {
    if (!id || isGroup) return;
    const chatIdStr = (Array.isArray(id) ? id[0] : id) as string;

    getStoredPartnerMood(chatIdStr).then((stored) => {
      if (stored && isMoodActive(stored)) setPartnerMood(stored);
      else setPartnerMood(null);
    });

    getStoredMyMood(chatIdStr).then((stored) => {
      if (stored && isMoodActive(stored)) setMyMood(stored);
      else setMyMood(null);
    });

    // Check expiry every 60s
    const expiryInterval = setInterval(() => {
      setPartnerMood((prev) => {
        if (prev && !isMoodActive(prev)) {
          clearPartnerMood(chatIdStr);
          return null;
        }
        return prev;
      });
      setMyMood((prev) => {
        if (prev && !isMoodActive(prev)) {
          clearMyMood(chatIdStr);
          return null;
        }
        return prev;
      });
    }, 60 * 1000);

    return () => clearInterval(expiryInterval);
  }, [id, isGroup]);

  // More ⋮ Animated Dropdown Menu State
  const [moreMenuVisible, setMoreMenuVisible] = useState(false);
  const moreMenuAnim = useRef(new RNAnimated.Value(0)).current;

  // In-Chat Search State
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMatches, setSearchMatches] = useState<{ id: string; text: string; created_at?: string }[]>([]);
  const [currentMatchIdx, setCurrentMatchIdx] = useState(0);
  const [isSearchingDb, setIsSearchingDb] = useState(false);
  const searchDebounceTimer = useRef<any>(null);
  const searchReqIdRef = useRef(0);
  const pendingScrollTargetRef = useRef<string | null>(null);
  const searchHeaderAnim = useRef(new RNAnimated.Value(0)).current;
  const searchInputRef = useRef<TextInput>(null);

  // Desktop sidebar collapse state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Sleepy Bye Blocker Database-Driven State & Cooldown Tracking
  const [chatBlockedUntil, setChatBlockedUntil] = useState<string | null>(null);
  const [chatBlockQuote, setChatBlockQuote] = useState<string | null>(null);
  const [chatBlockedByMsgId, setChatBlockedByMsgId] = useState<string | null>(null);
  const lastBlockTimeRef = useRef<number>(0);
  const cooldownUntilRef = useRef<number>(0);
  const currentChatId = (Array.isArray(id) ? id[0] : id) || "";

  // Realtime subscription and local persistence for chats table to keep both users in sync
  useEffect(() => {
    if (!currentChatId) return;

    // Check if there is an active block in local storage for this chat
    const checkLocal = async () => {
      try {
        let raw: string | null = null;
        if (Platform.OS === "web" && typeof window !== "undefined") {
          raw = window.localStorage.getItem(`@sleepy_bye_block_${currentChatId}`);
        }
        if (!raw) {
          raw = await AsyncStorage.getItem(`@sleepy_bye_block_${currentChatId}`);
        }
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.blockedUntil && new Date(parsed.blockedUntil).getTime() > Date.now()) {
            setChatBlockedUntil(parsed.blockedUntil);
            setChatBlockQuote(parsed.quote || null);
            setChatBlockedByMsgId(parsed.triggeringId || null);
          } else {
            if (Platform.OS === "web" && typeof window !== "undefined") {
              window.localStorage.removeItem(`@sleepy_bye_block_${currentChatId}`);
            }
            await AsyncStorage.removeItem(`@sleepy_bye_block_${currentChatId}`);
          }
        }

        // Restore cooldown state
        let cdRaw: string | null = null;
        if (Platform.OS === "web" && typeof window !== "undefined") {
          cdRaw = window.localStorage.getItem(`@sleepy_bye_cooldown_${currentChatId}`);
        }
        if (!cdRaw) {
          cdRaw = await AsyncStorage.getItem(`@sleepy_bye_cooldown_${currentChatId}`);
        }
        if (cdRaw) {
          const parsedCd = JSON.parse(cdRaw);
          if (parsedCd?.cooldownUntil && parsedCd.cooldownUntil > Date.now()) {
            cooldownUntilRef.current = parsedCd.cooldownUntil;
          }
          if (parsedCd?.lastBlockedAt) {
            lastBlockTimeRef.current = parsedCd.lastBlockedAt;
          }
        }
      } catch {}
    };
    checkLocal();

    const chatChannel = supabase.channel(`chats_realtime_${currentChatId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chats", filter: `id=eq.${currentChatId}` }, (payload: any) => {
        if (payload.new) {
          const isStillBlocked = payload.new.blocked_until && new Date(payload.new.blocked_until).getTime() > Date.now();
          setChatBlockedUntil(isStillBlocked ? payload.new.blocked_until : null);
          setChatBlockQuote(isStillBlocked ? (payload.new.block_quote || null) : null);
          setChatBlockedByMsgId(payload.new.blocked_by_msg_id || null);

          // Sync with local storage
          if (isStillBlocked) {
            const record = { blockedUntil: payload.new.blocked_until, quote: payload.new.block_quote, triggeringId: payload.new.blocked_by_msg_id };
            if (Platform.OS === "web" && typeof window !== "undefined") {
              window.localStorage.setItem(`@sleepy_bye_block_${currentChatId}`, JSON.stringify(record));
            }
            AsyncStorage.setItem(`@sleepy_bye_block_${currentChatId}`, JSON.stringify(record)).catch(() => {});
          } else {
            if (Platform.OS === "web" && typeof window !== "undefined") {
              window.localStorage.removeItem(`@sleepy_bye_block_${currentChatId}`);
            }
            AsyncStorage.removeItem(`@sleepy_bye_block_${currentChatId}`).catch(() => {});
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(chatChannel);
    };
  }, [currentChatId]);

  // Trigger bye block ONLY on live, real-time message events (never on historical message loads)
  const checkLiveByeTrigger = useCallback((newMsg: any, allMsgs: Message[]) => {
    if (!currentChatId || !newMsg) return;

    // 1. Ignore non-text messages (e.g. system messages like heart ping, alerts, images, calls)
    if (newMsg.type && newMsg.type !== "text") return;

    // 2. CRITICAL: The newly sent/received message itself MUST contain at least one bye!
    // Non-bye messages (heart ping, "hello", emoji, question) NEVER trigger or count!
    const newMsgText = newMsg.text || newMsg.content;
    const byeCountInNewMsg = countByesInText(newMsgText);
    if (byeCountInNewMsg <= 0) return;

    // 3. Must not be an old historical message from hours ago
    const msgTime = newMsg.created_at_ts || (newMsg.created_at ? new Date(newMsg.created_at).getTime() : Date.now());
    if (msgTime > 0 && (Date.now() - msgTime) > 10 * 60 * 1000) return;

    // 4. If currently active block is running, do not re-trigger
    if (chatBlockedUntil && new Date(chatBlockedUntil).getTime() > Date.now()) return;

    // 5. Cooldown shield: prevent immediate rapid re-triggering (60s cooldown)
    if (cooldownUntilRef.current > Date.now()) return;

    const listToTest = [newMsg, ...allMsgs.filter(m => m.id !== newMsg.id)];
    const detection = detectEndlessByes(listToTest, 5 * 60 * 1000, 2, lastBlockTimeRef.current);
    if (!detection.shouldTrigger || !detection.triggeringMsgId) return;

    // ANTI-LOOP SHIELD:
    if (chatBlockedByMsgId === detection.triggeringMsgId) return;

    Keyboard.dismiss();

    const now = Date.now();
    const COOLDOWN_DURATION = 60 * 1000; // 60s cooldown instead of 15 minutes!
    const newBlockedUntil = new Date(now + 120_000).toISOString();
    const newQuote = getDailyByeQuote();
    const triggeringId = detection.triggeringMsgId;

    lastBlockTimeRef.current = now;
    cooldownUntilRef.current = now + COOLDOWN_DURATION;

    setChatBlockedUntil(newBlockedUntil);
    setChatBlockQuote(newQuote);
    setChatBlockedByMsgId(triggeringId);

    // Save active block and cooldown to local storage
    const blockRecord = { blockedUntil: newBlockedUntil, quote: newQuote, triggeringId };
    const cdRecord = { cooldownUntil: now + COOLDOWN_DURATION, lastBlockedAt: now };
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.localStorage.setItem(`@sleepy_bye_block_${currentChatId}`, JSON.stringify(blockRecord));
      window.localStorage.setItem(`@sleepy_bye_cooldown_${currentChatId}`, JSON.stringify(cdRecord));
    }
    AsyncStorage.setItem(`@sleepy_bye_block_${currentChatId}`, JSON.stringify(blockRecord)).catch(() => {});
    AsyncStorage.setItem(`@sleepy_bye_cooldown_${currentChatId}`, JSON.stringify(cdRecord)).catch(() => {});

    supabase.from("chats").update({
      blocked_until: newBlockedUntil,
      block_quote: newQuote,
      blocked_by_msg_id: triggeringId,
    }).eq("id", currentChatId).then(({ error }) => {
      if (error) console.warn("Error updating sleepy block in chats table:", error);
    });

    // Auto-switch to Night wallpaper when sleepy byes detected
    triggerMoodWallpaper("night");
  }, [currentChatId, chatBlockedUntil, chatBlockedByMsgId, targetUser, name]);

  const triggerMoodWallpaper = useCallback((mood: "love" | "night" | "day") => {
    const currentDeck = wallpaperDeckRef.current;
    if (!currentDeck || !currentDeck.autoMoodEnabled || !id || !user) return;
    const targetSlot = getSlotByMood(currentDeck, mood);
    if (!targetSlot || !targetSlot.url) return;
    if (currentDeck.activeSlotId === targetSlot.id) return;

    const updatedDeck: WallpaperDeckConfig = {
      ...currentDeck,
      activeSlotId: targetSlot.id,
      updatedAt: Date.now(),
      updatedBy: user.id,
    };
    setWallpaperDeck(updatedDeck);
    wallpaperDeckRef.current = updatedDeck;
    saveDeckToLocal(id as string, updatedDeck);
    persistDeckToCloud(id as string, user.id, updatedDeck);
    broadcastDeckUpdate(id as string, user.id, updatedDeck);

    setChatSettings((prev: any) => ({
      ...(prev || {}),
      wallpaper_url: targetSlot.url,
      wallpaper_dim: targetSlot.dim,
      wallpaper_blur: targetSlot.blur,
      wallpaper_zoom: targetSlot.zoom,
    }));
  }, [id, user]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const onCycleWallpaper = (ev: any) => {
      const dir = ev?.detail?.dir === "prev" ? "prev" : "next";
      const currentDeck = wallpaperDeckRef.current;
      if (!currentDeck || !id || !user) return;
      const slots = getAllSlots(currentDeck.groups || []).filter((s) => !!s.url);
      if (slots.length === 0) return;
      const curIdx = slots.findIndex((s) => s.id === currentDeck.activeSlotId);
      const nextIdx =
        curIdx < 0
          ? 0
          : dir === "next"
            ? (curIdx + 1) % slots.length
            : (curIdx - 1 + slots.length) % slots.length;
      const nextSlot = slots[nextIdx];
      if (!nextSlot) return;

      const updatedDeck: WallpaperDeckConfig = {
        ...currentDeck,
        activeSlotId: nextSlot.id,
        updatedAt: Date.now(),
        updatedBy: user.id,
      };
      setWallpaperDeck(updatedDeck);
      wallpaperDeckRef.current = updatedDeck;
      saveDeckToLocal(id as string, updatedDeck);
      persistDeckToCloud(id as string, user.id, updatedDeck);
      broadcastDeckUpdate(id as string, user.id, updatedDeck);

      setChatSettings((prev: any) => {
        const next: any = {
          ...(prev || {}),
          wallpaper_url: nextSlot.url,
          wallpaper_dim: nextSlot.dim || 0,
          wallpaper_blur: nextSlot.blur || 0,
          wallpaper_zoom: nextSlot.zoom || 1,
        };
        if (updatedDeck.autoMatchBubbles !== false && !prev?.personal_color_override) {
          const colors = getSmartBubbleColors(nextSlot);
          next.bubble_color_sent = colors.sent;
          next.bubble_color_received = colors.received;
          if (nextSlot.url) {
            resolveSmartBubbleColors(nextSlot).then((dyn) => {
              setChatSettings((p: any) => {
                if (!p || p.personal_color_override) return p;
                if (p.bubble_color_sent === dyn.sent && p.bubble_color_received === dyn.received) return p;
                const up = { ...p, bubble_color_sent: dyn.sent, bubble_color_received: dyn.received };
                AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(up)).catch(() => {});
                return up;
              });
            });
          }
        }
        AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(next)).catch(() => {});
        return next;
      });
    };
    window.addEventListener("ala_cycle_wallpaper", onCycleWallpaper);
    return () => window.removeEventListener("ala_cycle_wallpaper", onCycleWallpaper);
  }, [id, user]);

  const triggerLoveGlow = useCallback(() => {
    setLoveGlowActive(true);
    setFloatingHeartsActive(true);
    if (loveGlowTimerRef.current) clearTimeout(loveGlowTimerRef.current);

    // 6.5s screen border glow (between 5 and 7 seconds, longer than thinking of you; NO top pill banner)
    loveGlowTimerRef.current = setTimeout(() => {
      setLoveGlowActive(false);
    }, 6500);
  }, []);

  // Trigger romantic love glow and floating hearts ONLY on fresh live messages
  const checkLiveLoveTrigger = useCallback((newMsg: any) => {
    if (!newMsg) return;

    // 1. Ignore non-text messages
    if (newMsg.type && newMsg.type !== "text") return;

    const msgText = newMsg.text || newMsg.content;
    if (typeof msgText !== "string" || !msgText.trim()) return;

    // 2. Romantic love phrase detection (flexible repeated letters e.g. love youuu, ily, etc.)
    if (!isLoveMessage(msgText)) return;

    // 3. Must be a live message created within the last 15 seconds (never historical messages or reloads)
    const msgTime = newMsg.created_at_ts || (newMsg.created_at ? new Date(newMsg.created_at).getTime() : Date.now());
    if (Math.abs(Date.now() - msgTime) > 15 * 1000) return;

    // 4. Anti-loop shield: never re-trigger on the same message ID
    if (newMsg.id && lastLoveTriggerMsgIdRef.current === newMsg.id) return;

    // 5. Anti-spam cooldown: 10s cooldown to prevent repeated spam
    const now = Date.now();
    if (now - lastLoveTriggerTimeRef.current < 10000) return;

    if (newMsg.id) {
      lastLoveTriggerMsgIdRef.current = newMsg.id;
    }
    lastLoveTriggerTimeRef.current = now;

    // 6. Trigger glow & floating hearts
    triggerLoveGlow();
    triggerMoodWallpaper("love");
  }, [triggerLoveGlow, triggerMoodWallpaper]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      AsyncStorage.getItem("@desktop_sidebar_collapsed").then(val => {
        if (val === "true") setSidebarCollapsed(true);
      }).catch(() => {});
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      AsyncStorage.setItem("@desktop_sidebar_collapsed", String(next)).catch(() => {});
      return next;
    });
  }, []);

  const openMoreMenu = () => {
    setMoreMenuVisible(true);
    RNAnimated.spring(moreMenuAnim, {
      toValue: 1,
      tension: 110,
      friction: 10,
      useNativeDriver: true,
    }).start();
  };

  const closeMoreMenu = () => {
    RNAnimated.timing(moreMenuAnim, {
      toValue: 0,
      duration: 160,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start(() => setMoreMenuVisible(false));
  };

  const openSearch = () => {
    closeMoreMenu();
    setIsSearchActive(true);
    setSearchQuery("");
    setSearchMatches([]);
    setCurrentMatchIdx(0);
    setIsSearchingDb(false);
    RNAnimated.timing(searchHeaderAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start(() => {
      setTimeout(() => searchInputRef.current?.focus(), 80);
    });
  };

  const closeSearch = () => {
    if (searchDebounceTimer.current) clearTimeout(searchDebounceTimer.current);
    RNAnimated.timing(searchHeaderAnim, {
      toValue: 0,
      duration: 200,
      easing: Easing.in(Easing.ease),
      useNativeDriver: true,
    }).start(() => {
      setIsSearchActive(false);
      setSearchQuery("");
      setSearchMatches([]);
      setCurrentMatchIdx(0);
      setIsSearchingDb(false);
      setHighlightedMsgId(null);
    });
  };

  const headerGlassStyle = React.useMemo(() => {
    if (isAmoled) return { backgroundColor: 'rgba(0,0,0,0.85)', borderColor: '#222' };
    if (showWallpaper) return { backgroundColor: 'rgba(20,20,30,0.5)', borderColor: 'rgba(255,255,255,0.18)' };
    if (theme.id === 'light') return { backgroundColor: 'rgba(255,255,255,0.88)', borderColor: 'rgba(0,0,0,0.08)' };
    if (theme.id === 'pink') return { backgroundColor: 'rgba(252,231,243,0.88)', borderColor: 'rgba(131,24,67,0.12)' };
    return { backgroundColor: 'rgba(43,45,49,0.88)', borderColor: 'rgba(255,255,255,0.08)' };
  }, [isAmoled, showWallpaper, theme.id]);

  const chatChromeGlass = React.useMemo(
    () => getChatChromeGlass(theme.id, isAmoled, showWallpaper, chatSettings?.liquid_glass),
    [theme.id, isAmoled, showWallpaper, chatSettings?.liquid_glass]
  );

  const headerIconColor = isAmoled ? "#ffffff" : ((theme.id === "light" || theme.id === "pink") ? "#111111" : "#ffffff");
  const headerTextColor = isAmoled ? "#ffffff" : (theme.id === "light" ? "#111111" : theme.id === "pink" ? "#5c0a2e" : "#ffffff");

  const handlePinMessage = useCallback(async (msg: Message | null) => {
    const chatIdStr = Array.isArray(id) ? id[0] : String(id || "");
    const pinData = msg ? { id: msg.id, text: msg.text, sender: msg.sender } : null;
    setPinnedMessage(pinData);

    if (typingChannelRef.current) {
      typingChannelRef.current.send({
        type: "broadcast",
        event: "pin_update",
        payload: { pinnedMessage: pinData },
      });
    }

    if (chatIdStr) {
      if (pinData) {
        await AsyncStorage.setItem(`chat_${chatIdStr}_pinned`, JSON.stringify(pinData));
      } else {
        await AsyncStorage.removeItem(`chat_${chatIdStr}_pinned`);
      }

      try {
        const key = `pinned_chat_${chatIdStr}`;
        const { error } = await supabase
          .from("app_settings")
          .upsert(
            { key, value: pinData, updated_at: new Date().toISOString() },
            { onConflict: "key" }
          );
        if (error) console.warn("Pin persist failed:", error.message);
      } catch (err) {
        console.warn("Pin persist error:", err);
      }
    }
  }, [id]);

  // Sync pinned message from Supabase app_settings across devices & refreshes
  useEffect(() => {
    const chatIdStr = Array.isArray(id) ? id[0] : String(id || "");
    if (!chatIdStr) return;
    let active = true;
    let cloudLoaded = false;
    const cacheKey = `chat_${chatIdStr}_pinned`;

    AsyncStorage.getItem(cacheKey)
      .then((raw) => {
        if (!active || cloudLoaded || !raw) return;
        try {
          const parsed = JSON.parse(raw);
          if (parsed?.id) setPinnedMessage(parsed);
        } catch {}
      })
      .catch(() => {});

    const fetchCloudPin = async () => {
      try {
        const { data, error } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", `pinned_chat_${chatIdStr}`)
          .maybeSingle();
        if (!active || error) return;
        cloudLoaded = true;
        if (data && data.value && typeof data.value === "object" && (data.value as any).id) {
          const p = data.value as { id: string; text: string; sender: string };
          setPinnedMessage(p);
          AsyncStorage.setItem(cacheKey, JSON.stringify(p)).catch(() => {});
        } else if (data && data.value === null) {
          setPinnedMessage(null);
          AsyncStorage.removeItem(cacheKey).catch(() => {});
        }
      } catch {}
    };

    fetchCloudPin();

    if (Platform.OS === "web" && typeof window !== "undefined") {
      const onFocus = () => fetchCloudPin();
      const onVis = () => {
        if (typeof document !== "undefined" && document.visibilityState === "visible") {
          fetchCloudPin();
        }
      };
      window.addEventListener("focus", onFocus);
      document.addEventListener("visibilitychange", onVis);
      return () => {
        active = false;
        window.removeEventListener("focus", onFocus);
        document.removeEventListener("visibilitychange", onVis);
      };
    }

    return () => {
      active = false;
    };
  }, [id]);

  const activateHeartGlowAndBlink = useCallback(() => {
    setIsHeartGlowing(true);
    if (heartTimerRef.current) clearTimeout(heartTimerRef.current);

    heartAnim.setValue(1);
    const pulse = RNAnimated.sequence([
      RNAnimated.timing(heartAnim, { toValue: 1.35, duration: 350, useNativeDriver: false }),
      RNAnimated.timing(heartAnim, { toValue: 1, duration: 350, useNativeDriver: false }),
    ]);
    const loop = RNAnimated.loop(pulse, { iterations: 4 });
    loop.start();

    heartTimerRef.current = setTimeout(() => {
      loop.stop();
      RNAnimated.timing(heartAnim, { toValue: 1, duration: 200, useNativeDriver: false }).start();
      setIsHeartGlowing(false);
    }, 3000);
  }, [heartAnim]);

  const showThinkingNotification = useCallback(
    (text: string, split?: { leftText: string; rightText: string }, durationMs = 3200) => {
      setThinkingOfYou({ text, leftText: split?.leftText, rightText: split?.rightText });
      if (thinkingTimerRef.current) clearTimeout(thinkingTimerRef.current);

      thinkingAnim.setValue(0);
      RNAnimated.spring(thinkingAnim, {
        toValue: 1,
        useNativeDriver: false,
        friction: 7,
        tension: 70,
      }).start();

      thinkingTimerRef.current = setTimeout(() => {
        RNAnimated.timing(thinkingAnim, {
          toValue: 0,
          duration: 350,
          useNativeDriver: false,
        }).start(() => {
          setThinkingOfYou(null);
        });
      }, durationMs);
    },
    [thinkingAnim]
  );

  const clearThinkingSequence = useCallback(() => {
    thinkingSequenceTimersRef.current.forEach((t) => clearTimeout(t));
    thinkingSequenceTimersRef.current = [];
    if (heartPrepareTimerRef.current) {
      clearTimeout(heartPrepareTimerRef.current);
      heartPrepareTimerRef.current = null;
    }
    setThinkingIslandPhase(null);
  }, []);

  useEffect(() => {
    if (callState.status !== "idle") {
      clearThinkingSequence();
    }
  }, [callState.status, clearThinkingSequence]);

  const startThinkingExpandedSequence = useCallback(
    (displayName: string) => {
      clearThinkingSequence();
      setThinkingDisplayName(displayName || "Someone");
      setThinkingOfYou(null);
      setIsHeartGlowing(false);
      setThinkingIslandPhase("reveal");

      // Phase 2 -> collapse to normal pill after reveal completes
      const collapseTimer = setTimeout(() => {
        setThinkingIslandPhase("collapse");
      }, 3400);

      // Phase 3 -> re-expand horizontally as the Thinking of You pill with heartbeat vibration & pink Apple Intelligence glow
      const reExpandTimer = setTimeout(() => {
        setThinkingIslandPhase("thinking_expanded");
        triggerHeartbeatHaptic();
        activateHeartGlowAndBlink();
        showThinkingNotification(
          "Thinking of you...",
          { leftText: "Thinking", rightText: "of you" },
          2800
        );
      }, 3820);

      // End Phase 3 -> collapse back to normal cleanly together with glow
      const endTimer = setTimeout(() => {
        if (thinkingTimerRef.current) {
          clearTimeout(thinkingTimerRef.current);
          thinkingTimerRef.current = null;
        }
        setThinkingIslandPhase(null);
        setIsHeartGlowing(false);
        setThinkingOfYou(null);
      }, 6620);

      thinkingSequenceTimersRef.current = [collapseTimer, reExpandTimer, endTimer];
    },
    [clearThinkingSequence, activateHeartGlowAndBlink, showThinkingNotification]
  );

  const runHeartPingPrepareAndSequence = useCallback(
    (displayName: string, onPhase1Complete?: () => void) => {
      clearThinkingSequence();
      setIsHeartPreparing(true);
      setIsHeartGlowing(false);
      setThinkingOfYou(null);

      pillBorderGlowAnim.setValue(0);
      RNAnimated.sequence([
        RNAnimated.timing(pillBorderGlowAnim, {
          toValue: 1,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        RNAnimated.timing(pillBorderGlowAnim, {
          toValue: 0.15,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        RNAnimated.timing(pillBorderGlowAnim, {
          toValue: 1,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        RNAnimated.timing(pillBorderGlowAnim, {
          toValue: 0,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ]).start();

      heartPrepareTimerRef.current = setTimeout(() => {
        setIsHeartPreparing(false);
        onPhase1Complete?.();
        startThinkingExpandedSequence(displayName);
      }, 2400);
    },
    [clearThinkingSequence, pillBorderGlowAnim, startThinkingExpandedSequence]
  );

  const triggerHeartPing = useCallback(async () => {
    if (isHeartPreparing || thinkingIslandPhase !== null) return;

    const partnerName =
      targetUser?.nickname || targetUser?.display_name || targetUser?.username || "Partner";
    const senderName =
      (myProfile as any)?.nickname ||
      myProfile?.display_name ||
      myProfile?.username ||
      user?.user_metadata?.username ||
      myNicknameFromPartner ||
      "Someone";

    runHeartPingPrepareAndSequence(partnerName, async () => {
      if (typingChannelRef.current) {
        typingChannelRef.current.send({
          type: "broadcast",
          event: "ping",
          payload: {
            sender_id: user?.id,
            sender_name: senderName,
            text: `${senderName} is thinking of you...`,
          },
        });
      }
      const chatIdTarget = currentChatId || id;
      if (chatIdTarget && user?.id) {
        const phrase = pickHeartPingPhrase();
        await supabase.from("messages").insert({
          chat_id: chatIdTarget,
          sender_id: user.id,
          content: `${HEART_PING_PREFIX}${phrase}`,
          type: "system",
        });
      }
    });
  }, [isHeartPreparing, thinkingIslandPhase, runHeartPingPrepareAndSequence, targetUser, myProfile, user, myNicknameFromPartner, currentChatId, id]);

  const flatListRef = useRef<FlatList>(null);
  const chatBlurTargetRef = useRef<View | null>(null);
  const typingTimeoutRef = useRef<any>(null);
  const typingDebounceTimeoutRef = useRef<any>(null);
  const typingIdleTimeoutRef = useRef<any>(null);
  const groupTypersRef = useRef<Map<string, { username: string; timer: any }>>(new Map());
  const handledResponsesRef = useRef<Set<string>>(new Set());
  const lastTypingSentRef = useRef<number>(0);
  const typingChannelRef = useRef<any>(null);
  const partnerLastReadRef = useRef<string | null>(null);
  const lastMarkedIncomingTsRef = useRef<number>(0);
  const sendReadReceiptRef = useRef<((forceBroadcast?: boolean) => void) | null>(null);
  const fetchPartnerReadAtRef = useRef<(() => Promise<void>) | null>(null);
  const profileCache = useRef<Map<string, any>>(new Map());

  const applyPartnerLastReadAt = useCallback((iso?: string | null) => {
    if (!iso) return;
    const incomingTs = new Date(iso).getTime();
    if (isNaN(incomingTs) || incomingTs <= 0) return;
    const currentTs = partnerLastReadRef.current ? new Date(partnerLastReadRef.current).getTime() : 0;
    if (!isNaN(currentTs) && incomingTs < currentTs) return;
    const nextIso = isNaN(currentTs) || incomingTs > currentTs ? iso : (partnerLastReadRef.current || iso);
    partnerLastReadRef.current = nextIso;
    setTargetUser((prev: any) => {
      if (!prev) return prev;
      const prevTs = prev.last_read_at ? new Date(prev.last_read_at).getTime() : 0;
      if (prev.last_read_at === nextIso || (!isNaN(prevTs) && incomingTs < prevTs)) return prev;
      return { ...prev, last_read_at: nextIso };
    });
  }, []);
  const fileInputRef = useRef<any>(null);
  const cameraInputRef = useRef<any>(null);
  const textInputRef = useRef<TextInput>(null);
  const [photoPreview, setPhotoPreview] = useState<{ file?: File | Blob; uri?: string; base64?: string; mimeType?: string; previewUrl: string; caption: string } | null>(null);
  const [inAppCameraOpen, setInAppCameraOpen] = useState(false);
  const [photoCompressionMode, setPhotoCompressionMode] = useState<"fast" | "original">("fast");
  const [pdfViewerUrl, setPdfViewerUrl] = useState<string | null>(null);
  const [pdfViewerTitle, setPdfViewerTitle] = useState<string>("Document");

  useEffect(() => {
    if (replyingTo || editingMsgId) {
      const timer = setTimeout(() => {
        textInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [replyingTo, editingMsgId]);

  useEffect(() => {
    if (isGlassKeyboardOpen && !isFeatureEnabled("glass_keyboard", myProfile, publicFeatures)) {
      setIsGlassKeyboardOpen(false);
    }
  }, [isGlassKeyboardOpen, myProfile, publicFeatures]);

  useEffect(() => {
    if (isGlassKeyboardOpen) {
      const timer = setTimeout(() => {
        flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isGlassKeyboardOpen]);

  const [nativeKbBottom, setNativeKbBottom] = useState(0);
  const [kbTop, setKbTop] = useState<number | null>(null);
  const baseIH = useRef(0);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [kbDebugText, setKbDebugText] = useState<string | null>(null);
  const [visualViewportHeight, setVisualViewportHeight] = useState<number | null>(null);
  const [composerHeight, setComposerHeight] = useState(20);
  const baselineWindowHeightRef = useRef<number>(Dimensions.get("window").height);

  useEffect(() => {
    if (!inputText) {
      setComposerHeight(20);
    }
  }, [inputText]);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const kbHeight = e.endCoordinates?.height || 0;
      const currentWinHeight = Dimensions.get("window").height;
      const windowShrink = Math.max(0, baselineWindowHeightRef.current - currentWinHeight);
      // On Android 11+ / Edge-to-Edge, adjustResize does not shrink window height; offset bottom manually
      const neededBottom = windowShrink > kbHeight * 0.5 ? 0 : kbHeight;
      setIsKeyboardOpen(true);
      setNativeKbBottom(neededBottom);
      setTimeout(() => {
        flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
      }, 60);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      baselineWindowHeightRef.current = Dimensions.get("window").height;
      setIsKeyboardOpen(false);
      setNativeKbBottom(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;

    const resetScroll = () => {
      if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0 || document.body.scrollTop !== 0) {
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }
    };

    if (isDesktop) return;

    const kbDebugEnabled = new URLSearchParams(window.location.search).get("kbdebug") === "1";
    const vk = (navigator as any).virtualKeyboard;
    const vv = window.visualViewport;
    if (vk) vk.overlaysContent = true;

    const timers = new Set<number>();
    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };

    const measure = () => {
      resetScroll();
      const ih = window.innerHeight;
      const vkH = Math.round(vk?.boundingRect?.height ?? 0);
      const vvH = vv ? Math.round(vv.height) : ih;
      const vvTop = vv ? Math.round(vv.offsetTop) : 0;
      const vvShrink = vv ? Math.round(ih - (vv.height + vv.offsetTop)) : 0;

      // Only trust the baseline while no keyboard signal is present
      if (vkH < 80 && vvShrink < 80 && (baseIH.current === 0 || ih >= baseIH.current - 5)) {
        baseIH.current = ih;
      }
      const base = baseIH.current || ih;
      const kb = Math.max(vkH, vvShrink, base - ih); // each is 0 when it fails
      const nextKbTop = kb > 80 ? Math.max(120, base - kb) : null;

      setKbTop(nextKbTop);
      setIsKeyboardOpen(nextKbTop !== null);

      if (nextKbTop !== null) {
        schedule(() => {
          flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
        }, 80);
      }

      if (kbDebugEnabled) {
        const isFs = !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
        setKbDebugText(
          `ih=${Math.round(ih)} vv=${vvH}+${vvTop} rh=${vkH} base=${Math.round(base)} kb=${Math.round(kb)} kbTop=${nextKbTop ?? "null"} fs=${isFs ? 1 : 0}`
        );
      }
    };

    const kick = () => {
      measure();
      schedule(measure, 120);
      schedule(measure, 350);
    };
    const onFs = () => {
      baseIH.current = 0;
      schedule(kick, 400);
    };

    vk?.addEventListener("geometrychange", kick);
    vv?.addEventListener("resize", kick);
    vv?.addEventListener("scroll", kick);
    window.addEventListener("resize", kick);
    document.addEventListener("focusin", kick);
    document.addEventListener("focusout", kick);
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("webkitfullscreenchange", onFs);
    kick();

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      vk?.removeEventListener("geometrychange", kick);
      vv?.removeEventListener("resize", kick);
      vv?.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      document.removeEventListener("focusin", kick);
      document.removeEventListener("focusout", kick);
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("webkitfullscreenchange", onFs);
      try {
        if (vk) vk.overlaysContent = false;
      } catch {}
    };
  }, [isDesktop]);

  // Close font picker tray when clicking / tapping anywhere outside on Web
  useEffect(() => {
    if (!fontPickerOpen || Platform.OS !== "web" || typeof document === "undefined") return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("#font-picker-tray") || target.closest("#font-picker-trigger")) {
        return;
      }
      setFontPickerOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [fontPickerOpen]);

  // Smart fullscreen entry & re-entry after OS file picker/camera (STRICTLY MOBILE ONLY, never PC)
  useEffect(() => {
    if (
      Platform.OS !== "web" ||
      typeof document === "undefined" ||
      typeof window === "undefined" ||
      isDesktop ||
      !isStrictMobileDevice() ||
      !canRequestFullscreen()
    ) {
      return;
    }

    let tapArmed = false;
    let remainingAttempts = 0;
    let lastAttemptAt = 0;

    const disarmRestoreOnTap = () => {
      if (!tapArmed) return;
      tapArmed = false;
      remainingAttempts = 0;
      window.removeEventListener("pointerup", handleRestoreTap, true);
      window.removeEventListener("click", handleRestoreTap, true);
    };

    const handleRestoreTap = () => {
      if (isDesktop || !isStrictMobileDevice() || wasFullscreenManuallyExited()) {
        disarmRestoreOnTap();
        return;
      }
      if (isFullscreenActive()) {
        disarmRestoreOnTap();
        return;
      }
      const now = Date.now();
      if (now - lastAttemptAt < 120) return;
      lastAttemptAt = now;
      remainingAttempts -= 1;
      tryRestoreFullscreenOnMobile();
      if (remainingAttempts <= 0) {
        disarmRestoreOnTap();
      }
    };

    const armRestoreOnTap = () => {
      if (isDesktop || !isStrictMobileDevice() || wasFullscreenManuallyExited()) return;
      if (isFullscreenActive()) return;
      remainingAttempts = 3;
      if (tapArmed) return;
      tapArmed = true;
      window.addEventListener("pointerup", handleRestoreTap, true);
      window.addEventListener("click", handleRestoreTap, true);
    };

    const attemptBestEffortRestore = () => {
      if (isDesktop || !isStrictMobileDevice() || wasFullscreenManuallyExited()) return;
      if (!isFullscreenActive()) {
        tryRestoreFullscreenOnMobile();
        armRestoreOnTap();
      }
    };

    const handleFsChange = () => {
      if (isFullscreenActive()) {
        disarmRestoreOnTap();
      } else {
        armRestoreOnTap();
      }
    };

    const handleWindowReturn = () => {
      if (document.visibilityState === "hidden") return;
      attemptBestEffortRestore();
    };

    const handlePickerCancel = () => {
      attemptBestEffortRestore();
    };

    // Initial best-effort entry + tap arm when entering a chat on mobile
    attemptBestEffortRestore();

    document.addEventListener("fullscreenchange", handleFsChange);
    document.addEventListener("webkitfullscreenchange", handleFsChange);
    window.addEventListener("focus", handleWindowReturn);
    document.addEventListener("visibilitychange", handleWindowReturn);

    const fileEl = fileInputRef.current as HTMLInputElement | null;
    const camEl = cameraInputRef.current as HTMLInputElement | null;
    fileEl?.addEventListener?.("cancel", handlePickerCancel);
    camEl?.addEventListener?.("cancel", handlePickerCancel);

    return () => {
      disarmRestoreOnTap();
      document.removeEventListener("fullscreenchange", handleFsChange);
      document.removeEventListener("webkitfullscreenchange", handleFsChange);
      window.removeEventListener("focus", handleWindowReturn);
      document.removeEventListener("visibilitychange", handleWindowReturn);
      fileEl?.removeEventListener?.("cancel", handlePickerCancel);
      camEl?.removeEventListener?.("cancel", handlePickerCancel);
    };
  }, [isDesktop]);

  // Listen for context menu resolution requests from AlaContextMenu
  // Sleepy Bye "one more thing..." real-time notes (strictly 1 message + 1 reply per block)
  const [sleepyByeNotes, setSleepyByeNotes] = useState<SleepyByeNotesState>({
    firstNote: null,
    replyNote: null,
  });
  const [sleepyPartnerTypingName, setSleepyPartnerTypingName] = useState<string | null>(null);
  const [sleepyPartnerTypingMode, setSleepyPartnerTypingMode] = useState<"first" | "reply" | null>(null);
  const [sleepyAuroraPulseKey, setSleepyAuroraPulseKey] = useState(0);
  const sleepyTypingTimeoutRef = useRef<any>(null);
  const sleepyByeNotesRef = useRef<SleepyByeNotesState>({ firstNote: null, replyNote: null });
  sleepyByeNotesRef.current = sleepyByeNotes;

  const sleepyBlockKey = useMemo(() => {
    if (!chatBlockedUntil) return "";
    const ts = new Date(chatBlockedUntil).getTime();
    return Number.isFinite(ts) ? String(Math.floor(ts / 60000)) : "";
  }, [chatBlockedUntil]);

  const myDisplayName =
    myProfile?.display_name ||
    myProfile?.username ||
    user?.user_metadata?.username ||
    user?.user_metadata?.name ||
    "Me";

  useEffect(() => {
    const chatIdStr = Array.isArray(id) ? id[0] : String(id || "");
    if (!chatIdStr || !sleepyBlockKey) {
      setSleepyByeNotes({ firstNote: null, replyNote: null });
      return;
    }
    let active = true;
    let cloudLoaded = false;
    const settingKey = `sleepy_bye_notes_${chatIdStr}_${sleepyBlockKey}`;
    const cacheKey = `@${settingKey}`;

    AsyncStorage.getItem(cacheKey)
      .then((raw) => {
        if (!active || cloudLoaded || !raw) return;
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") {
            setSleepyByeNotes({
              firstNote: parsed.firstNote || null,
              replyNote: parsed.replyNote || null,
            });
          }
        } catch {}
      })
      .catch(() => {});

    const fetchNotes = async () => {
      try {
        const { data, error } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", settingKey)
          .maybeSingle();
        if (!active || error) return;
        cloudLoaded = true;
        if (data?.value && typeof data.value === "object") {
          const v = data.value as SleepyByeNotesState;
          const next: SleepyByeNotesState = {
            firstNote: v.firstNote || null,
            replyNote: v.replyNote || null,
          };
          sleepyByeNotesRef.current = next;
          setSleepyByeNotes(next);
          AsyncStorage.setItem(cacheKey, JSON.stringify(next)).catch(() => {});
        }
      } catch {}
    };

    fetchNotes();

    if (Platform.OS === "web" && typeof window !== "undefined") {
      const onFocus = () => fetchNotes();
      const onVis = () => {
        if (typeof document !== "undefined" && document.visibilityState === "visible") {
          fetchNotes();
        }
      };
      window.addEventListener("focus", onFocus);
      document.addEventListener("visibilitychange", onVis);
      return () => {
        active = false;
        window.removeEventListener("focus", onFocus);
        document.removeEventListener("visibilitychange", onVis);
      };
    }

    return () => {
      active = false;
    };
  }, [id, sleepyBlockKey]);

  const handleSleepyByeNoteTyping = useCallback(
    (isTyping: boolean, mode: "first" | "reply") => {
      if (!user?.id || !typingChannelRef.current) return;
      try {
        typingChannelRef.current.send({
          type: "broadcast",
          event: "sleepy_bye_typing",
          payload: {
            sender_id: user.id,
            senderName: myDisplayName,
            isTyping,
            mode,
            blockKey: sleepyBlockKey,
          },
        });
      } catch {}
    },
    [user?.id, myDisplayName, sleepyBlockKey]
  );

  const handleSendSleepyByeNote = useCallback(
    async (text: string, mode: "first" | "reply", replyTarget?: SleepyByeNote | null) => {
      const chatIdStr = Array.isArray(id) ? id[0] : String(id || "");
      const clean = text.trim();
      if (!clean || !chatIdStr || !user?.id) return;

      const cur = sleepyByeNotesRef.current;
      if (mode === "first" && cur.firstNote) return;
      if (mode === "reply" && (cur.replyNote || !cur.firstNote || cur.firstNote.senderId === user.id)) return;

      // 1. Persist as a real message so it shows up in chat history after the block lifts
      let insertedId: string | undefined;
      let createdAt = new Date().toISOString();
      try {
        const { data: inserted, error: insertErr } = await supabase
          .from("messages")
          .insert({
            chat_id: chatIdStr,
            sender_id: user.id,
            content: clean,
            type: "text",
            reply_to_id: mode === "reply" && replyTarget?.msgId ? replyTarget.msgId : null,
            reply_to_content: mode === "reply" && replyTarget?.text ? replyTarget.text : null,
            reply_to_sender: mode === "reply" && replyTarget?.senderName ? replyTarget.senderName : null,
          })
          .select("id, created_at")
          .single();
        if (!insertErr && inserted) {
          insertedId = inserted.id;
          if (inserted.created_at) createdAt = inserted.created_at;
        }
      } catch (err) {
        console.warn("Sleepy bye message insert failed:", err);
      }

      const note: SleepyByeNote = {
        senderId: user.id,
        senderName: myDisplayName,
        text: clean,
        createdAt,
        msgId: insertedId,
      };

      const next: SleepyByeNotesState =
        mode === "first"
          ? { firstNote: note, replyNote: cur.replyNote }
          : { firstNote: cur.firstNote, replyNote: note };

      sleepyByeNotesRef.current = next;
      setSleepyByeNotes(next);

      if (sleepyBlockKey) {
        const settingKey = `sleepy_bye_notes_${chatIdStr}_${sleepyBlockKey}`;
        AsyncStorage.setItem(`@${settingKey}`, JSON.stringify(next)).catch(() => {});
        try {
          await supabase
            .from("app_settings")
            .upsert(
              { key: settingKey, value: next, updated_at: new Date().toISOString() },
              { onConflict: "key" }
            );
        } catch (err) {
          console.warn("Sleepy bye note persist failed:", err);
        }
      }

      if (typingChannelRef.current) {
        try {
          typingChannelRef.current.send({
            type: "broadcast",
            event: "sleepy_bye_note",
            payload: {
              sender_id: user.id,
              mode,
              note,
              blockKey: sleepyBlockKey,
            },
          });
        } catch {}
      }
    },
    [id, user?.id, myDisplayName, sleepyBlockKey]
  );

  // Message Reactions State (synced via app_settings + Realtime broadcast)
  const [reactionsMap, setReactionsMap] = useState<Record<string, Record<string, string>>>({});
  const reactionsMapRef = useRef<Record<string, Record<string, string>>>({});
  reactionsMapRef.current = reactionsMap;

  useEffect(() => {
    if (!id) return;
    let active = true;
    let cloudLoaded = false;
    const cacheKey = `chat_${id}_reactions`;
    const chatIdStr = Array.isArray(id) ? id[0] : String(id);

    AsyncStorage.getItem(cacheKey)
      .then((raw) => {
        if (!active || cloudLoaded || !raw) return;
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") setReactionsMap(parsed);
        } catch {}
      })
      .catch(() => {});

    const fetchCloudReactions = async () => {
      if (!chatIdStr) return;
      try {
        const { data, error } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", `reactions_chat_${chatIdStr}`)
          .maybeSingle();
        if (!active) return;
        if (error) {
          console.warn("Reactions fetch failed:", error.message);
          return;
        }
        cloudLoaded = true;
        if (data?.value && typeof data.value === "object") {
          const next = data.value as Record<string, Record<string, string>>;
          reactionsMapRef.current = next;
          setReactionsMap({ ...next });
          AsyncStorage.setItem(cacheKey, JSON.stringify(next)).catch(() => {});
        }
      } catch (err) {
        console.warn("Reactions fetch error:", err);
      }
    };

    fetchCloudReactions();

    if (Platform.OS === "web" && typeof window !== "undefined") {
      const onFocus = () => fetchCloudReactions();
      const onVis = () => {
        if (typeof document !== "undefined" && document.visibilityState === "visible") {
          fetchCloudReactions();
        }
      };
      window.addEventListener("focus", onFocus);
      document.addEventListener("visibilitychange", onVis);
      return () => {
        active = false;
        window.removeEventListener("focus", onFocus);
        document.removeEventListener("visibilitychange", onVis);
      };
    }

    return () => {
      active = false;
    };
  }, [id]);

  const handleReactToMessage = useCallback(
    async (msgId: string, emoji: string) => {
      const chatIdStr = Array.isArray(id) ? id[0] : String(id || "");
      if (!msgId || !chatIdStr || !user?.id) return;
      const prevMap = reactionsMapRef.current;
      const prevForMsg = { ...(prevMap[msgId] || {}) };
      const currentEmoji = prevForMsg[user.id] || "";
      const nextEmoji = currentEmoji === emoji ? "" : emoji;

      if (nextEmoji) {
        prevForMsg[user.id] = nextEmoji;
      } else {
        delete prevForMsg[user.id];
      }

      const nextMap: Record<string, Record<string, string>> = { ...prevMap };
      if (Object.keys(prevForMsg).length > 0) {
        nextMap[msgId] = prevForMsg;
      } else {
        delete nextMap[msgId];
      }

      reactionsMapRef.current = nextMap;
      setReactionsMap(nextMap);
      AsyncStorage.setItem(`chat_${chatIdStr}_reactions`, JSON.stringify(nextMap)).catch(() => {});

      if (typingChannelRef.current) {
        try {
          typingChannelRef.current.send({
            type: "broadcast",
            event: "reaction_sync",
            payload: { msgId, userId: user.id, emoji: nextEmoji, sender_id: user.id },
          });
        } catch {}
      }

      // Fetch latest cloud row first and merge ONLY this user's reaction on this message
      // so concurrent reactions from partner on another device never overwrite each other.
      try {
        const key = `reactions_chat_${chatIdStr}`;
        const { data: latestRow } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", key)
          .maybeSingle();

        const merged: Record<string, Record<string, string>> =
          latestRow?.value && typeof latestRow.value === "object"
            ? { ...(latestRow.value as Record<string, Record<string, string>>) }
            : {};
        const mergedForMsg = { ...(merged[msgId] || {}) };
        if (nextEmoji) {
          mergedForMsg[user.id] = nextEmoji;
        } else {
          delete mergedForMsg[user.id];
        }
        if (Object.keys(mergedForMsg).length > 0) {
          merged[msgId] = mergedForMsg;
        } else {
          delete merged[msgId];
        }

        const { error: upsertErr } = await supabase
          .from("app_settings")
          .upsert(
            { key, value: merged, updated_at: new Date().toISOString() },
            { onConflict: "key" }
          );

        if (upsertErr) {
          console.warn("Reaction persist failed:", upsertErr.message);
        } else {
          reactionsMapRef.current = merged;
          setReactionsMap({ ...merged });
          AsyncStorage.setItem(`chat_${chatIdStr}_reactions`, JSON.stringify(merged)).catch(() => {});
        }
      } catch (err) {
        console.warn("Reaction persist failed:", err);
      }
    },
    [id, user?.id]
  );

  // Listen for context menu resolution & reaction requests from AlaContextMenu
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;

    const handleResolveMsg = (e: any) => {
      const { x, y, msgId, rect } = e.detail || {};
      if (!msgId) return;
      const targetMsg = messages.find((m) => m.id === msgId || m.client_id === msgId);
      if (targetMsg) {
        const myRx = user?.id ? reactionsMapRef.current[targetMsg.id]?.[user.id] || "" : "";
        window.dispatchEvent(
          new CustomEvent("open_ala_context_menu", {
            detail: { x, y, type: "message", item: targetMsg, isGroup, rect, myReaction: myRx },
          })
        );
      }
    };

    const handleReactEvent = (e: any) => {
      const { msgId, emoji } = e.detail || {};
      if (msgId && emoji) handleReactToMessage(msgId, emoji);
    };

    window.addEventListener("resolve_and_open_msg_context_menu" as any, handleResolveMsg);
    window.addEventListener("ala_message_react" as any, handleReactEvent);
    return () => {
      window.removeEventListener("resolve_and_open_msg_context_menu" as any, handleResolveMsg);
      window.removeEventListener("ala_message_react" as any, handleReactEvent);
    };
  }, [messages, isGroup, user?.id, handleReactToMessage]);

  const formatMsg = useCallback((msg: any): Message => {
    const rawTs = msg.created_at ? new Date(msg.created_at).getTime() : Date.now();
    const ts = isNaN(rawTs) ? Date.now() : rawTs;
    const dateObj = new Date(ts);
    const timeStr = isNaN(dateObj.getTime()) ? "" : dateObj.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const contentText = typeof msg.content === "string" ? msg.content : (msg.content ? JSON.stringify(msg.content) : "");
    const replyContentText = typeof msg.reply_to_content === "string" ? msg.reply_to_content : (msg.reply_to_content ? JSON.stringify(msg.reply_to_content) : null);

    return {
      id: msg.id || `msg-${Math.random()}`,
      sender: msg.profiles?.username || "Unknown",
      sender_id: msg.sender_id || "",
      text: contentText,
      type: msg.type || "text",
      created_at: msg.created_at || new Date().toISOString(),
      created_at_ts: ts,
      time: timeStr,
      avatar: msg.profiles?.avatar_url || null,
      isMe: msg.sender_id === user?.id,
      reply_to_id: msg.reply_to_id || null,
      reply_to_content: replyContentText,
      reply_to_sender: msg.reply_to_sender || null,
      custom_font: msg.custom_font,
    };
  }, [user?.id]);

  // Effect to scroll to target message once gap messages are loaded into state
  useEffect(() => {
    if (pendingScrollTargetRef.current) {
      const targetId = pendingScrollTargetRef.current;
      const idx = messages.findIndex(m => m.id === targetId);
      if (idx !== -1) {
        pendingScrollTargetRef.current = null;
        setTimeout(() => {
          try {
            flatListRef.current?.scrollToIndex({
              index: idx,
              animated: true,
              viewPosition: 0.5,
            });
          } catch (e) {
            setTimeout(() => {
              flatListRef.current?.scrollToIndex({
                index: idx,
                animated: true,
                viewPosition: 0.5,
              });
            }, 120);
          }
        }, 60);
      }
    }
  }, [messages]);

  const scrollToAndHighlightMessage = useCallback(async (targetMsgId: string) => {
    if (!targetMsgId) return;

    let targetIndex = messages.findIndex(m => m.id === targetMsgId);

    // If message is not yet loaded in memory (e.g. it's further up in chat history)
    if (targetIndex === -1 && id) {
      try {
        const { data: targetMsg } = await supabase
          .from("messages")
          .select("id, content, type, created_at, sender_id, reply_to_id, reply_to_content, reply_to_sender, custom_font, profiles(username, avatar_url)")
          .eq("id", targetMsgId)
          .single();

        if (targetMsg?.created_at) {
          const oldest = messages[messages.length - 1];
          const oldestTime = oldest ? oldest.created_at : new Date().toISOString();

          // Fetch all gap messages between current oldest loaded message and target message
          const { data: gapMessages } = await supabase
            .from("messages")
            .select("id, content, type, created_at, sender_id, reply_to_id, reply_to_content, reply_to_sender, custom_font, profiles(username, avatar_url)")
            .eq("chat_id", id)
            .lt("created_at", oldestTime)
            .gte("created_at", targetMsg.created_at)
            .order("created_at", { ascending: false });

          // Also fetch 15 older messages past the target message for scroll context
          const { data: extraOlder } = await supabase
            .from("messages")
            .select("id, content, type, created_at, sender_id, reply_to_id, reply_to_content, reply_to_sender, custom_font, profiles(username, avatar_url)")
            .eq("chat_id", id)
            .lt("created_at", targetMsg.created_at)
            .order("created_at", { ascending: false })
            .limit(15);

          // Always include targetMsg itself in case timestamp precision differs
          const rawCombined = [...(gapMessages || []), targetMsg, ...(extraOlder || [])];
          const seenIds = new Set<string>();
          const allFetched = rawCombined.filter((r: any) => {
            if (!r?.id || seenIds.has(r.id)) return false;
            if (
              r.type === "deleted" ||
              r.type === "alert" ||
              r.type === "msg_edit" ||
              r.type === "wallpaper_deck" ||
              r.type === "chat_avatar"
            ) return false;
            seenIds.add(r.id);
            return true;
          });
          if (allFetched.length > 0) {
            const formatted = allFetched.map(formatMsg);
            pendingScrollTargetRef.current = targetMsgId;
            setMessages(prev => {
              const existingIds = new Set(prev.map(m => m.id));
              const additions = formatted.filter(m => !existingIds.has(m.id));
              return [...prev, ...additions].sort((a, b) => (b.created_at_ts || 0) - (a.created_at_ts || 0));
            });
          }
        }
      } catch (err) {
        console.warn("Error fetching older messages for scroll target:", err);
      }
    }

    // Set highlight state
    setHighlightedMsgId(targetMsgId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedMsgId(null);
    }, 2500);

    // Scroll to the index if already in memory
    if (targetIndex !== -1 && flatListRef.current) {
      try {
        flatListRef.current.scrollToIndex({
          index: targetIndex,
          animated: true,
          viewPosition: 0.5,
        });
      } catch (e) {
        setTimeout(() => {
          flatListRef.current?.scrollToIndex({
            index: targetIndex,
            animated: true,
            viewPosition: 0.5,
          });
        }, 120);
      }
    }
  }, [messages, id, formatMsg]);

  // Jump straight to a message when opened from sitewide home search
  const handledJumpIdRef = useRef<string | null>(null);
  useEffect(() => {
    const target = typeof jumpToMsgId === "string" ? jumpToMsgId : Array.isArray(jumpToMsgId) ? jumpToMsgId[0] : "";
    if (!target || handledJumpIdRef.current === target || messages.length === 0) return;
    handledJumpIdRef.current = target;
    setTimeout(() => {
      scrollToAndHighlightMessage(target);
    }, 180);
  }, [jumpToMsgId, messages.length, scrollToAndHighlightMessage]);

  const handleSearchChange = useCallback((text: string) => {
    setSearchQuery(text);
    const q = text.trim().toLowerCase();
    const reqId = ++searchReqIdRef.current;

    if (searchDebounceTimer.current) {
      clearTimeout(searchDebounceTimer.current);
    }

    if (!q) {
      setIsSearchingDb(false);
      setSearchMatches([]);
      setCurrentMatchIdx(0);
      return;
    }

    // 1. Instant local search across loaded messages
    const local = messages
      .filter(m => m.type !== "deleted" && m.type !== "system" && m.type !== "alert" && m.text && m.text.toLowerCase().includes(q))
      .map(m => ({ id: m.id, text: m.text, created_at: m.created_at }));

    setSearchMatches(local);
    setCurrentMatchIdx(0);

    if (local.length > 0) {
      scrollToAndHighlightMessage(local[0].id);
    }

    if (!id) {
      setIsSearchingDb(false);
      return;
    }

    // 2. Query Supabase database across the ENTIRE conversation history
    const safeQ = q.replace(/[\\%_]/g, "\\$&");
    setIsSearchingDb(true);
    searchDebounceTimer.current = setTimeout(async () => {
      try {
        const { data, error } = await supabase
          .from("messages")
          .select("id, content, created_at, type")
          .eq("chat_id", id)
          .ilike("content", `%${safeQ}%`)
          .order("created_at", { ascending: false })
          .limit(120);

        if (reqId !== searchReqIdRef.current) return;

        if (error) {
          console.warn("Search query failed:", error.message);
          return;
        }

        if (data) {
          const dbMatches = data
            .filter(
              (d: any) =>
                d.type !== "system" &&
                d.type !== "alert" &&
                d.type !== "deleted" &&
                d.type !== "msg_edit" &&
                d.type !== "wallpaper_deck" &&
                d.type !== "chat_avatar" &&
                d.content
            )
            .map((d: any) => ({
              id: d.id,
              text: typeof d.content === "string" ? d.content : JSON.stringify(d.content || ""),
              created_at: d.created_at,
            }));

          const seen = new Set<string>();
          const merged: { id: string; text: string; created_at?: string }[] = [];
          for (const item of dbMatches) {
            if (!seen.has(item.id)) {
              seen.add(item.id);
              merged.push(item);
            }
          }
          setSearchMatches(merged);
          setCurrentMatchIdx(0);
          if (merged.length > 0) {
            scrollToAndHighlightMessage(merged[0].id);
          }
        }
      } catch (err) {
        console.warn("Search query error:", err);
      } finally {
        if (reqId === searchReqIdRef.current) {
          setIsSearchingDb(false);
        }
      }
    }, 220);
  }, [messages, id, scrollToAndHighlightMessage]);

  const handleNextMatch = useCallback(() => {
    if (searchMatches.length === 0) return;
    const next = currentMatchIdx < searchMatches.length - 1 ? currentMatchIdx + 1 : 0;
    setCurrentMatchIdx(next);
    scrollToAndHighlightMessage(searchMatches[next].id);
  }, [searchMatches, currentMatchIdx, scrollToAndHighlightMessage]);

  const handlePrevMatch = useCallback(() => {
    if (searchMatches.length === 0) return;
    const prev = currentMatchIdx > 0 ? currentMatchIdx - 1 : searchMatches.length - 1;
    setCurrentMatchIdx(prev);
    scrollToAndHighlightMessage(searchMatches[prev].id);
  }, [searchMatches, currentMatchIdx, scrollToAndHighlightMessage]);

  // Browser Tab Title: dynamic base title & unread counter
  useEffect(() => {
    const displayName = targetUser?.nickname || (name as string) || targetUser?.username || "Chat";
    tabTitleManager.setBaseTitle(`${displayName} • Alatext`);
    return () => {
      tabTitleManager.setBaseTitle("Alatext");
      tabTitleManager.clearUnread();
    };
  }, [targetUser?.nickname, targetUser?.username, name]);

  // Check if current 1-on-1 chat matches an active couple anniversary pairing
  const checkAnniversaryPairing = useCallback(async (currentPairings?: any[]) => {
    if (!user?.id || !targetUser?.id || isGroup) {
      setAnniversaryPairing(null);
      return;
    }

    let pairings = currentPairings;
    if (!pairings) {
      try {
        const { data } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", "anniversary_pairings")
          .maybeSingle();
        if (data?.value && Array.isArray(data.value)) {
          pairings = data.value;
        }
      } catch {}
    }

    if (!pairings || !Array.isArray(pairings)) {
      setAnniversaryPairing(null);
      return;
    }

    // Must strictly match either sender or recipient in this 1-on-1 private chat
    const match = pairings.find(
      (p: any) =>
        p.active !== false &&
        ((p.sender_id === user.id && p.recipient_id === targetUser.id) ||
         (p.sender_id === targetUser.id && p.recipient_id === user.id))
    );

    if (match) {
      setAnniversaryPairing(match);
      const isUnlocked = match.is_unlocked || new Date(match.unlock_at).getTime() <= Date.now();
      setIsAnniversaryUnlocked(isUnlocked);

      // Check if recipient has drafted a reply letter
      try {
        const { data: replyData } = await supabase
          .from("app_settings")
          .select("value")
          .eq("key", "anniversary_reply_letter")
          .maybeSingle();
        setHasReplyLetter(Boolean(replyData?.value?.salutation));
      } catch {}
    } else {
      setAnniversaryPairing(null);
      setHasReplyLetter(false);
    }
  }, [user?.id, targetUser?.id, isGroup]);

  useEffect(() => {
    if (targetUser?.id && !isGroup) {
      checkAnniversaryPairing();
    } else {
      setAnniversaryPairing(null);
    }
  }, [targetUser?.id, isGroup, checkAnniversaryPairing]);

  useEffect(() => {
    if (!anniversaryPairing) return;

    const updateTimer = () => {
      const isUnlocked = anniversaryPairing.is_unlocked || new Date(anniversaryPairing.unlock_at).getTime() <= Date.now();
      setIsAnniversaryUnlocked(isUnlocked);

      if (isUnlocked) {
        setAnniversaryCountdown("");
        return;
      }

      const diff = Math.max(0, new Date(anniversaryPairing.unlock_at).getTime() - Date.now());
      const hours = Math.floor(diff / (1000 * 3600));
      const mins = Math.floor((diff % (1000 * 3600)) / (1000 * 60));
      const secs = Math.floor((diff % (1000 * 60)) / 1000);

      const pad = (n: number) => String(n).padStart(2, "0");
      setAnniversaryCountdown(`${pad(hours)}:${pad(mins)}:${pad(secs)}`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [anniversaryPairing]);

  useEffect(() => {
    if (!id || !user) return;
    setMessages([]); setHasMore(true); setEditingMsgId(null); setReplyingTo(null);
    setTargetUser(null); setGroupChatData(null); setIsGroup(false); setGroupMemberCount(0);
    setChatSettings(null); setPinnedMessage(null); setMyNicknameFromPartner(null);
    setLoveGlowActive(false); setFloatingHeartsActive(false);
    profileCache.current.clear();

    const sessionToken = `${id}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    const init = async () => {
      let initialSettings: any = {};
      try {
        const cachedSettings = await AsyncStorage.getItem(`chat_${id}_settings`);
        if (cachedSettings) {
          initialSettings = JSON.parse(cachedSettings);
          setChatSettings(initialSettings);
        }
      } catch (e) {}

      const { data: prof } = await supabase.from("profiles").select("*").eq("id", user.id).single();
      if (prof) setMyProfile(prof);
      const { data: st } = await supabase.from("app_settings").select("value").eq("key", "public_features").single();
      if (st?.value && Array.isArray(st.value)) setPublicFeatures(st.value);

      const { data: mySettings } = await supabase.from("chat_participants").select("*").eq("chat_id", id).eq("user_id", user.id).single();
      const mergedSettings = { ...initialSettings, ...(mySettings || {}) };
      const validBubbleShapes = ["round", "soft", "sharp"];
      const appSettingsBubbleShape = mySettings?.app_settings?.bubble_shape;
      if (validBubbleShapes.includes(appSettingsBubbleShape)) {
        mergedSettings.bubble_shape = appSettingsBubbleShape;
      } else if (validBubbleShapes.includes(mySettings?.bubble_shape)) {
        mergedSettings.bubble_shape = mySettings.bubble_shape;
      } else if (validBubbleShapes.includes(initialSettings?.bubble_shape)) {
        mergedSettings.bubble_shape = initialSettings.bubble_shape;
      }

      if (!mySettings?.send_button_emoji && initialSettings?.send_button_emoji) {
        mergedSettings.send_button_emoji = initialSettings.send_button_emoji;
      }

      if (mySettings?.custom_avatar_url) {
        setChatAvatars(prev => ({ ...prev, [user.id]: mySettings.custom_avatar_url }));
      }

      // Check partner's settings as fallback if wallpaper isn't in mySettings
      let fallbackWallpaperUrl = mySettings?.wallpaper_url || initialSettings?.wallpaper_url;
      let partnerPartData: any = null;
      if (!fallbackWallpaperUrl) {
        const { data: partnerPart } = await supabase.from("chat_participants").select("wallpaper_url, wallpaper_dim, wallpaper_blur, wallpaper_zoom, wallpaper_deck, custom_avatar_url").eq("chat_id", id).neq("user_id", user.id).limit(1).maybeSingle();
        partnerPartData = partnerPart;
        if (partnerPart?.wallpaper_url) {
          fallbackWallpaperUrl = partnerPart.wallpaper_url;
          if (mergedSettings.wallpaper_url === undefined) {
            mergedSettings.wallpaper_url = partnerPart.wallpaper_url;
            mergedSettings.wallpaper_dim = partnerPart.wallpaper_dim || 0;
            mergedSettings.wallpaper_blur = partnerPart.wallpaper_blur || 0;
            mergedSettings.wallpaper_zoom = partnerPart.wallpaper_zoom || 1;
          }
        }
      }

      // Load or initialize Wallpaper Deck
      let loadedDeck: WallpaperDeckConfig | null = await loadDeckFromLocal(id as string);
      let cloudDeck: WallpaperDeckConfig | null = null;
      if (mySettings?.wallpaper_deck) {
        cloudDeck = normalizeDeck(mySettings.wallpaper_deck, fallbackWallpaperUrl, user.id);
      } else if (partnerPartData?.wallpaper_deck) {
        cloudDeck = normalizeDeck(partnerPartData.wallpaper_deck, fallbackWallpaperUrl, user.id);
      }
      // If we don't have either a local deck or a cloud deck from participants, do a cloud fetch
      if (!cloudDeck && !loadedDeck) {
        cloudDeck = await fetchDeckFromCloud(id as string, user.id);
      }
      loadedDeck = mergeDecks(loadedDeck, cloudDeck, fallbackWallpaperUrl, user.id);
      saveDeckToLocal(id as string, loadedDeck);

      // 1. Session Auto-Rotate (if explicitly enabled)
      if (loadedDeck.autoRotateEnabled) {
        const nextSlot = getNextRotatedSlot(loadedDeck);
        if (nextSlot && nextSlot.id !== loadedDeck.activeSlotId) {
          loadedDeck = {
            ...loadedDeck,
            activeSlotId: nextSlot.id,
            updatedAt: Date.now(),
            updatedBy: user.id,
          };
          saveDeckToLocal(id as string, loadedDeck);
          persistDeckToCloud(id as string, user.id, loadedDeck);
          broadcastDeckUpdate(id as string, user.id, loadedDeck);
        }
      }

      setWallpaperDeck(loadedDeck);
      wallpaperDeckRef.current = loadedDeck;
      const activeSlot = getActiveSlot(loadedDeck);
      if (activeSlot) {
        mergedSettings.wallpaper_url = activeSlot.url || null;
        mergedSettings.wallpaper_dim = activeSlot.dim || 0;
        mergedSettings.wallpaper_blur = activeSlot.blur || 0;
        mergedSettings.wallpaper_zoom = activeSlot.zoom || 1;
        if (loadedDeck.autoMatchBubbles !== false && !mergedSettings.personal_color_override) {
          const colors = getSmartBubbleColors(activeSlot);
          mergedSettings.bubble_color_sent = colors.sent;
          mergedSettings.bubble_color_received = colors.received;
          if (activeSlot.url) {
            resolveSmartBubbleColors(activeSlot).then((dyn) => {
              setChatSettings((prev: any) => {
                if (!prev || prev.personal_color_override) return prev;
                if (prev.bubble_color_sent === dyn.sent && prev.bubble_color_received === dyn.received) return prev;
                const updated = { ...prev, bubble_color_sent: dyn.sent, bubble_color_received: dyn.received };
                AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(updated)).catch(() => {});
                return updated;
              });
            });
          }
        }
      }

      // Restore persisted sticker size & bubble scale (personal or newer partner-synced shared setting)
      try {
        const userKey = `sticker_size_chat_${id}_user_${user.id}`;
        const sharedKey = `sticker_size_chat_${id}_shared`;
        const bUserKey = `bubble_scale_chat_${id}_user_${user.id}`;
        const bSharedKey = `bubble_scale_chat_${id}_shared`;
        const bShapeKey = `bubble_shape_chat_${id}_user_${user.id}`;
        const gUserKey = `liquid_glass_chat_${id}_user_${user.id}`;
        const gSharedKey = `liquid_glass_chat_${id}_shared`;
        const { data: scaleRows } = await supabase
          .from("app_settings")
          .select("key, value")
          .in("key", [userKey, sharedKey, bUserKey, bSharedKey, bShapeKey, gUserKey, gSharedKey]);
        const userRow = scaleRows?.find((r: any) => r.key === userKey)?.value;
        const sharedRow = scaleRows?.find((r: any) => r.key === sharedKey)?.value;
        if (sharedRow?.size && (!userRow || (sharedRow.updatedAt || 0) >= (userRow.updatedAt || 0))) {
          mergedSettings.sticker_size = sharedRow.size;
        } else if (userRow?.size) {
          mergedSettings.sticker_size = userRow.size;
        }
        if (userRow?.syncPartner !== undefined) {
          mergedSettings.sticker_size_sync_partner = !!userRow.syncPartner;
        }

        const bUserRow = scaleRows?.find((r: any) => r.key === bUserKey)?.value;
        const bSharedRow = scaleRows?.find((r: any) => r.key === bSharedKey)?.value;
        if (bSharedRow?.scale && (!bUserRow || (bSharedRow.updatedAt || 0) >= (bUserRow.updatedAt || 0))) {
          mergedSettings.bubble_scale = Number(bSharedRow.scale);
        } else if (bUserRow?.scale) {
          mergedSettings.bubble_scale = Number(bUserRow.scale);
        }
        if (bUserRow?.syncPartner !== undefined) {
          mergedSettings.bubble_scale_sync_partner = !!bUserRow.syncPartner;
        }

        const bShapeRow = scaleRows?.find((r: any) => r.key === bShapeKey)?.value;
        if (bShapeRow?.shape && validBubbleShapes.includes(bShapeRow.shape)) {
          mergedSettings.bubble_shape = bShapeRow.shape;
        }

        const gUserRow = scaleRows?.find((r: any) => r.key === gUserKey)?.value;
        const gSharedRow = scaleRows?.find((r: any) => r.key === gSharedKey)?.value;
        if (gSharedRow?.settings && (!gUserRow || (gSharedRow.updatedAt || 0) >= (gUserRow.updatedAt || 0))) {
          mergedSettings.liquid_glass = normalizeLiquidGlass({
            ...gSharedRow.settings,
            syncPartner: !!gUserRow?.syncPartner,
          });
        } else if (gUserRow?.settings) {
          mergedSettings.liquid_glass = normalizeLiquidGlass({
            ...gUserRow.settings,
            syncPartner: !!gUserRow.syncPartner,
          });
        }
      } catch (e) {}

      setChatSettings(mergedSettings);
      AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(mergedSettings)).catch(() => {});
      const { data: chatData } = await supabase.from("chats").select("*").eq("id", id).single();
      if (chatData) {
        const isStillBlocked = chatData.blocked_until && new Date(chatData.blocked_until).getTime() > Date.now();
        setChatBlockedUntil(isStillBlocked ? chatData.blocked_until : null);
        setChatBlockQuote(isStillBlocked ? (chatData.block_quote || null) : null);
        setChatBlockedByMsgId(chatData.blocked_by_msg_id || null);

        // If block is already expired in DB, clean it up so it never causes stale false triggers
        if (chatData.blocked_until && !isStillBlocked) {
          supabase.from("chats").update({
            blocked_until: null,
            block_quote: null,
            blocked_by_msg_id: null,
          }).eq("id", id).then(() => {}, () => {});
          if (Platform.OS === "web" && typeof window !== "undefined") {
            window.localStorage.removeItem(`@sleepy_bye_block_${id}`);
          }
          AsyncStorage.removeItem(`@sleepy_bye_block_${id}`).catch(() => {});
        }
      }
      if (chatData?.is_group) {
        setIsGroup(true);
        setGroupChatData(chatData);
        const { count } = await supabase.from("chat_participants").select("*", { count: "exact", head: true }).eq("chat_id", id);
        if (count) setGroupMemberCount(count);
      }
      const { data: parts } = await supabase.from("chat_participants").select("user_id, last_read_at, nickname, custom_avatar_url").eq("chat_id", id).neq("user_id", user.id);
      if (parts && parts.length > 0) {
        let maxReadAt: string | null = partnerLastReadRef.current;
        let maxReadTs = maxReadAt ? new Date(maxReadAt).getTime() : 0;
        if (isNaN(maxReadTs)) maxReadTs = 0;
        for (const pt of parts) {
          if (!pt?.last_read_at) continue;
          const ts = new Date(pt.last_read_at).getTime();
          if (!isNaN(ts) && ts > maxReadTs) {
            maxReadTs = ts;
            maxReadAt = pt.last_read_at;
          }
        }
        if (maxReadAt) partnerLastReadRef.current = maxReadAt;
        const { data: profile } = await supabase.from("profiles").select("*").eq("id", parts[0].user_id).single();
        const savedNick = mySettings?.nickname || mySettings?.partner_nickname || null;
        if (profile) setTargetUser({ ...profile, last_read_at: maxReadAt || parts[0].last_read_at || null, nickname: savedNick });
        if (parts[0].nickname) setMyNicknameFromPartner(parts[0].nickname);
        if (parts[0].custom_avatar_url) {
          setChatAvatars(prev => ({ ...prev, [parts[0].user_id]: parts[0].custom_avatar_url }));
        }
      }
      if (id) {
        loadChatAvatarsFromLocal(id as string).then(cached => {
          if (cached && Object.keys(cached).length > 0) {
            setChatAvatars(prev => ({ ...cached, ...prev }));
          }
        });
        fetchChatAvatarsFromCloud(id as string).then(cloudAvatars => {
          if (cloudAvatars && Object.keys(cloudAvatars).length > 0) {
            setChatAvatars(prev => ({ ...prev, ...cloudAvatars }));
          }
        });
      }
    };
    init();

    const syncChannel = supabase.channel("app_settings_sync");
    syncChannel
      .on("broadcast", { event: "settings_updated" }, (payload: any) => {
        if (payload.payload?.publicFeatures) {
          setPublicFeatures(payload.payload.publicFeatures);
        }
        if (payload.payload?.userId === user?.id && payload.payload?.awardedFeatures) {
          setMyProfile((prev: any) => (prev ? { ...prev, awarded_features: payload.payload.awardedFeatures } : prev));
        }
        if (payload.payload?.anniversaryPairings) {
          checkAnniversaryPairing(payload.payload.anniversaryPairings);
        }
      })
      .subscribe();

    let isMounted = true;
    const fetchMsgs = async () => {
      try {
        if (Platform.OS === "web") {
          const syncedCount = await syncPendingPushMessagesFromIDB(user?.id);
          if (syncedCount > 0 && isMounted) {
            const updatedLocal = getInitialCachedMessages(id as string);
            if (updatedLocal.length > 0) {
              setMessages(prev => prev.length <= updatedLocal.length ? updatedLocal : prev);
            }
          }
        }
        const cachedMsgs = await prewarmChatCache(id as string);
        if (cachedMsgs && cachedMsgs.length > 0 && isMounted) {
          setMessages(prev => prev.length === 0 ? cachedMsgs : prev);
        }
      } catch (e) {}

      const { data, error } = await supabase.from("messages")
        .select("id, content, type, created_at, sender_id, reply_to_id, reply_to_content, reply_to_sender, custom_font, profiles(username, avatar_url)")
        .eq("chat_id", id).order("created_at", { ascending: false }).limit(PAGE_SIZE);
      
      if (!error && data && isMounted) { 
        const now = Date.now();
        const handledStr = await AsyncStorage.getItem("@handled_alerts_set").catch(() => null);
        const handledSet = new Set(handledStr ? JSON.parse(handledStr) : []);

        const alertMsg = data.find(m => {
          if (m.type !== "alert" || m.sender_id === user?.id || handledSet.has(m.id)) return false;
          return (now - new Date(m.created_at).getTime()) < 10 * 60 * 1000;
        });
        if (alertMsg) {
          try {
            setCustomAlert({ ...JSON.parse(alertMsg.content), messageId: alertMsg.id });
          } catch (e) {}
        }
        
        const editMap = new Map<string, string>();
        // Data is ordered newest-first; iterate oldest-first so the latest edit wins
        for (let k = data.length - 1; k >= 0; k--) {
          const row = data[k];
          if (row.type === "msg_edit") {
            try {
              const parsed = typeof row.content === "string" ? JSON.parse(row.content) : row.content;
              if (parsed?.targetId && typeof parsed?.content === "string") {
                editMap.set(parsed.targetId, parsed.content);
              }
            } catch {}
          }
        }

        const filtered = data
          .filter(m => m.type !== "alert" && m.type !== "deleted" && m.type !== "wallpaper_deck" && m.type !== "chat_avatar" && m.type !== "msg_edit")
          .map(m => (editMap.has(m.id) ? { ...m, content: editMap.get(m.id)! } : m));
        const formatted = filtered.map(formatMsg);
        setMessages(formatted); 
        setHasMore(data.length === PAGE_SIZE); 
        saveCachedMessages(id as string, formatted);
      }
    };
    fetchMsgs();

    const channel = supabase.channel(`chat_${sessionToken}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `chat_id=eq.${id}` }, async (payload) => {
        if (payload.eventType === "INSERT") {
          if (payload.new.type === "msg_edit") {
            try {
              const parsed = typeof payload.new.content === "string" ? JSON.parse(payload.new.content) : payload.new.content;
              if (parsed?.targetId && typeof parsed?.content === "string") {
                setMessages(prev => {
                  const next = prev.map(m => (m.id === parsed.targetId || m.client_id === parsed.targetId) ? { ...m, text: parsed.content } : m);
                  saveCachedMessages(id as string, next);
                  return next;
                });
              }
            } catch (e) {}
            return;
          }
          if (payload.new.type === "wallpaper_deck") {
            try {
              const parsedDeck = typeof payload.new.content === "string" ? JSON.parse(payload.new.content) : payload.new.content;
              if (parsedDeck) {
                const normDeck = mergeDecks(wallpaperDeckRef.current, parsedDeck, undefined, user.id);
                setWallpaperDeck(normDeck);
                wallpaperDeckRef.current = normDeck;
                saveDeckToLocal(id as string, normDeck);
                const activeSlot = getActiveSlot(normDeck);
                if (activeSlot) {
                  setChatSettings((prev: any) => {
                    const nextSettings: any = {
                      ...(prev || {}),
                      wallpaper_url: activeSlot.url || null,
                      wallpaper_dim: activeSlot.dim || 0,
                      wallpaper_blur: activeSlot.blur || 0,
                      wallpaper_zoom: activeSlot.zoom || 1,
                    };
                    if (normDeck.autoMatchBubbles !== false && !prev?.personal_color_override) {
                      const colors = getSmartBubbleColors(activeSlot);
                      nextSettings.bubble_color_sent = colors.sent;
                      nextSettings.bubble_color_received = colors.received;
                      if (activeSlot.url) {
                        resolveSmartBubbleColors(activeSlot).then((dyn) => {
                          setChatSettings((p: any) => {
                            if (!p || p.personal_color_override) return p;
                            if (p.bubble_color_sent === dyn.sent && p.bubble_color_received === dyn.received) return p;
                            const up = { ...p, bubble_color_sent: dyn.sent, bubble_color_received: dyn.received };
                            AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(up)).catch(() => {});
                            return up;
                          });
                        });
                      }
                    }
                    AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(nextSettings)).catch(() => {});
                    return nextSettings;
                  });
                }
              }
            } catch (e) {}
            return;
          }
          if (payload.new.type === "chat_avatar") {
            try {
              const parsed = typeof payload.new.content === "string" ? JSON.parse(payload.new.content) : payload.new.content;
              const customUrl = parsed?.custom_avatar_url || null;
              setChatAvatars(prev => ({ ...prev, [payload.new.sender_id]: customUrl }));
            } catch (e) {}
            return;
          }
          if (payload.new.type === "alert") {
            if (payload.new.sender_id !== user?.id) {
              const handledStr = await AsyncStorage.getItem("@handled_alerts_set").catch(() => null);
              const handledSet = new Set(handledStr ? JSON.parse(handledStr) : []);
              if (!handledSet.has(payload.new.id)) {
                try { setCustomAlert({ ...JSON.parse(payload.new.content), messageId: payload.new.id }); } catch (e) {}
              }
            }
            return;
          }
          let pd = profileCache.current.get(payload.new.sender_id);
          if (!pd) {
            const { data } = await supabase.from("profiles").select("username, avatar_url").eq("id", payload.new.sender_id).single();
            pd = data; if (data) profileCache.current.set(payload.new.sender_id, data);
          }
          const rawTs = payload.new.created_at ? new Date(payload.new.created_at).getTime() : Date.now();
          const validTs = isNaN(rawTs) ? Date.now() : rawTs;
          const dateObj = new Date(validTs);
          const timeStr = isNaN(dateObj.getTime()) ? "" : dateObj.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
          const contentText = typeof payload.new.content === "string" ? payload.new.content : (payload.new.content ? JSON.stringify(payload.new.content) : "");

          const nm: Message = {
            id: payload.new.id, sender: pd?.username || "Unknown", sender_id: payload.new.sender_id,
            text: contentText, type: payload.new.type || "text", created_at: payload.new.created_at || new Date().toISOString(),
            created_at_ts: validTs, time: timeStr,
            avatar: pd?.avatar_url || null, isMe: payload.new.sender_id === user?.id,
            custom_font: payload.new.custom_font || null,
            reply_to_id: payload.new.reply_to_id, reply_to_content: payload.new.reply_to_content, reply_to_sender: payload.new.reply_to_sender,
          };
          if (nm.sender_id !== user?.id) {
            setIsTyping(false);
            setGhostText(null);
            setTypingUsername(null);
            if (typingTimeoutRef.current) {
              clearTimeout(typingTimeoutRef.current);
              typingTimeoutRef.current = null;
            }
            playNotificationChime();
            const senderDisplayName = nm.sender || targetUser?.nickname || (name as string) || "New message";
            tabTitleManager.incrementUnread(senderDisplayName);
          }
          if (Platform.OS !== "web") {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          }
          setMessages(prev => {
            if (prev.some(m => m.id === nm.id)) return prev;
            let next: Message[];
            if (nm.sender_id === user?.id) {
              const tempIndex = prev.findIndex(m => (m.id.startsWith("temp-") || m.client_id) && m.text === nm.text);
              if (tempIndex !== -1) {
                const updated = [...prev];
                updated[tempIndex] = { ...nm, client_id: updated[tempIndex].client_id || updated[tempIndex].id, status: "sent" };
                next = updated;
              } else {
                next = [nm, ...prev];
              }
            } else {
              next = [nm, ...prev];
            }
            saveCachedMessages(id as string, next);
            return next;
          });
          checkLiveByeTrigger(nm, messagesRef.current);
          checkLiveLoveTrigger(nm);
        } else if (payload.eventType === "DELETE") {
          if (Platform.OS !== "web") {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          }
          const delId = payload.old?.id;
          if (delId) {
            setMessages(prev => prev.filter(m => m.id !== delId));
          }
        } else if (payload.eventType === "UPDATE") {
          if (payload.new.type === "deleted") {
            if (Platform.OS !== "web") {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            }
            setMessages(prev => prev.filter(m => m.id !== payload.new.id));
          } else {
            setMessages(prev => prev.map(m => m.id === payload.new.id ? { ...m, text: typeof payload.new.content === "string" ? payload.new.content : JSON.stringify(payload.new.content || "") } : m));
          }
        }
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload) => {
        if (payload.old?.id) {
          if (Platform.OS !== "web") {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          }
          setMessages(prev => prev.filter(m => m.id !== payload.old.id));
        }
      }).subscribe((status) => {
        if (status === "SUBSCRIBED" && isMounted) {
          fetchMsgs();
        }
      });

    const fetchPartnerReadAt = async () => {
      if (!id || !user || !isMounted) return;
      try {
        const { data: readRows, error: readErr } = await supabase
          .from("chat_participants")
          .select("last_read_at")
          .eq("chat_id", id)
          .neq("user_id", user.id);
        if (readErr || !readRows || !isMounted) return;
        let maxIso: string | null = null;
        let maxTs = 0;
        for (const r of readRows) {
          if (!r?.last_read_at) continue;
          const ts = new Date(r.last_read_at).getTime();
          if (!isNaN(ts) && ts > maxTs) {
            maxTs = ts;
            maxIso = r.last_read_at;
          }
        }
        if (maxIso) applyPartnerLastReadAt(maxIso);
      } catch {}
    };
    partnerLastReadRef.current = null;
    lastMarkedIncomingTsRef.current = 0;
    partnerHeartbeatLocalRef.current = 0;
    setIsPartnerPresent(false);
    fetchPartnerReadAtRef.current = fetchPartnerReadAt;

    const isPresenceVisible = () => {
      if (AppState.currentState && AppState.currentState !== "active") return false;
      if (Platform.OS === "web" && typeof document !== "undefined" && document.visibilityState !== "visible") return false;
      return true;
    };

    const fetchPartnerPresence = async () => {
      const targetId = targetUserRef.current?.id;
      if (!targetId || !isMounted) return;
      try {
        const { data: pRow, error: pErr } = await supabase
          .from("profiles")
          .select("updated_at")
          .eq("id", targetId)
          .maybeSingle();
        if (pErr || !pRow?.updated_at || !isMounted) return;
        const incomingMs = new Date(pRow.updated_at).getTime();
        if (isNaN(incomingMs)) return;
        setTargetUser((prev: any) => {
          if (!prev || prev.id !== targetId) return prev;
          const prevMs = prev.updated_at ? new Date(prev.updated_at).getTime() : 0;
          if (prev.updated_at === pRow.updated_at || (!isNaN(prevMs) && incomingMs < prevMs)) return prev;
          return { ...prev, updated_at: pRow.updated_at };
        });
        setPresenceNow(Date.now());
      } catch {}
    };

    const presencePollTimer = setInterval(() => {
      if (isPresenceVisible()) fetchPartnerPresence();
    }, 30 * 1000);

    const pChannel = supabase.channel(`participants_${sessionToken}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_participants", filter: `chat_id=eq.${id}` }, (payload: any) => {
        if (!payload.new) return;
        if (payload.new.user_id !== user.id && payload.new.last_read_at) {
          applyPartnerLastReadAt(payload.new.last_read_at);
        }
        if (payload.new.custom_avatar_url !== undefined) {
          const newAvatar = payload.new.custom_avatar_url || null;
          setChatAvatars(prev => ({ ...prev, [payload.new.user_id]: newAvatar }));
          saveChatAvatarToLocal(id as string, payload.new.user_id, newAvatar);
        }
        if (payload.new.wallpaper_deck) {
          const normDeck = mergeDecks(wallpaperDeckRef.current, payload.new.wallpaper_deck, payload.new.wallpaper_url, user.id);
          setWallpaperDeck(normDeck);
          wallpaperDeckRef.current = normDeck;
          saveDeckToLocal(id as string, normDeck);
          const activeSlot = getActiveSlot(normDeck);
          if (activeSlot) {
            setChatSettings((prev: any) => {
              const updated = {
                ...(prev || {}),
                wallpaper_url: activeSlot.url || null,
                wallpaper_dim: activeSlot.dim || 0,
                wallpaper_blur: activeSlot.blur || 0,
                wallpaper_zoom: activeSlot.zoom || 1,
              };
              if (normDeck.autoMatchBubbles !== false && !prev?.personal_color_override) {
                const colors = getSmartBubbleColors(activeSlot);
                updated.bubble_color_sent = colors.sent;
                updated.bubble_color_received = colors.received;
              }
              AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(updated)).catch(() => {});
              return updated;
            });
          }
        } else if (payload.new.wallpaper_url !== undefined && payload.new.user_id !== user.id) {
          setChatSettings((prev: any) => {
            const updated = {
              ...(prev || {}),
              wallpaper_url: payload.new.wallpaper_url || null,
              wallpaper_dim: payload.new.wallpaper_dim ?? prev?.wallpaper_dim ?? 0,
              wallpaper_blur: payload.new.wallpaper_blur ?? prev?.wallpaper_blur ?? 0,
              wallpaper_zoom: payload.new.wallpaper_zoom ?? prev?.wallpaper_zoom ?? 1,
            };
            AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(updated)).catch(() => {});
            return updated;
          });
        }
      }).subscribe((status) => {
        if (status === "SUBSCRIBED" && isMounted) {
          fetchMsgs();
          fetchPartnerReadAt();
        }
      });

    const profChannel = supabase.channel(`profiles_${sessionToken}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, (payload) => {
        if (payload.new && payload.new.id === user?.id) {
          setMyProfile((prev: any) => ({ ...prev, ...payload.new }));
        }
        if (payload.new?.updated_at && payload.new.id === targetUserRef.current?.id) {
          const prevUpdated = targetUserRef.current?.updated_at;
          if (payload.new.updated_at !== prevUpdated) {
            const incomingMs = new Date(payload.new.updated_at).getTime();
            const prevMs = prevUpdated ? new Date(prevUpdated).getTime() : 0;
            if (!isNaN(incomingMs) && (isNaN(prevMs) || incomingMs >= prevMs)) {
              partnerHeartbeatLocalRef.current = Date.now();
              setPresenceNow(Date.now());
            }
          }
        }
        setTargetUser((prev: any) => {
          if (prev && payload.new.id === prev.id && payload.new.updated_at) {
            const prevMs = prev.updated_at ? new Date(prev.updated_at).getTime() : 0;
            const nextMs = new Date(payload.new.updated_at).getTime();
            if (!isNaN(nextMs) && (isNaN(prevMs) || nextMs >= prevMs)) {
              return { ...prev, updated_at: payload.new.updated_at };
            }
          }
          return prev;
        });
      }).subscribe((status) => {
        if (status === "SUBSCRIBED" && isMounted) {
          fetchMsgs();
          fetchPartnerPresence();
        }
      });

    const settingsChannel = supabase.channel(`app_settings_${sessionToken}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, (payload: any) => {
        if (payload.new && payload.new.key === "public_features" && Array.isArray(payload.new.value)) {
          setPublicFeatures(payload.new.value);
        }
      }).subscribe((status) => {
        if (status === "SUBSCRIBED" && isMounted) {
          fetchMsgs();
        }
      });

    const broadcastTopic = `chat_broadcast_${id}`;
    const existingBChannel = supabase.getChannels().find(c => c.topic === `realtime:${broadcastTopic}` || c.topic === broadcastTopic);
    if (existingBChannel) {
      try { supabase.removeChannel(existingBChannel); } catch (e) {}
    }
    let wasPartnerPresent = false;
    const tChannel = supabase.channel(broadcastTopic, { config: { broadcast: { self: false }, presence: { key: user.id } } })
      .on("presence", { event: "sync" }, () => {
        if (!isMounted) return;
        const pState = tChannel.presenceState() || {};
        const othersOnline = Object.keys(pState).some((k) => {
          if (k === user.id) return false;
          const metas = pState[k];
          return Array.isArray(metas) && metas.length > 0;
        });
        setIsPartnerPresent(othersOnline);
        if (wasPartnerPresent && !othersOnline) {
          fetchPartnerPresence();
        }
        wasPartnerPresent = othersOnline;
        setPresenceNow(Date.now());
      })
      .on("broadcast", { event: "typing" }, (payload: any) => {
        const p = payload?.payload;
        if (!p || p.user_id === user.id) return;

        const syncGroupTypersDisplay = () => {
          const entries = Array.from(groupTypersRef.current.values());
          if (entries.length === 0) {
            setIsTyping(false);
            setGhostText(null);
            setTypingUsername(null);
          } else if (entries.length === 1) {
            setIsTyping(true);
            setTypingUsername(entries[0].username);
          } else if (entries.length === 2) {
            setIsTyping(true);
            setGhostText(null);
            setTypingUsername(`${entries[0].username} & ${entries[1].username}`);
          } else {
            setIsTyping(true);
            setGhostText(null);
            setTypingUsername(`${entries[0].username} + ${entries.length - 1} others`);
          }
        };

        if (isGroup) {
          const typerId = String(p.user_id);
          const existing = groupTypersRef.current.get(typerId);
          if (existing?.timer) clearTimeout(existing.timer);

          if (p.is_typing === false) {
            groupTypersRef.current.delete(typerId);
            syncGroupTypersDisplay();
            return;
          }

          const resolvedName = (p.username && p.username !== "Someone") ? p.username : "Member";
          const expireTimer = setTimeout(() => {
            groupTypersRef.current.delete(typerId);
            syncGroupTypersDisplay();
          }, 3500);
          groupTypersRef.current.set(typerId, { username: resolvedName, timer: expireTimer });
          syncGroupTypersDisplay();
          if (groupTypersRef.current.size === 1 && p.ghost_text) {
            setGhostText(p.ghost_text);
          } else {
            setGhostText(null);
          }
          return;
        }

        // Explicit stop typing broadcast from sender (sent message, backspaced to empty, or blur)
        if (p.is_typing === false) {
          setIsTyping(false);
          setGhostText(null);
          setTypingUsername(null);
          if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = null;
          }
          return;
        }

        const tUser = targetUser?.nickname || targetUser?.display_name || targetUser?.username || name || "Partner";
        setTypingUsername(tUser);
        setIsTyping(true);

        if (p.ghost_text) {
          setGhostText(p.ghost_text);
        } else {
          setGhostText(null);
        }

        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
          setIsTyping(false);
          setGhostText(null);
          setTypingUsername(null);
        }, 3500);
      })
      .on("broadcast", { event: "ping" }, (payload: any) => {
        if (payload.payload?.senderId !== user.id && payload.payload?.sender_id !== user.id) {
          const senderDisplayName =
            payload.payload?.sender_name ||
            targetUser?.nickname ||
            targetUser?.display_name ||
            targetUser?.username ||
            name ||
            "Someone";
          runHeartPingPrepareAndSequence(senderDisplayName);
          if (payload.payload?.loveGlow) {
            triggerLoveGlow();
            triggerMoodWallpaper("love");
          }
        }
      })
      .on("broadcast", { event: "mood_update" }, async (payload: any) => {
        const p = payload?.payload;
        if (!p || p.sender_id === user.id) return;
        const chatIdStr = (Array.isArray(id) ? id[0] : id) as string;
        if (p.mood && isMoodActive(p.mood)) {
          setPartnerMood(p.mood);
          await savePartnerMood(chatIdStr, p.mood);
        } else {
          setPartnerMood(null);
          await clearPartnerMood(chatIdStr);
        }
      })
      .on("broadcast", { event: "mood_ping" }, (payload: any) => {
        const p = payload?.payload;
        if (!p || p.sender_id === user.id) return;
        if (myMood && isMoodActive(myMood)) {
          typingChannelRef.current?.send({
            type: "broadcast",
            event: "mood_update",
            payload: { mood: myMood, sender_id: user.id },
          });
        }
      })
      .on("broadcast", { event: "battery_sync" }, (payload: any) => {
        const p = payload?.payload;
        if (isGroup || !p || p.user_id === user.id || typeof p.level !== "number") return;
        const level = Math.max(0, Math.min(100, Math.round(p.level)));
        const charging = Boolean(p.charging);
        setPartnerBattery((prev) =>
          prev && prev.level === level && Boolean(prev.charging) === charging
            ? prev
            : { level, charging }
        );
        const chatIdStr = (Array.isArray(id) ? id[0] : id) as string;
        saveStoredPartnerBattery(chatIdStr, { level, charging, timestamp: Date.now() });
        const curTarget = targetUserRef.current;
        const partnerLabel =
          curTarget?.nickname || curTarget?.display_name || curTarget?.username || "Partner";
        evaluateBatteryThresholds("partner", partnerLabel, level, charging);
      })
      .on("broadcast", { event: "request_battery" }, (payload: any) => {
        const p = payload?.payload;
        if (isGroup || !p || p.sender_id === user.id) return;
        if (myBatteryRef.current) {
          typingChannelRef.current?.send({
            type: "broadcast",
            event: "battery_sync",
            payload: {
              user_id: user.id,
              level: myBatteryRef.current.level,
              charging: Boolean(myBatteryRef.current.charging),
            },
          });
        }
      })
      .on("broadcast", { event: "radar_request" }, () => {
        if (radarMyLoc) {
          typingChannelRef.current?.send({
            type: "broadcast",
            event: "radar_ping",
            payload: {
              user_id: user.id,
              lat: radarMyLoc.lat,
              lng: radarMyLoc.lng,
              timestamp: radarMyLoc.timestamp,
            },
          });
        }
      })
      .on("broadcast", { event: "radar_ping" }, (payload: any) => {
        const p = payload?.payload;
        if (!p || p.user_id === user.id) return;

        const newPartnerLoc: RadarLocation = {
          lat: p.lat,
          lng: p.lng,
          timestamp: p.timestamp,
        };
        setRadarPartnerLoc(newPartnerLoc);
        const chatIdStr = (Array.isArray(id) ? id[0] : id) as string;
        savePartnerLocation(chatIdStr, newPartnerLoc);
      })
      .on("broadcast", { event: "incoming_call_invite" }, (payload: any) => {
        const p = payload?.payload;
        if (!p || p.callerId === user.id) return;
        handleIncomingCallInvite(p);
      })
      .on("broadcast", { event: "call_cancelled" }, () => {
        if (getCallState().status === "ringing") {
          endActiveCall();
        }
      })
      .on("broadcast", { event: "custom_alert" }, (payload) => {
        setCustomAlert(payload.payload);
      })
      .on("broadcast", { event: "alert_response" }, (payload) => {
        const { alertId, choice, title, responder } = payload.payload || {};
        const key = `${alertId}_${choice}`;
        if (alertId && handledResponsesRef.current.has(key)) return;
        if (alertId) handledResponsesRef.current.add(key);

        if (Platform.OS === "web") {
          alert(`📢 Response from ${responder}:\n"${choice}" for "${title}"`);
        }
        setCustomAlert(null);
      })
      .on("broadcast", { event: "message_deleted" }, (payload) => {
        if (payload.payload?.id) {
          if (Platform.OS !== "web") {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          }
          setMessages(prev => prev.filter(m => m.id !== payload.payload.id));
          AsyncStorage.getItem(`chat_${id}_messages`).then(cached => {
            if (cached) {
              const msgs = JSON.parse(cached).filter((m: any) => m.id !== payload.payload.id);
              AsyncStorage.setItem(`chat_${id}_messages`, JSON.stringify(msgs)).catch(() => {});
            }
          });
        }
      })
      .on("broadcast", { event: "message_edited" }, (payload) => {
        const { id: editedId, content: editedContent } = payload.payload || {};
        if (editedId && typeof editedContent === "string") {
          setMessages(prev => {
            const next = prev.map(m => (m.id === editedId || m.client_id === editedId) ? { ...m, text: editedContent } : m);
            saveCachedMessages(id as string, next);
            return next;
          });
        }
      })
      .on("broadcast", { event: "pin_update" }, (payload) => {
        const nextPin = payload.payload?.pinnedMessage || null;
        setPinnedMessage(nextPin);
        const chatIdStr = Array.isArray(id) ? id[0] : String(id || "");
        if (chatIdStr) {
          if (nextPin) {
            AsyncStorage.setItem(`chat_${chatIdStr}_pinned`, JSON.stringify(nextPin)).catch(() => {});
          } else {
            AsyncStorage.removeItem(`chat_${chatIdStr}_pinned`).catch(() => {});
          }
        }
      })
      .on("broadcast", { event: "chat_avatar_sync" }, (payload: any) => {
        if (payload.payload?.userId) {
          const { userId, avatarUrl } = payload.payload;
          setChatAvatars(prev => ({ ...prev, [userId]: avatarUrl || null }));
        }
      })
      .on("broadcast", { event: "read_receipt" }, (payload: any) => {
        const p = payload?.payload;
        if (!p || p.reader_id === user.id || !p.last_read_at) return;
        applyPartnerLastReadAt(p.last_read_at);
      })
      .on("broadcast", { event: "sticker_size_sync" }, (payload: any) => {
        const p = payload?.payload;
        if (!p || p.sender_id === user.id || !p.size) return;
        setChatSettings((prev: any) => {
          const next = { ...(prev || {}), sticker_size: p.size };
          AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(next)).catch(() => {});
          return next;
        });
      })
      .on("broadcast", { event: "bubble_scale_sync" }, (payload: any) => {
        const p = payload?.payload;
        if (!p || p.sender_id === user.id || typeof p.scale !== "number") return;
        setChatSettings((prev: any) => {
          const next = { ...(prev || {}), bubble_scale: p.scale };
          AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(next)).catch(() => {});
          return next;
        });
      })
      .on("broadcast", { event: "liquid_glass_sync" }, (payload: any) => {
        const p = payload?.payload;
        if (!p || p.sender_id === user.id || !p.settings) return;
        setChatSettings((prev: any) => {
          const next = {
            ...(prev || {}),
            liquid_glass: normalizeLiquidGlass({
              ...p.settings,
              syncPartner: !!prev?.liquid_glass?.syncPartner,
            }),
          };
          AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(next)).catch(() => {});
          return next;
        });
      })
      .on("broadcast", { event: "reaction_sync" }, (payload: any) => {
        const p = payload?.payload;
        if (!p || p.sender_id === user.id || !p.msgId || !p.userId) return;
        setReactionsMap((prev) => {
          const nextForMsg = { ...(prev[p.msgId] || {}) };
          if (p.emoji) {
            nextForMsg[p.userId] = p.emoji;
          } else {
            delete nextForMsg[p.userId];
          }
          const next = { ...prev };
          if (Object.keys(nextForMsg).length > 0) {
            next[p.msgId] = nextForMsg;
          } else {
            delete next[p.msgId];
          }
          AsyncStorage.setItem(`chat_${id}_reactions`, JSON.stringify(next)).catch(() => {});
          return next;
        });
      })
      .on("broadcast", { event: "sleepy_bye_typing" }, (payload: any) => {
        const p = payload?.payload;
        if (!p || p.sender_id === user.id) return;
        if (sleepyTypingTimeoutRef.current) clearTimeout(sleepyTypingTimeoutRef.current);
        if (p.isTyping) {
          setSleepyPartnerTypingName(p.senderName || "Partner");
          setSleepyPartnerTypingMode(p.mode === "reply" ? "reply" : "first");
          sleepyTypingTimeoutRef.current = setTimeout(() => {
            setSleepyPartnerTypingName(null);
            setSleepyPartnerTypingMode(null);
          }, 4200);
        } else {
          setSleepyPartnerTypingName(null);
          setSleepyPartnerTypingMode(null);
        }
      })
      .on("broadcast", { event: "sleepy_bye_note" }, (payload: any) => {
        const p = payload?.payload;
        if (!p || p.sender_id === user.id || !p.note) return;
        if (sleepyTypingTimeoutRef.current) clearTimeout(sleepyTypingTimeoutRef.current);
        setSleepyPartnerTypingName(null);
        setSleepyPartnerTypingMode(null);
        setSleepyByeNotes((prev) => {
          const next: SleepyByeNotesState =
            p.mode === "reply"
              ? { firstNote: prev.firstNote, replyNote: prev.replyNote || p.note }
              : { firstNote: prev.firstNote || p.note, replyNote: prev.replyNote };
          sleepyByeNotesRef.current = next;
          if (p.blockKey) {
            AsyncStorage.setItem(`@sleepy_bye_notes_${id}_${p.blockKey}`, JSON.stringify(next)).catch(() => {});
          }
          return next;
        });
        setSleepyAuroraPulseKey((k) => k + 1);
      })
      .on("broadcast", { event: "wallpaper_sync" }, (payload: any) => {
        const p = payload?.payload;
        if (!p?.deck) return;
        const incomingDeck = mergeDecks(wallpaperDeckRef.current, p.deck, undefined, user.id);
        setWallpaperDeck(incomingDeck);
        wallpaperDeckRef.current = incomingDeck;
        saveDeckToLocal(id as string, incomingDeck);
        persistDeckToCloud(id as string, user.id, incomingDeck);

        const activeSlot = getActiveSlot(incomingDeck);
        if (activeSlot) {
          setChatSettings((prev: any) => {
            const nextSettings: any = {
              ...(prev || {}),
              wallpaper_url: activeSlot.url || null,
              wallpaper_dim: activeSlot.dim || 0,
              wallpaper_blur: activeSlot.blur || 0,
              wallpaper_zoom: activeSlot.zoom || 1,
            };
            if (incomingDeck.autoMatchBubbles !== false && !prev?.personal_color_override) {
              const colors = getSmartBubbleColors(activeSlot);
              nextSettings.bubble_color_sent = colors.sent;
              nextSettings.bubble_color_received = colors.received;
              if (activeSlot.url) {
                resolveSmartBubbleColors(activeSlot).then((dyn) => {
                  setChatSettings((p: any) => {
                    if (!p || p.personal_color_override) return p;
                    if (p.bubble_color_sent === dyn.sent && p.bubble_color_received === dyn.received) return p;
                    const up = { ...p, bubble_color_sent: dyn.sent, bubble_color_received: dyn.received };
                    AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(up)).catch(() => {});
                    return up;
                  });
                });
              }
            }
            AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(nextSettings)).catch(() => {});
            return nextSettings;
          });
        }
      }).subscribe((status) => {
        if (status === "SUBSCRIBED" && user) {
          fetchPartnerReadAt();
          fetchPartnerPresence();
          sendReadReceiptRef.current?.(true);
          if (isPresenceVisible()) {
            tChannel.track({ user_id: user.id, online_at: new Date().toISOString() }).catch(() => {});
          }
          tChannel.send({
            type: "broadcast",
            event: "mood_ping",
            payload: { sender_id: user.id },
          });
          if (!isGroup) {
            tChannel.send({
              type: "broadcast",
              event: "request_battery",
              payload: { sender_id: user.id },
            });
            if (myBatteryRef.current) {
              lastBroadcastBatteryRef.current = {
                level: myBatteryRef.current.level,
                charging: Boolean(myBatteryRef.current.charging),
              };
              tChannel.send({
                type: "broadcast",
                event: "battery_sync",
                payload: {
                  user_id: user.id,
                  level: myBatteryRef.current.level,
                  charging: Boolean(myBatteryRef.current.charging),
                },
              });
            }
          }
        }
      });
    typingChannelRef.current = tChannel;

    const chatChannel = supabase.channel(`chats_${sessionToken}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chats", filter: `id=eq.${id}` }, (payload) => {
        setGroupChatData((prev: any) => ({ ...prev, ...payload.new }));
      }).subscribe((status) => {
        if (status === "SUBSCRIBED" && isMounted) {
          fetchMsgs();
        }
      });

    const handleWakeSync = () => {
      if (!isMounted) return;
      setPresenceNow(Date.now());
      fetchMsgs();
      fetchPartnerReadAt();
      fetchPartnerPresence();
      if (isPresenceVisible()) {
        tChannel.track({ user_id: user.id, online_at: new Date().toISOString() }).catch(() => {});
      }
    };

    const wakeAppStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        handleWakeSync();
      } else {
        tChannel.untrack().catch(() => {});
      }
    });

    const handleVisibility = () => {
      if (typeof document !== "undefined") {
        if (!document.hidden) {
          handleWakeSync();
        } else {
          tChannel.untrack().catch(() => {});
        }
      }
    };

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "ALATEXT_PUSH_RECEIVED" && event.data?.message?.chat_id === id) {
        handleWakeSync();
      }
    };

    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.addEventListener("focus", handleWakeSync);
      window.addEventListener("online", handleWakeSync);
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", handleVisibility);
      }
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        navigator.serviceWorker.addEventListener("message", handleSwMessage);
      }
    }

    return () => {
      isMounted = false;
      clearInterval(presencePollTimer);
      fetchPartnerReadAtRef.current = null;
      wakeAppStateSub.remove();
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.removeEventListener("focus", handleWakeSync);
        window.removeEventListener("online", handleWakeSync);
        if (typeof document !== "undefined") {
          document.removeEventListener("visibilitychange", handleVisibility);
        }
        if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
          navigator.serviceWorker.removeEventListener("message", handleSwMessage);
        }
      }
      if (typingDebounceTimeoutRef.current) clearTimeout(typingDebounceTimeoutRef.current);
      if (typingIdleTimeoutRef.current) clearTimeout(typingIdleTimeoutRef.current);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      groupTypersRef.current.forEach((v) => { if (v.timer) clearTimeout(v.timer); });
      groupTypersRef.current.clear();
      if (tChannel && user) {
        try {
          tChannel.untrack().catch(() => {});
        } catch (e) {}
        try {
          tChannel.send({
            type: "broadcast",
            event: "typing",
            payload: { user_id: user.id, is_typing: false, ghost_text: null }
          });
        } catch (e) {}
      }
      try { supabase.removeChannel(syncChannel); } catch (e) {}
      try { supabase.removeChannel(channel); } catch (e) {}
      try { supabase.removeChannel(pChannel); } catch (e) {}
      try { supabase.removeChannel(tChannel); } catch (e) {}
      try { supabase.removeChannel(profChannel); } catch (e) {}
      try { supabase.removeChannel(settingsChannel); } catch (e) {}
      try { supabase.removeChannel(chatChannel); } catch (e) {}
      if (heartPrepareTimerRef.current) clearTimeout(heartPrepareTimerRef.current);
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
      if (thinkingTimerRef.current) clearTimeout(thinkingTimerRef.current);
      setIsHeartPreparing(false);
      setIsHeartGlowing(false);
      setThinkingOfYou(null);
    };
  }, [id, user?.id]);

  const newestIncoming = useMemo(() => {
    let bestTs = 0;
    let bestIso: string | null = null;
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i];
      if (!m || m.isMe || !m.id || String(m.id).startsWith("temp-")) continue;
      const ts = m.created_at ? new Date(m.created_at).getTime() : Number(m.created_at_ts) || 0;
      if (!isNaN(ts) && ts > bestTs) {
        bestTs = ts;
        bestIso = m.created_at || new Date(ts).toISOString();
      }
    }
    return { ts: bestTs, iso: bestIso };
  }, [messages]);

  useEffect(() => {
    if (!id || !user) return;
    let isActive = true;

    const sendReadReceipt = (forceBroadcast = false) => {
      if (!isActive) return;
      if (AppState.currentState && AppState.currentState !== "active") return;
      if (Platform.OS === "web" && typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (newestIncoming.ts <= 0 || !newestIncoming.iso) return;
      if (!forceBroadcast && newestIncoming.ts <= lastMarkedIncomingTsRef.current) return;

      const readIso = newestIncoming.iso;
      const prevMarked = lastMarkedIncomingTsRef.current;
      const shouldWriteDb = newestIncoming.ts > prevMarked;

      if (shouldWriteDb) {
        lastMarkedIncomingTsRef.current = newestIncoming.ts;
        clearChatUnreadInCache(user.id, id as string).catch(() => {});
        supabase
          .from("chat_participants")
          .update({ last_read_at: readIso })
          .eq("chat_id", id)
          .eq("user_id", user.id)
          .then(({ error }) => {
            if (error && lastMarkedIncomingTsRef.current === newestIncoming.ts) {
              lastMarkedIncomingTsRef.current = prevMarked;
            }
          });
      }

      if (typingChannelRef.current) {
        typingChannelRef.current.send({
          type: "broadcast",
          event: "read_receipt",
          payload: { reader_id: user.id, last_read_at: readIso },
        });
      }
    };

    sendReadReceiptRef.current = sendReadReceipt;
    sendReadReceipt();

    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        sendReadReceipt();
      }
    };
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }
    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") sendReadReceipt();
    });

    return () => {
      isActive = false;
      sendReadReceiptRef.current = null;
      if (Platform.OS === "web" && typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      appStateSub.remove();
    };
  }, [id, user?.id, newestIncoming.ts, newestIncoming.iso]);


  const loadOlderMessages = useCallback(async () => {
    if (loadingOlder || !hasMore || messages.length === 0) return;
    setLoadingOlder(true);
    const oldest = messages[messages.length - 1];
    const { data, error } = await supabase.from("messages")
      .select("id, content, type, created_at, sender_id, reply_to_id, reply_to_content, reply_to_sender, custom_font, profiles(username, avatar_url)")
      .eq("chat_id", id).lt("created_at", oldest.created_at).order("created_at", { ascending: false }).limit(PAGE_SIZE);
    if (!error && data) {
      const editMap = new Map<string, string>();
      for (let k = data.length - 1; k >= 0; k--) {
        const row = data[k];
        if (row.type === "msg_edit") {
          try {
            const parsed = typeof row.content === "string" ? JSON.parse(row.content) : row.content;
            if (parsed?.targetId && typeof parsed?.content === "string") {
              editMap.set(parsed.targetId, parsed.content);
            }
          } catch {}
        }
      }
      const filtered = data
        .filter(m => m.type !== "alert" && m.type !== "deleted" && m.type !== "wallpaper_deck" && m.type !== "chat_avatar" && m.type !== "msg_edit")
        .map(m => (editMap.has(m.id) ? { ...m, content: editMap.get(m.id)! } : m));
      setMessages(prev => [...prev, ...filtered.map(formatMsg)]);
      setHasMore(data.length === PAGE_SIZE);
    }
    setLoadingOlder(false);
  }, [loadingOlder, hasMore, messages, id, formatMsg]);

  useEffect(() => {
    if (messages.length > 0 && id) {
      AsyncStorage.setItem(`chat_${id}_messages`, JSON.stringify(messages.slice(0, PAGE_SIZE))).catch(() => {});
    }
  }, [messages, id]);

  const lastDeferredSyncRef = useRef<number>(0);
  const runDeferredWallpaperSync = useCallback(async () => {
    if (!id || !user?.id) return;
    const now = Date.now();
    if (now - lastDeferredSyncRef.current < 5 * 60 * 1000) return;
    lastDeferredSyncRef.current = now;
    try {
      const currentDeck = wallpaperDeckRef.current;
      const currentSettings = chatSettingsRef.current;
      const currentUrl = currentSettings?.wallpaper_url;

      const check = await checkPartnerWallpaperUpdate(
        id as string,
        user.id,
        currentDeck,
        currentUrl
      );

      if (!check.hasUpdate || !check.newDeck) return;

      const newDeck = check.newDeck;
      const activeSlot = check.activeSlot || getActiveSlot(newDeck);

      // 1. Update state & ref smoothly
      setWallpaperDeck(newDeck);
      wallpaperDeckRef.current = newDeck;

      // 2. Persist locally immediately
      await saveDeckToLocal(id as string, newDeck);

      // 3. Update chatSettings (ParallaxWallpaper will cross-fade over 550ms!)
      setChatSettings((prev: any) => {
        const nextSettings: any = {
          ...(prev || {}),
          wallpaper_url: activeSlot?.url || check.wallpaperUrl || null,
          wallpaper_dim: activeSlot?.dim ?? check.wallpaperDim ?? 0,
          wallpaper_blur: activeSlot?.blur ?? check.wallpaperBlur ?? 0,
          wallpaper_zoom: activeSlot?.zoom ?? check.wallpaperZoom ?? 1,
        };

        if (newDeck.autoMatchBubbles !== false && !prev?.personal_color_override && activeSlot) {
          const colors = getSmartBubbleColors(activeSlot);
          nextSettings.bubble_color_sent = colors.sent;
          nextSettings.bubble_color_received = colors.received;
          if (activeSlot.url) {
            resolveSmartBubbleColors(activeSlot).then((dyn) => {
              setChatSettings((p: any) => {
                if (!p || p.personal_color_override) return p;
                if (p.bubble_color_sent === dyn.sent && p.bubble_color_received === dyn.received) return p;
                const up = { ...p, bubble_color_sent: dyn.sent, bubble_color_received: dyn.received };
                AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(up)).catch(() => {});
                return up;
              });
            });
          }
        }

        AsyncStorage.setItem(`chat_${id}_settings`, JSON.stringify(nextSettings)).catch(() => {});
        return nextSettings;
      });

      // 4. Update local user's DB row so backend records stay synchronized
      await persistDeckToCloud(id as string, user.id, newDeck);
    } catch (e) {
      console.warn("Deferred wallpaper sync check failed:", e);
    }
  }, [id, user?.id]);

  useEffect(() => {
    if (!id || !user?.id) return;

    if (wallpaperSyncTimerRef.current) clearTimeout(wallpaperSyncTimerRef.current);
    // Trigger deferred sync ~3 seconds after entering chat
    wallpaperSyncTimerRef.current = setTimeout(() => {
      runDeferredWallpaperSync();
    }, 3000);

    const appStateSub = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "active") {
        if (wallpaperSyncTimerRef.current) clearTimeout(wallpaperSyncTimerRef.current);
        wallpaperSyncTimerRef.current = setTimeout(() => {
          runDeferredWallpaperSync();
        }, 2000);
      }
    });

    return () => {
      if (wallpaperSyncTimerRef.current) clearTimeout(wallpaperSyncTimerRef.current);
      appStateSub.remove();
    };
  }, [id, user?.id, runDeferredWallpaperSync]);

  const handleApplyWallpaper = useCallback(async () => {
    if (!targetUser || !user || !id) return;
    const { data: ts } = await supabase.from("chat_participants").select("*").eq("chat_id", id).eq("user_id", targetUser.id).single();
    if (ts?.wallpaper_url) {
      const ns = { wallpaper_url: ts.wallpaper_url, wallpaper_blur: ts.wallpaper_blur, wallpaper_dim: ts.wallpaper_dim, wallpaper_zoom: ts.wallpaper_zoom };
      const { error } = await supabase.from("chat_participants").update(ns).eq("chat_id", id).eq("user_id", user.id);
      if (!error) setChatSettings((prev: any) => ({ ...prev, ...ns }));
    }
  }, [targetUser, user, id]);

  const handleDownloadImage = useCallback(async (url: string | null) => {
    if (!url) return;
    try {
      setViewerToast("Downloading photo...");
      if (Platform.OS === "web") {
        const resp = await fetch(url);
        const blob = await resp.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = `alatext_${Date.now()}.jpg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
        setViewerToast("Photo downloaded!");
      } else {
        setViewerToast("Photo downloaded!");
      }
    } catch (e) {
      if (Platform.OS === "web") window.open(url, "_blank");
      setViewerToast("Opened photo!");
    }
    setTimeout(() => setViewerToast(null), 2200);
  }, []);

  const handleCopyImage = useCallback(async (url: string | null) => {
    if (!url) return;
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
        const resp = await fetch(url);
        const blob = await resp.blob();
        if (typeof ClipboardItem !== "undefined") {
          await navigator.clipboard.write([
            new ClipboardItem({ [blob.type || "image/jpeg"]: blob })
          ]);
          setViewerToast("Image copied to clipboard!");
        } else {
          await navigator.clipboard.writeText(url);
          setViewerToast("Image link copied!");
        }
      } else {
        await navigator.clipboard.writeText(url);
        setViewerToast("Link copied!");
      }
    } catch (e) {
      try {
        await navigator.clipboard.writeText(url);
        setViewerToast("Link copied!");
      } catch (err) {
        setViewerToast("Could not copy");
      }
    }
    setTimeout(() => setViewerToast(null), 2200);
  }, []);

  const applyTextFormat = useCallback((marker: string) => {
    setInputText(prev => {
      if (!prev || !prev.trim()) return `${marker}text${marker}`;
      return `${prev} ${marker}text${marker}`;
    });
    setTimeout(() => textInputRef.current?.focus(), 50);
  }, []);

  const toggleBold = useCallback(() => applyTextFormat("**"), [applyTextFormat]);
  const toggleItalic = useCallback(() => applyTextFormat("*"), [applyTextFormat]);

  const handleSelectAutocompleteEmoji = useCallback((emoji: string) => {
    setInputText(prev => {
      return prev.replace(/(?:^|\s):([a-zA-Z0-9_]{1,15})$/, (fullMatch) => {
        const prefix = fullMatch.startsWith(" ") ? " " : "";
        return prefix + emoji + " ";
      });
    });
    setEmojiMatches([]);
    setSelectedEmojiIdx(0);
    setTimeout(() => textInputRef.current?.focus(), 50);
  }, []);

  // PC Keyboard Shortcuts (Ctrl/Cmd + E/S/Shift+F/B/I/H)
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      const key = e.key.toLowerCase();

      if (key === "e" && !e.shiftKey) {
        e.preventDefault();
        setEmojiOpen(prev => !prev);
        return;
      }
      if (key === "s" && !e.shiftKey) {
        e.preventDefault();
        setStickerPickerOpen(prev => !prev);
        return;
      }
      if (key === "f" && e.shiftKey) {
        e.preventDefault();
        setFontPickerOpen(prev => !prev);
        return;
      }
      if (key === "b" && !e.shiftKey) {
        e.preventDefault();
        applyTextFormat("**");
        return;
      }
      if (key === "i" && !e.shiftKey) {
        e.preventDefault();
        applyTextFormat("*");
        return;
      }
      if ((key === "s" && e.shiftKey) || (key === "h" && !e.shiftKey)) {
        e.preventDefault();
        setIsShimmerActive(prev => !prev);
        return;
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [applyTextFormat]);

  const handleInputChange = useCallback((text: string) => {
    setInputText(text);
    tabTitleManager.clearUnread();

    // Check for Discord-style colon emoji search: e.g. ":smi", ":heart", ":fire"
    const colonMatch = text.match(/(?:^|\s):([a-zA-Z0-9_]{1,15})$/);
    if (colonMatch) {
      const q = colonMatch[1];
      const results = searchEmojis(q);
      setEmojiMatches(results);
      setSelectedEmojiIdx(0);
    } else {
      setEmojiMatches(prev => (prev.length > 0 ? [] : prev));
    }

    if (!typingChannelRef.current || !user) return;
    const trimmed = text.trim();
    const mySenderName =
      (myProfile as any)?.nickname ||
      myProfile?.display_name ||
      myProfile?.username ||
      user.user_metadata?.display_name ||
      user.user_metadata?.username ||
      myNicknameFromPartner ||
      user.email?.split("@")[0] ||
      "";

    // 1. If text is cleared or empty, instantly broadcast stop_typing
    if (!trimmed) {
      if (typingDebounceTimeoutRef.current) {
        clearTimeout(typingDebounceTimeoutRef.current);
        typingDebounceTimeoutRef.current = null;
      }
      if (typingIdleTimeoutRef.current) {
        clearTimeout(typingIdleTimeoutRef.current);
        typingIdleTimeoutRef.current = null;
      }
      try {
        typingChannelRef.current.send({
          type: "broadcast",
          event: "typing",
          payload: {
            user_id: user.id,
            username: mySenderName,
            is_typing: false,
            ghost_text: null,
          },
        });
      } catch (e) {}
      return;
    }

    // Set an idle fallback: if the user stops typing for 3.5s, auto broadcast stop_typing
    if (typingIdleTimeoutRef.current) clearTimeout(typingIdleTimeoutRef.current);
    typingIdleTimeoutRef.current = setTimeout(() => {
      try {
        if (typingChannelRef.current && user) {
          typingChannelRef.current.send({
            type: "broadcast",
            event: "typing",
            payload: {
              user_id: user.id,
              username: mySenderName,
              is_typing: false,
              ghost_text: null,
            },
          });
        }
      } catch (e) {}
    }, 3500);

    const canGhost = isFeatureEnabled("ghost_typing", myProfileRef.current, publicFeaturesRef.current);
    const now = Date.now();

    if (canGhost) {
      // Ghost typing: fast real-time letter-by-letter reveal (120ms debounce)
      if (typingDebounceTimeoutRef.current) {
        clearTimeout(typingDebounceTimeoutRef.current);
      }

      const sendGhostPayload = () => {
        lastTypingSentRef.current = Date.now();
        try {
          typingChannelRef.current.send({
            type: "broadcast",
            event: "typing",
            payload: {
              user_id: user.id,
              username: mySenderName,
              is_typing: true,
              ghost_text: text,
            },
          });
        } catch (e) {}
      };

      // If user just started typing (first keypress or after long idle), broadcast immediately
      if (now - lastTypingSentRef.current > 1500) {
        sendGhostPayload();
      } else {
        // Subsequent keystrokes debounced by 120ms for smooth live letter reveal without flooding
        typingDebounceTimeoutRef.current = setTimeout(sendGhostPayload, 120);
      }
    } else {
      // Normal typing indicator: broadcast every 2000ms
      if (now - lastTypingSentRef.current > 2000) {
        lastTypingSentRef.current = now;
        try {
          typingChannelRef.current.send({
            type: "broadcast",
            event: "typing",
            payload: {
              user_id: user.id,
              username: mySenderName,
              is_typing: true,
              ghost_text: null,
            },
          });
        } catch (e) {}
      }
    }
  }, [user, myNicknameFromPartner, myProfile]);

  const sendMessage = useCallback(async () => {
    tabTitleManager.clearUnread();
    setEmojiMatches([]);
    if (!inputText.trim() || !user || !id) return;
    const content = inputText.trim();
    const curEdit = editingMsgId; const curReply = replyingTo; 
    const baseFont = (messageFont && messageFont !== "system") 
      ? messageFont 
      : (chatSettings?.font_family && chatSettings.font_family !== "system" ? chatSettings.font_family : null);
    const curFont = isShimmerActive
      ? (baseFont ? `${baseFont}:shimmer` : "system:shimmer")
      : baseFont;
    setInputText(""); setEditingMsgId(null); setReplyingTo(null); setMessageFont(null); setIsShimmerActive(false); setFontPickerOpen(false);
    
    // Instantly cancel any pending typing debounces and broadcast stop_typing
    if (typingDebounceTimeoutRef.current) {
      clearTimeout(typingDebounceTimeoutRef.current);
      typingDebounceTimeoutRef.current = null;
    }
    if (typingIdleTimeoutRef.current) {
      clearTimeout(typingIdleTimeoutRef.current);
      typingIdleTimeoutRef.current = null;
    }
    if (typingChannelRef.current && user) {
      try {
        typingChannelRef.current.send({
          type: "broadcast",
          event: "typing",
          payload: {
            user_id: user.id,
            username: user.user_metadata?.username || myNicknameFromPartner || "Someone",
            is_typing: false,
            ghost_text: null,
          },
        });
      } catch (e) {}
    }
    
    if (curEdit) {
      const targetMsg = messagesRef.current.find(m => m.id === curEdit || m.client_id === curEdit);
      const dbEditId = (targetMsg && !String(targetMsg.id).startsWith("temp-")) ? targetMsg.id : curEdit;

      setMessages(prev => {
        const next = prev.map(m => (m.id === curEdit || m.id === dbEditId) ? { ...m, text: content } : m);
        saveCachedMessages(id as string, next);
        AsyncStorage.setItem(`chat_${id}_messages`, JSON.stringify(next.slice(0, PAGE_SIZE))).catch(() => {});
        return next;
      });

      try {
        if (typingChannelRef.current) {
          typingChannelRef.current.send({
            type: "broadcast",
            event: "message_edited",
            payload: { id: dbEditId, content },
          });
        }
      } catch (e) {}

      let updatedPersisted = false;
      if (!String(dbEditId).startsWith("temp-")) {
        const { data: updatedRows, error } = await supabase
          .from("messages")
          .update({ content })
          .eq("id", dbEditId)
          .eq("sender_id", user.id)
          .select("id");
        if (!error && updatedRows && updatedRows.length > 0) {
          updatedPersisted = true;
        }
      }

      // Fallback when Supabase UPDATE RLS blocks direct message updates
      if (!updatedPersisted && id && user?.id) {
        const { error: fallbackErr } = await supabase.from("messages").insert({
          chat_id: id,
          sender_id: user.id,
          type: "msg_edit",
          content: JSON.stringify({ targetId: dbEditId, content }),
        });
        if (fallbackErr) console.error("Edit fallback failed", fallbackErr);
      }
    } else {
      const tempId = `temp-${Date.now()}`;
      const tempMsg: Message = {
        id: tempId,
        sender: user.user_metadata?.username || "Me",
        sender_id: user.id,
        text: content,
        type: "text",
        created_at: new Date().toISOString(),
        created_at_ts: Date.now(),
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        avatar: user.user_metadata?.avatar_url || "https://ui-avatars.com/api/?name=U",
        isMe: true,
        status: "sending",
        client_id: tempId,
        custom_font: curFont || null,
        reply_to_id: curReply?.id || null,
        reply_to_content: curReply?.text || null,
        reply_to_sender: curReply?.sender || null,
      };
      
      setMessages(prev => {
        const next = [tempMsg, ...prev];
        saveCachedMessages(id as string, next);
        return next;
      });
      checkLiveByeTrigger(tempMsg, messagesRef.current);
      checkLiveLoveTrigger(tempMsg);

      const { data, error } = await supabase.from("messages").insert({
        chat_id: id, sender_id: user.id, content, type: "text",
        reply_to_id: curReply?.id || null, reply_to_content: curReply?.text || null, reply_to_sender: curReply?.sender || null,
        custom_font: curFont || null,
      }).select("id, created_at").single();
      
      if (error) {
        console.error("Send failed", error);
        setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: "failed" } : m));
      } else if (data) {
        const serverTs = data.created_at ? new Date(data.created_at).getTime() : NaN;
        setMessages(prev => {
          let next: Message[];
          if (prev.some(m => m.id === data.id)) {
            next = prev.filter(m => m.id !== tempId);
          } else {
            next = prev.map(m => m.id === tempId ? {
              ...m,
              id: data.id,
              client_id: tempId,
              status: "sent",
              ...(data.created_at && !isNaN(serverTs) ? { created_at: data.created_at, created_at_ts: serverTs } : {}),
            } : m);
          }
          saveCachedMessages(id as string, next);
          return next;
        });
      }
    }
  }, [inputText, user, id, editingMsgId, replyingTo, messageFont, isShimmerActive, chatSettings?.font_family, checkLiveLoveTrigger, triggerMoodWallpaper]);

  const [deletingMsgIds, setDeletingMsgIds] = useState<Record<string, boolean>>({});
  const deletingMsgIdsRef = useRef<Record<string, boolean>>({});

  const finalizeDeleteMessage = useCallback(async (msgId: string) => {
    if (!deletingMsgIdsRef.current[msgId]) return;
    delete deletingMsgIdsRef.current[msgId];
    setDeletingMsgIds(prev => {
      if (!prev[msgId]) return prev;
      const next = { ...prev };
      delete next[msgId];
      return next;
    });

    // 1. Optimistically remove from state after dissolve completes
    setMessages(prev => {
      const next = prev.filter(m => m.id !== msgId);
      saveCachedMessages(id as string, next);
      return next;
    });

    // 2. Broadcast deletion event immediately to all other participants
    try {
      if (typingChannelRef.current) {
        typingChannelRef.current.send({
          type: "broadcast",
          event: "message_deleted",
          payload: { id: msgId }
        });
      }
    } catch (e) {}

    // 3. Update local storage cache immediately
    AsyncStorage.getItem(`chat_${id}_messages`).then(cached => {
      if (cached) {
        const list = JSON.parse(cached).filter((m: any) => m.id !== msgId);
        AsyncStorage.setItem(`chat_${id}_messages`, JSON.stringify(list));
      }
    }).catch(() => {});

    // 4. Delete from Supabase database (both hard DELETE and soft UPDATE to guarantee DB persistence across refreshes)
    try {
      let { error } = await supabase.from("messages").delete().eq("id", msgId);
      if (error && user?.id) {
        await supabase.from("messages").delete().eq("id", msgId).eq("sender_id", user.id);
      }
      await supabase.from("messages").update({ type: "deleted", content: "" }).eq("id", msgId);
    } catch (e) {
      console.error("Delete DB error:", e);
    }
  }, [id, user?.id]);

  const deleteMessage = useCallback((msgId: string) => {
    if (deletingMsgIdsRef.current[msgId]) return;
    deletingMsgIdsRef.current[msgId] = true;
    setDeletingMsgIds(prev => ({ ...prev, [msgId]: true }));
    // Safety fallback if the row is unmounted/offscreen so deletion still completes
    setTimeout(() => {
      if (deletingMsgIdsRef.current[msgId]) {
        finalizeDeleteMessage(msgId);
      }
    }, 2400);
  }, [finalizeDeleteMessage]);

  const handleUploadFiles = useCallback(async (files: (File | Blob)[]) => {
    const selectedFiles = Array.from(files).slice(0, 10);
    if (selectedFiles.length === 0) return;
    setUploadingImage(true);
    const totalFiles = selectedFiles.length;
    setUploadProgress({ active: true, current: 1, total: totalFiles, percent: 0 });

    try {
      const msgs: any[] = [];
      const progressArray = new Array(totalFiles).fill(0);

      const updateOverallProgress = (index: number, pct: number) => {
        progressArray[index] = pct;
        const totalPct = Math.round(progressArray.reduce((a, b) => a + b, 0) / totalFiles);
        const currentFile = Math.min(totalFiles, progressArray.filter(p => p >= 100).length + 1);
        setUploadProgress({ active: true, current: currentFile, total: totalFiles, percent: totalPct });
      };

      for (let i = 0; i < selectedFiles.length; i++) {
        let file = selectedFiles[i];
        if (Platform.OS === "web" && isHeicOrHeif(file)) {
          try {
            file = (await convertHeicToJpegWeb(file)) as any;
          } catch (e) {}
        }
        if (Platform.OS === "web") {
          file = (await compressImageFileWeb(file as File)) as any;
        }
        const fileName = (file as any).name || "";
        const isVideo = file.type?.startsWith("video");
        const isDoc = file.type?.startsWith("application/") || file.type?.startsWith("text/") || !!fileName.match(/\.(pdf|doc|docx|xls|xlsx|txt|zip|csv)$/i);
        const prefix = isVideo
          ? `chat-videos/${id}-${Date.now()}-${i}`
          : isDoc
          ? `chat-docs/${id}-${Date.now()}-${fileName || i}`
          : `chat-images/${id}-${Date.now()}-${i}`;
        const url = await uploadBlobToR2(prefix, file, (pct) => updateOverallProgress(i, pct));
        updateOverallProgress(i, 100);
        msgs.push({
          chat_id: id,
          sender_id: user?.id,
          content: url,
          type: isVideo ? "video" : (isDoc ? "document" : "image"),
          reply_to_id: replyingTo?.id || null,
          reply_to_content: replyingTo?.text || null,
          reply_to_sender: replyingTo?.sender || null,
        });
      }
      if (msgs.length > 0) {
        let { data: insertedMsgs, error: insertErr } = await supabase
          .from("messages")
          .insert(msgs)
          .select("id, content, type, created_at, sender_id, reply_to_id, reply_to_content, reply_to_sender, custom_font, profiles(username, avatar_url)");

        // If Supabase messages.type constraint rejects "document", fall back to type "text" (rendered as PDF/doc card by URL)
        if (insertErr && msgs.some(m => m.type === "document")) {
          const fallbackMsgs = msgs.map(m => m.type === "document" ? { ...m, type: "text" } : m);
          const retry = await supabase
            .from("messages")
            .insert(fallbackMsgs)
            .select("id, content, type, created_at, sender_id, reply_to_id, reply_to_content, reply_to_sender, custom_font, profiles(username, avatar_url)");
          insertedMsgs = retry.data;
          insertErr = retry.error;
        }

        if (!insertErr && insertedMsgs && insertedMsgs.length > 0) {
          const formatted = insertedMsgs.map(formatMsg);
          setMessages(prev => {
            const existingIds = new Set(prev.map(m => m.id));
            const additions = formatted.filter(m => !existingIds.has(m.id));
            const next = [...additions, ...prev];
            saveCachedMessages(id as string, next);
            return next;
          });
        } else if (insertErr) {
          console.error("Insert uploaded file message failed:", insertErr);
          if (Platform.OS === "web") alert("Uploaded file could not be sent: " + (insertErr.message || insertErr));
        }
        setReplyingTo(null);
      }
    } catch (e: any) {
      console.error("Upload error:", e);
      alert("Failed to upload file(s): " + (e.message || e));
    } finally {
      setUploadingImage(false);
      setUploadProgress({ active: false, current: 0, total: 0, percent: 0 });
    }
  }, [id, user?.id, replyingTo, formatMsg]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const handlePaste = (e: any) => {
        const items = e.clipboardData?.items;
        if (items) {
          const files: File[] = [];
          for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf("image") !== -1 || items[i].type.indexOf("video") !== -1) {
              const file = items[i].getAsFile();
              if (file) files.push(file);
            }
          }
          if (files.length > 0) {
            handleUploadFiles(files);
          }
        }
      };
      document.addEventListener("paste", handlePaste);
      return () => document.removeEventListener("paste", handlePaste);
    }
  }, [handleUploadFiles]);

  const handlePickImage = useCallback(async () => {
    if (Platform.OS === "web") { if (fileInputRef.current) fileInputRef.current.click(); return; }
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") return;
    const result = await ImagePicker.launchImageLibraryAsync({
      quality: 0.85,
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      allowsMultipleSelection: true,
      selectionLimit: 10,
      base64: true,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      if (result.assets.length === 1 && result.assets[0].type !== "video") {
        const asset = result.assets[0];
        setPhotoPreview({
          uri: asset.uri,
          base64: asset.base64 || undefined,
          mimeType: asset.mimeType || "image/jpeg",
          previewUrl: asset.uri,
          caption: inputText.trim() || "",
        });
        return;
      }
      const assets = result.assets.slice(0, 10);
      setUploadingImage(true);
      const totalFiles = assets.length;
      setUploadProgress({ active: true, current: 1, total: totalFiles, percent: 0 });

      try {
        const msgs: any[] = [];
        const progressArray = new Array(totalFiles).fill(0);

        const updateOverallProgress = (index: number, pct: number) => {
          progressArray[index] = pct;
          const totalPct = Math.round(progressArray.reduce((a, b) => a + b, 0) / totalFiles);
          const currentFile = Math.min(totalFiles, progressArray.filter(p => p >= 100).length + 1);
          setUploadProgress({ active: true, current: currentFile, total: totalFiles, percent: totalPct });
        };

        for (let i = 0; i < assets.length; i++) {
          const asset = assets[i];
          const isVideo = asset.type === "video" || asset.mimeType?.startsWith("video");
          const prefix = isVideo ? `chat-videos/${id}-${Date.now()}-${i}` : `chat-images/${id}-${Date.now()}-${i}`;
          let url: string;
          if (asset.base64) {
            url = await uploadImageToR2(prefix, asset.base64, asset.mimeType || (isVideo ? "video/mp4" : "image/jpeg"));
            updateOverallProgress(i, 100);
          } else {
            const resp = await fetch(asset.uri);
            const blob = await resp.blob();
            url = await uploadBlobToR2(prefix, blob, (pct) => updateOverallProgress(i, pct));
            updateOverallProgress(i, 100);
          }
          msgs.push({
            chat_id: id,
            sender_id: user?.id,
            content: url,
            type: isVideo ? "video" : "image",
            reply_to_id: replyingTo?.id || null,
            reply_to_content: replyingTo?.text || null,
            reply_to_sender: replyingTo?.sender || null,
          });
        }
        if (msgs.length > 0) {
          const { data: insertedMsgs, error: insertErr } = await supabase
            .from("messages")
            .insert(msgs)
            .select("id, content, type, created_at, sender_id, reply_to_id, reply_to_content, reply_to_sender, custom_font, profiles(username, avatar_url)");

          if (!insertErr && insertedMsgs && insertedMsgs.length > 0) {
            const formatted = insertedMsgs.map(formatMsg);
            setMessages(prev => {
              const existingIds = new Set(prev.map(m => m.id));
              const additions = formatted.filter(m => !existingIds.has(m.id));
              const next = [...additions, ...prev];
              saveCachedMessages(id as string, next);
              return next;
            });
          }
          setReplyingTo(null);
        }
      } catch (e: any) {
        console.error("Media pick upload error:", e);
        alert("Failed to upload media: " + (e.message || e));
      } finally {
        setUploadingImage(false);
        setUploadProgress({ active: false, current: 0, total: 0, percent: 0 });
      }
    }
  }, [id, user?.id, replyingTo, formatMsg, inputText]);

  const handleMobileCameraCapture = useCallback(async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        alert("Camera permission is required to snap photos.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.85,
        base64: true,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setPhotoPreview({
          uri: asset.uri,
          base64: asset.base64 || undefined,
          mimeType: asset.mimeType || "image/jpeg",
          previewUrl: asset.uri,
          caption: inputText.trim() || "",
        });
      }
    } catch (e: any) {
      console.error("Camera error:", e);
    }
  }, [inputText]);

  const handleWebFileChange = useCallback(async (e: any) => {
    const files = Array.from(e.target.files || []).slice(0, 10) as File[];
    if (files.length === 0) {
      if (!isDesktop) tryRestoreFullscreenOnMobile();
      return;
    }
    e.target.value = "";
    if (!isDesktop) tryRestoreFullscreenOnMobile();

    if (files.length === 1 && (files[0].type?.startsWith("image/") || isHeicOrHeif(files[0]))) {
      const file = files[0];
      if (isHeicOrHeif(file)) {
        try {
          const converted = await convertHeicToJpegWeb(file);
          const previewUrl = URL.createObjectURL(converted);
          setPhotoPreview({
            file: converted,
            previewUrl,
            mimeType: "image/jpeg",
            caption: inputText.trim() || "",
          });
          return;
        } catch (err) {
          console.warn("[chat] HEIC preview conversion fallback:", err);
        }
      }
      const previewUrl = URL.createObjectURL(file);
      setPhotoPreview({
        file,
        previewUrl,
        mimeType: file.type || "image/jpeg",
        caption: inputText.trim() || "",
      });
      return;
    }

    handleUploadFiles(files);
  }, [handleUploadFiles, inputText, isDesktop]);

  const handleCameraCaptureChange = useCallback(async (e: any) => {
    const file = e.target.files?.[0];
    if (!file) {
      if (!isDesktop) tryRestoreFullscreenOnMobile();
      return;
    }
    e.target.value = "";
    if (!isDesktop) tryRestoreFullscreenOnMobile();
    if (isHeicOrHeif(file)) {
      try {
        const converted = await convertHeicToJpegWeb(file);
        const previewUrl = URL.createObjectURL(converted);
        setPhotoPreview({
          file: converted,
          previewUrl,
          mimeType: "image/jpeg",
          caption: inputText.trim() || "",
        });
        return;
      } catch (err) {}
    }
    const previewUrl = URL.createObjectURL(file);
    setPhotoPreview({
      file,
      previewUrl,
      caption: inputText.trim() || "",
    });
  }, [inputText, isDesktop]);

  const handleSendCapturedPhoto = useCallback(async (editedOverride?: { file: Blob; previewUrl: string; mimeType: string; caption: string }) => {
    if (!photoPreview || !id || !user) return;
    if (!isDesktop) tryRestoreFullscreenOnMobile();
    const { file, uri, base64, mimeType, caption, previewUrl } = editedOverride
      ? { ...photoPreview, ...editedOverride }
      : photoPreview;
    setPhotoPreview(null);

    let finalUploadBlob: Blob | File | null = null;
    let localPreviewUrl = previewUrl || uri || "";

    if (Platform.OS === "web") {
      if (photoCompressionMode === "fast" && (file || uri)) {
        try {
          const compResult = await compressImageWeb(file || (uri as string), 1280, 1280, 0.72);
          finalUploadBlob = compResult.blob;
          localPreviewUrl = compResult.previewUrl || localPreviewUrl;
        } catch (err) {
          console.warn("[chat] Compression failed, falling back to original:", err);
          finalUploadBlob = (file as Blob) || null;
        }
      } else if (file && isHeicOrHeif(file)) {
        try {
          finalUploadBlob = await convertHeicToJpegWeb(file);
        } catch (e) {
          finalUploadBlob = file;
        }
      } else if (file) {
        finalUploadBlob = file;
      }
    }

    const tempImgId = `temp-img-${Date.now()}`;
    const optimisticImgMsg: Message = {
      id: tempImgId,
      sender: user.user_metadata?.username || "Me",
      sender_id: user.id,
      text: localPreviewUrl,
      type: "image",
      created_at: new Date().toISOString(),
      created_at_ts: Date.now(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      avatar: user.user_metadata?.avatar_url || "https://ui-avatars.com/api/?name=U",
      isMe: true,
      status: "sending",
      client_id: tempImgId,
      upload_progress: 1,
      is_local_preview: true,
      reply_to_id: replyingTo?.id || null,
      reply_to_content: replyingTo?.text || null,
      reply_to_sender: replyingTo?.sender || null,
    };

    let optimisticCapMsg: Message | null = null;
    if (caption && caption.trim().length > 0) {
      optimisticCapMsg = {
        id: `temp-cap-${Date.now()}`,
        sender: user.user_metadata?.username || "Me",
        sender_id: user.id,
        text: caption.trim(),
        type: "text",
        created_at: new Date().toISOString(),
        created_at_ts: Date.now() + 1,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        avatar: user.user_metadata?.avatar_url || "https://ui-avatars.com/api/?name=U",
        isMe: true,
        status: "sending",
      };
      if (inputText.trim() === caption.trim()) {
        setInputText("");
      }
    }

    setMessages((prev) => {
      const additions = optimisticCapMsg ? [optimisticCapMsg, optimisticImgMsg] : [optimisticImgMsg];
      return [...additions, ...prev];
    });

    try {
      const prefix = `chat-images/${id}-${Date.now()}`;
      let url: string;

      const onProgress = (pct: number) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempImgId ? { ...m, upload_progress: pct } : m))
        );
      };

      if (finalUploadBlob) {
        url = await uploadBlobToR2(prefix, finalUploadBlob, onProgress);
      } else if (file) {
        url = await uploadBlobToR2(prefix, file, onProgress);
      } else if (base64) {
        url = await uploadImageToR2(prefix, base64, mimeType || "image/jpeg");
        onProgress(100);
      } else if (uri) {
        const resp = await fetch(uri);
        const blob = await resp.blob();
        url = await uploadBlobToR2(prefix, blob, onProgress);
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== tempImgId));
        return;
      }

      const msgsToSend: any[] = [
        {
          chat_id: id,
          sender_id: user.id,
          content: url,
          type: "image",
          reply_to_id: replyingTo?.id || null,
          reply_to_content: replyingTo?.text || null,
          reply_to_sender: replyingTo?.sender || null,
        },
      ];

      if (caption && caption.trim().length > 0) {
        msgsToSend.push({
          chat_id: id,
          sender_id: user.id,
          content: caption.trim(),
          type: "text",
          reply_to_id: replyingTo?.id || null,
          reply_to_content: replyingTo?.text || null,
          reply_to_sender: replyingTo?.sender || null,
        });
      }

      const { data: insertedMsgs, error: insertErr } = await supabase
        .from("messages")
        .insert(msgsToSend)
        .select("id, content, type, created_at, sender_id, reply_to_id, reply_to_content, reply_to_sender, custom_font, profiles(username, avatar_url)");

      if (!insertErr && insertedMsgs && insertedMsgs.length > 0) {
        const formatted = insertedMsgs.map(formatMsg);
        setMessages((prev) => {
          let updated = prev.filter(
            (m) => m.id !== tempImgId && (!optimisticCapMsg || m.id !== optimisticCapMsg.id)
          );
          const existingIds = new Set(updated.map((m) => m.id));
          const additions = formatted.filter((m) => !existingIds.has(m.id));
          const next = [...additions, ...updated];
          saveCachedMessages(id as string, next);
          return next;
        });
      } else if (insertErr) {
        console.error("Database insert failed:", insertErr);
        setMessages((prev) =>
          prev.map((m) => (m.id === tempImgId ? { ...m, status: "failed", upload_progress: undefined } : m))
        );
      }
      setReplyingTo(null);
    } catch (e: any) {
      console.error("Photo upload failed:", e);
      setMessages((prev) =>
        prev.map((m) => (m.id === tempImgId ? { ...m, status: "failed", upload_progress: undefined } : m))
      );
      alert("Failed to send photo: " + (e.message || e));
    }
  }, [photoPreview, id, user, replyingTo, formatMsg, inputText, photoCompressionMode, isDesktop]);

  const handleRetakePhoto = useCallback(() => {
    if (!isDesktop) tryRestoreFullscreenOnMobile();
    if (photoPreview?.previewUrl && photoPreview?.file && typeof URL !== "undefined" && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(photoPreview.previewUrl); } catch (e) {}
    }
    setPhotoPreview(null);
    setTimeout(() => {
      if (Platform.OS === "web") {
        setInAppCameraOpen(true);
      } else {
        handleMobileCameraCapture();
      }
    }, 120);
  }, [photoPreview, handleMobileCameraCapture, isDesktop]);

  const handleCancelPhoto = useCallback(() => {
    if (!isDesktop) tryRestoreFullscreenOnMobile();
    if (photoPreview?.previewUrl && photoPreview?.file && typeof URL !== "undefined" && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(photoPreview.previewUrl); } catch (e) {}
    }
    setPhotoPreview(null);
  }, [photoPreview, isDesktop]);

  const getLastSeen = useCallback((d?: string) => {
    if (!d) return "Offline";
    const diff = (Date.now() - new Date(d).getTime()) / 60000;
    if (diff < 5) return "Online";
    if (diff < 60) return `Last seen ${Math.floor(diff)}m ago`;
    if (diff < 1440) return `Last seen ${Math.floor(diff / 60)}h ago`;
    return `Last seen ${Math.floor(diff / 1440)}d ago`;
  }, []);


  const handleSendAlert = useCallback(async (alertData: any) => {
    if (!id || !user) return;
    await supabase.from("messages").insert({
      chat_id: id as string,
      sender_id: user.id,
      content: JSON.stringify(alertData),
      type: "alert"
    });
  }, [id, user]);

  const handleSendVoiceMessage = useCallback(async (blob: Blob, mimeType: string) => {
    if (!id || !user) return;
    setIsRecordingVoice(false);

    const cleanMime = (mimeType || blob.type || "audio/webm").split(";")[0].trim() || "audio/webm";
    const typedBlob = blob.type === cleanMime ? blob : new Blob([blob], { type: cleanMime });
    const localAudioUrl = Platform.OS === "web" ? URL.createObjectURL(typedBlob) : "";
    const tempId = `temp-${Date.now()}`;
    const curReply = replyingTo;
    const validReplyId = curReply?.id && !String(curReply.id).startsWith("temp-") ? curReply.id : null;
    setReplyingTo(null);

    const tempMsg: Message = {
      id: tempId,
      sender: user.user_metadata?.username || "Me",
      sender_id: user.id,
      text: localAudioUrl,
      type: "audio",
      created_at: new Date().toISOString(),
      created_at_ts: Date.now(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      avatar: user.user_metadata?.avatar_url || "https://ui-avatars.com/api/?name=U",
      isMe: true,
      status: "sending",
      client_id: tempId,
      reply_to_id: validReplyId,
      reply_to_content: curReply?.text || null,
      reply_to_sender: curReply?.sender || null,
    };

    setMessages(prev => [tempMsg, ...prev]);

    try {
      const publicUrl = await uploadBlobToR2(`voice-messages/${id}-${Date.now()}`, typedBlob);

      const { data, error } = await supabase.from("messages").insert({
        chat_id: id,
        sender_id: user.id,
        content: publicUrl,
        type: "audio",
        reply_to_id: validReplyId,
        reply_to_content: curReply?.text || null,
        reply_to_sender: curReply?.sender || null,
      }).select("id, created_at").single();

      if (error) {
        console.error("Voice insert failed:", error);
        setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: "failed" } : m));
        if (Platform.OS === "web") alert(`Voice message failed to save: ${error.message}`);
      } else if (data) {
        const serverTs = data.created_at ? new Date(data.created_at).getTime() : NaN;
        setMessages(prev => prev.map(m => m.id === tempId ? {
          ...m,
          id: data.id,
          client_id: tempId,
          text: publicUrl,
          status: "sent",
          ...(data.created_at && !isNaN(serverTs) ? { created_at: data.created_at, created_at_ts: serverTs } : {}),
        } : m));
      }
    } catch (err: any) {
      console.error("Voice upload error:", err);
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: "failed" } : m));
      if (Platform.OS === "web") alert(`Voice message could not be sent: ${err?.message || "upload failed"}`);
    }
  }, [id, user, replyingTo]);

  const handleRespondToAlert = useCallback(async (choice: string) => {
    if (!customAlert || !user || !id) return;
    const alertId = customAlert.messageId;
    const alertTitle = customAlert.title || "Custom Alert";
    const responderName = user.user_metadata?.username || user.email?.split("@")[0] || "User";

    setCustomAlert(null);

    if (alertId) {
      try {
        const handledStr = await AsyncStorage.getItem("@handled_alerts_set").catch(() => null);
        const arr = handledStr ? JSON.parse(handledStr) : [];
        if (!arr.includes(alertId)) {
          arr.push(alertId);
          await AsyncStorage.setItem("@handled_alerts_set", JSON.stringify(arr));
        }
        await supabase.from("messages").delete().eq("id", alertId);
      } catch (e) {}
    }

    if (typingChannelRef.current) {
      typingChannelRef.current.send({
        type: "broadcast",
        event: "alert_response",
        payload: {
          alertId,
          choice,
          title: alertTitle,
          responder: responderName,
        },
      });
    }

    await supabase.from("messages").insert({
      chat_id: id,
      sender_id: user.id,
      content: `📢 ${responderName} selected "${choice}" for "${alertTitle}"`,
      type: "system",
    });
  }, [customAlert, user, id]);

  const openChatInfo = useCallback((initialTab = "media", openVault = false) => {
    const safeChatId = (Array.isArray(id) ? id[0] : id) || currentChatId || "";
    router.push({
      pathname: "/chat-info",
      params: {
        id: safeChatId,
        isGroup: isGroup ? "true" : "false",
        targetUserId: targetUser?.id || "",
        targetUsername: targetUser?.username || "",
        targetDisplayName: targetUser?.display_name || "",
        targetNickname: targetUser?.nickname || (typeof name === "string" ? name : "") || "",
        targetAvatar: (targetUser?.id && chatAvatars[targetUser.id]) || targetUser?.avatar_url || "",
        targetBio: targetUser?.bio || "",
        groupName: groupChatData?.name || (typeof name === "string" ? name : "") || "",
        groupAvatar: groupChatData?.avatar_url || "",
        wallpaperUrl: chatSettings?.wallpaper_url || "",
        wallpaperBlur: String(chatSettings?.wallpaper_blur || 0),
        initialTab,
        openVault: openVault ? "true" : "false",
      },
    });
  }, [router, id, isGroup, targetUser, chatAvatars, name, groupChatData, chatSettings]);

  const handleOpenProfileFromIsland = useCallback(() => {
    setIsIslandExpanded(false);
    openChatInfo("media", false);
  }, [openChatInfo]);

  const handleOpenVaultFromIsland = useCallback(() => {
    // Tactile downward spring animation matching card expand physics
    RNAnimated.spring(islandAnim, {
      toValue: 2.35,
      friction: 7,
      tension: 90,
      useNativeDriver: false,
    }).start();

    setTimeout(() => {
      setIsIslandExpanded(false);
      openChatInfo("notes", true);
    }, 110);
  }, [openChatInfo, islandAnim]);

  const handleSelectMood = useCallback(async (emoji: string, text: string) => {
    if (!user || !id) return;
    const chatIdStr = (Array.isArray(id) ? id[0] : id) as string;
    const newMood: CoupleMood = {
      emoji,
      text,
      timestamp: Date.now(),
      userId: user.id,
      userName: (myProfile as any)?.nickname || myProfile?.display_name || user.email?.split("@")[0] || "User",
    };
    setMyMood(newMood);
    await saveMyMood(chatIdStr, newMood);
    setIsMoodPickerOpen(false);

    if (typingChannelRef.current) {
      typingChannelRef.current.send({
        type: "broadcast",
        event: "mood_update",
        payload: { mood: newMood, sender_id: user.id },
      });
    }
  }, [user, id, myProfile]);

  const handleClearMyMood = useCallback(async () => {
    if (!user || !id) return;
    const chatIdStr = (Array.isArray(id) ? id[0] : id) as string;
    setMyMood(null);
    await clearMyMood(chatIdStr);
    setIsMoodPickerOpen(false);

    if (typingChannelRef.current) {
      typingChannelRef.current.send({
        type: "broadcast",
        event: "mood_update",
        payload: { mood: null, sender_id: user.id },
      });
    }
  }, [user, id]);

  const infoSpringAnim = useRef(new RNAnimated.Value(0)).current;

  const handleOpenChatInfoWithSpring = useCallback(() => {
    RNAnimated.sequence([
      RNAnimated.timing(infoSpringAnim, {
        toValue: 1,
        duration: 120,
        easing: Easing.out(Easing.ease),
        useNativeDriver: false,
      }),
      RNAnimated.timing(infoSpringAnim, {
        toValue: 0,
        duration: 100,
        useNativeDriver: false,
      }),
    ]).start();

    setTimeout(() => {
      openChatInfo();
    }, 60);
  }, [openChatInfo, infoSpringAnim]);

  const handleSaveMessageToMemories = useCallback(async (msg: any) => {
    if (!id || !user || !msg) return;
    try {
      const mediaType = msg.type === "image" ? "image" : msg.type === "video" ? "video" : msg.type === "audio" ? "audio" : "text";
      const mediaUrl = (msg.type === "image" || msg.type === "video" || msg.type === "audio") ? msg.text : null;
      const caption = (msg.type === "text" || !msg.type) ? msg.text : (msg.reply_to_content || "");
      const title = msg.type === "image" ? "Photo Memory" : msg.type === "audio" ? "Voice Note Memory" : `Memory from ${msg.sender || "Chat"}`;

      await addMemory(id as string, user.id, {
        title,
        caption,
        media_url: mediaUrl,
        media_type: mediaType,
        original_message_id: msg.id,
        sender_name: msg.sender,
      });

      showThinkingNotification("Saved to Memories 💕");
    } catch (e) {
      console.error("Failed to save memory:", e);
    }
  }, [id, user, showThinkingNotification]);

  const handleSaveMessageToNotes = useCallback(async (msg: any) => {
    if (!id || !user || !msg) return;
    try {
      const textContent = typeof msg.text === "string" ? msg.text : JSON.stringify(msg.text || "");
      const noteTitle = `Note from ${msg.sender || "Chat"}`;

      await saveNote(id as string, user.id, {
        title: noteTitle,
        content: textContent,
        color: "#5865F2",
      });

      showThinkingNotification("Pinned to Notes & Vault 📝");
    } catch (e) {
      console.error("Failed to save note:", e);
    }
  }, [id, user, showThinkingNotification]);

  // Message context action listener
  useEffect(() => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const handleMessageAction = (e: any) => {
        const { action, message } = e.detail || {};
        if (!message) return;
        if (action === "reply") {
          setReplyingTo({ id: message.id, text: message.text, sender: message.sender });
        } else if (action === "pin") {
          handlePinMessage(message);
        } else if (action === "edit") {
          setEditingMsgId(message.id);
          setInputText(message.text);
        } else if (action === "delete") {
          deleteMessage(message.id);
        } else if (action === "profile") {
          openChatInfo();
        } else if (action === "save_memory") {
          handleSaveMessageToMemories(message);
        } else if (action === "save_note") {
          handleSaveMessageToNotes(message);
        }
      };

      window.addEventListener("ala_message_action" as any, handleMessageAction);
      return () => window.removeEventListener("ala_message_action" as any, handleMessageAction);
    }
  }, [handlePinMessage, deleteMessage, openChatInfo, handleSaveMessageToMemories, handleSaveMessageToNotes]);

  // Fluid screen entrance slide animation (works across Web/PWA/mobile browsers)
  const screenSlideAnim = useRef(new RNAnimated.Value(Platform.OS === "web" ? 44 : 0)).current;
  const screenFadeAnim = useRef(new RNAnimated.Value(Platform.OS === "web" ? 0 : 1)).current;

  useEffect(() => {
    if (Platform.OS === "web") {
      RNAnimated.parallel([
        RNAnimated.spring(screenSlideAnim, {
          toValue: 0,
          friction: 8,
          tension: 70,
          useNativeDriver: false,
        }),
        RNAnimated.timing(screenFadeAnim, {
          toValue: 1,
          duration: 220,
          useNativeDriver: false,
        }),
      ]).start();
    }
  }, [screenSlideAnim, screenFadeAnim]);

  const handleGoBack = useCallback(() => {
    if (Platform.OS === "web") {
      RNAnimated.parallel([
        RNAnimated.timing(screenSlideAnim, {
          toValue: 44,
          duration: 180,
          easing: Easing.in(Easing.ease),
          useNativeDriver: false,
        }),
        RNAnimated.timing(screenFadeAnim, {
          toValue: 0,
          duration: 160,
          useNativeDriver: false,
        }),
      ]).start(() => {
        if (router.canGoBack()) router.back();
        else router.replace("/");
      });
    } else {
      if (router.canGoBack()) router.back();
      else router.replace("/");
    }
  }, [router, screenSlideAnim, screenFadeAnim]);

  // Escape key handler to exit chat to home or close active modals
  useEffect(() => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape" || e.keyCode === 27) {
          if (infoVisible) { setInfoVisible(false); return; }
          if (settingsVisible) { setSettingsVisible(false); return; }
          if (emojiOpen) { setEmojiOpen(false); return; }
          if (stickerPickerOpen) { setStickerPickerOpen(false); return; }
          if (fontPickerOpen) { setFontPickerOpen(false); return; }
          if (imageViewerUrl) { setImageViewerUrl(null); return; }
          
          handleGoBack();
        }
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [infoVisible, settingsVisible, emojiOpen, stickerPickerOpen, fontPickerOpen, imageViewerUrl, handleGoBack]);

  const renderMessage = useCallback(({ item, index }: { item: Message; index: number }) => {
    return (
      <MessageRow isAmoled={isAmoled} styles={styles} theme={theme}
        item={item} index={index} messages={messages} targetUser={targetUser} chatSettings={chatSettings}
        isGroup={isGroup}
        setReplyingTo={setReplyingTo}
        setEditingMsgId={setEditingMsgId} setInputText={setInputText} deleteMessage={deleteMessage}
        handleApplyWallpaper={handleApplyWallpaper} setSettingsVisible={setSettingsVisible} setImageViewerUrl={setImageViewerUrl}
        setPdfViewerUrl={setPdfViewerUrl} setPdfViewerTitle={setPdfViewerTitle}
        handlePinMessage={handlePinMessage}
        isHighlighted={highlightedMsgId === item.id}
        isDeleting={Boolean(deletingMsgIds[item.id])}
        onFinishDelete={finalizeDeleteMessage}
        onScrollToMessage={scrollToAndHighlightMessage}
        chatAvatars={chatAvatars}
        isDesktop={isDesktop}
        chatBlurTargetRef={chatBlurTargetRef}
        msgReactions={reactionsMap[item.id] || null}
        currentUserId={user?.id || ""}
        onReactToMessage={handleReactToMessage}
      />
    );
  }, [messages, targetUser, chatSettings, isGroup, handleApplyWallpaper, deleteMessage, finalizeDeleteMessage, deletingMsgIds, handlePinMessage, highlightedMsgId, scrollToAndHighlightMessage, chatAvatars, isAmoled, styles, theme, isDesktop, reactionsMap, user?.id, handleReactToMessage]);

  const listExtraData = useMemo(
    () => ({ deletingMsgIds, highlightedMsgId, reactionsMap, partnerLastReadAt: targetUser?.last_read_at || null }),
    [deletingMsgIds, highlightedMsgId, reactionsMap, targetUser?.last_read_at]
  );

  const screenRadius = (styles.container as any)?.borderRadius ?? theme.screenRadius ?? 0;

  const chatViewContent = (
    <RNAnimated.View
      style={{
        flex: 1,
        flexGrow: 1,
        flexShrink: 0,
        height: "100%",
        maxHeight: "100%",
        backgroundColor: (isAmoled || showWallpaper) ? "#000000" : theme.background,
        overflow: "hidden",
        borderRadius: screenRadius,
        opacity: screenFadeAnim,
        transform: [{ translateX: screenSlideAnim }],
      }}
    >
      <FloatingHearts active={floatingHeartsActive} onComplete={() => setFloatingHeartsActive(false)} />

      <SleepyByeBlocker
        chatId={currentChatId}
        visible={!!(chatBlockedUntil && new Date(chatBlockedUntil).getTime() > Date.now())}
        blockedUntil={chatBlockedUntil}
        quote={chatBlockQuote}
        targetUsername={myProfile?.display_name || myProfile?.username || user?.user_metadata?.username || user?.user_metadata?.name || "sleepyhead"}
        currentUserId={user?.id || ""}
        currentUserName={myDisplayName}
        notes={sleepyByeNotes}
        partnerTypingName={sleepyPartnerTypingName}
        partnerTypingMode={sleepyPartnerTypingMode}
        auroraPulseKey={sleepyAuroraPulseKey}
        onSendNote={handleSendSleepyByeNote}
        onNoteTyping={handleSleepyByeNoteTyping}
        onUnlocked={() => {
          setChatBlockedUntil(null);
          setChatBlockQuote(null);
          setChatBlockedByMsgId(null);
          setSleepyByeNotes({ firstNote: null, replyNote: null });
          setSleepyPartnerTypingName(null);
          setSleepyPartnerTypingMode(null);
          // 60s cooldown so unlocking or dismissing doesn't immediately re-trap users while allowing re-testing
          const now = Date.now();
          const COOLDOWN_DURATION = 60 * 1000;
          lastBlockTimeRef.current = now;
          cooldownUntilRef.current = now + COOLDOWN_DURATION;
          const cdRecord = { cooldownUntil: cooldownUntilRef.current, lastBlockedAt: now };

          if (Platform.OS === "web" && typeof window !== "undefined") {
            window.localStorage.removeItem(`@sleepy_bye_block_${currentChatId}`);
            window.localStorage.setItem(`@sleepy_bye_cooldown_${currentChatId}`, JSON.stringify(cdRecord));
          }
          AsyncStorage.removeItem(`@sleepy_bye_block_${currentChatId}`).catch(() => {});
          AsyncStorage.setItem(`@sleepy_bye_cooldown_${currentChatId}`, JSON.stringify(cdRecord)).catch(() => {});

          supabase.from("chats").update({
            blocked_until: null,
            block_quote: null,
            blocked_by_msg_id: null,
          }).eq("id", currentChatId).then(() => {}, () => {});
        }}
      />
      <BlurTargetView ref={chatBlurTargetRef} style={StyleSheet.absoluteFill}>
        {showWallpaper ? (
          <ParallaxWallpaper
            uri={chatSettings!.wallpaper_url}
            zoom={chatSettings?.wallpaper_zoom || 1}
            blur={chatSettings?.wallpaper_blur || 0}
            dim={chatSettings?.wallpaper_dim || 0}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: isAmoled ? "#000000" : theme.background }]} />
        )}
      </BlurTargetView>
      {/* Night Screen Soft Dim & Contrast Reduction Overlay */}
      {((chatSettings?.screen_dim || 0) > 0) && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: "#000000",
              opacity: Math.min(0.72, Math.max(0, (chatSettings.screen_dim || 0) * 0.75)),
              zIndex: 35,
            },
          ]}
        />
      )}
      <View
        style={[
          styles.container,
          { backgroundColor: "transparent" },
        ]}
      >
        {(isIslandExpanded || callState.status !== "idle") && (
          <Pressable
            style={[StyleSheet.absoluteFill, { zIndex: 45 }]}
            onPress={() => {
              if (callState.status === "idle") {
                setIsIslandExpanded(false);
              }
            }}
          />
        )}
        <AppleIntelligenceGlow visible={(!!thinkingOfYou && !isHeartPreparing) || loveGlowActive || thinkingIslandPhase === "thinking_expanded"} screenRadius={screenRadius} />
        <View
          pointerEvents="box-none"
          style={[
            styles.floatingHeaderWrapper,
            { paddingTop: headerPaddingTop, zIndex: 100 },
            !isDesktop && notchConfig.mode === "edge_dot" && { paddingLeft: 16 },
          ]}
        >
          {notchConfig.cameraTargetGuide && !isDesktop && (
            <DynamicCameraGuide topOffset={notchConfig.topOffset} />
          )}
          {!isSearchActive ? (
            <RNAnimated.View
              style={{
                flexDirection: "row",
                alignItems: isDynamicIslandActive ? "flex-start" : "center",
                flex: 1,
                gap: (isDynamicIslandActive && (isIslandExpanded || callState.status !== "idle" || isBatteryAlertActive)) ? 0 : 8,
                opacity: searchHeaderAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              }}
            >
              {/* Left Pill (Back / Sidebar) - Springs away to the left */}
              <RNAnimated.View style={leftPillAnimatedStyle}>
                {isDesktop ? (
                  <TouchableOpacity
                    {...alaGlassHostProps}
                    onPress={toggleSidebar}
                    style={[
                      styles.headerPill,
                      styles.headerBackPill,
                      headerGlassStyle,
                      alaGlassHostStyle,
                    ]}
                    activeOpacity={0.7}
                    accessibilityLabel={sidebarCollapsed ? "Expand sidebar" : "Minimize sidebar"}
                  >
                    <AlaGlassLayer {...chatChromeGlass} swell={true} pull={true} />
                    {sidebarCollapsed ? (
                      <PanelLeftOpen size={22} color={headerIconColor} />
                    ) : (
                      <PanelLeftClose size={22} color={headerIconColor} />
                    )}
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    {...alaGlassHostProps}
                    onPress={handleGoBack}
                    style={[
                      styles.headerPill,
                      styles.headerBackPill,
                      headerGlassStyle,
                      isDynamicIslandActive && {
                        height: effectivePillHeight,
                        width: effectivePillHeight,
                        borderRadius: effectivePillHeight / 2,
                      },
                      alaGlassHostStyle,
                    ]}
                    activeOpacity={0.7}
                    accessibilityLabel="Back"
                  >
                    <AlaGlassLayer {...chatChromeGlass} swell={true} pull={true} />
                    {Platform.OS !== "web" && (
                      <BlurView
                        pointerEvents="none"
                        blurTarget={chatBlurTargetRef}
                        blurMethod="dimezisBlurView"
                        experimentalBlurMethod="dimezisBlurView"
                        blurReductionFactor={4}
                        intensity={Platform.OS === "android" ? 45 : 30}
                        tint={isAmoled || showWallpaper || (theme.id !== "light" && theme.id !== "pink") ? "dark" : "light"}
                        style={StyleSheet.absoluteFill}
                      />
                    )}
                    <View style={{ zIndex: 2 }} pointerEvents="none">
                      <ChevronLeft size={24} color={headerIconColor} />
                    </View>
                  </TouchableOpacity>
                )}
              </RNAnimated.View>

              {/* Center Dynamic Island - Pure black on mobile; Liquid Glass on desktop at rest */}
              <RNAnimated.View
                {...(isDesktop && !(isDynamicIslandActive || isHeartGlowing || isHeartPreparing || thinkingIslandPhase === "reveal" || isBatteryAlertActive) ? alaGlassHostProps : {})}
                style={[
                  styles.headerPill,
                  styles.headerProfilePill,
                  headerGlassStyle,
                  (isDynamicIslandActive || isHeartGlowing || isHeartPreparing || thinkingIslandPhase === "reveal" || isBatteryAlertActive) && {
                    backgroundColor: "#000000",
                    position: "relative",
                    zIndex: 10000,
                    borderColor: isBatteryAlertActive
                      ? batteryIslandAlert?.severity === "critical"
                        ? "rgba(239, 68, 68, 0.58)"
                        : "rgba(245, 158, 11, 0.5)"
                      : (isHeartGlowing || thinkingIslandPhase === "reveal")
                        ? "rgba(244, 63, 94, 0.38)"
                        : "rgba(255, 255, 255, 0.14)",
                    overflow: isHeartPreparing ? "visible" : "hidden",
                    ...((isIslandExpanded || callState.status !== "idle" || thinkingIslandPhase === "reveal" || isBatteryAlertActive) ? { paddingLeft: 0, paddingRight: 0 } : {}),
                    ...(isBatteryAlertActive && (!isDynamicIslandActive || !notchConfig.dynamicAnimationsEnabled)
                      ? { height: 54, borderRadius: 27, paddingLeft: 0, paddingRight: 0 }
                      : {}),
                    ...(Platform.OS === "web" ? {
                      backdropFilter: "none",
                      WebkitBackdropFilter: "none",
                      boxShadow: isBatteryAlertActive
                        ? batteryIslandAlert?.severity === "critical"
                          ? "0 6px 28px rgba(239, 68, 68, 0.35), 0 0 14px rgba(239, 68, 68, 0.22)"
                          : "0 6px 26px rgba(245, 158, 11, 0.28), 0 0 12px rgba(245, 158, 11, 0.18)"
                        : isHeartGlowing
                          ? "0 4px 25px rgba(244, 63, 94, 0.35), 0 0 12px rgba(244, 63, 94, 0.2)"
                          : "0 4px 20px rgba(0, 0, 0, 0.45)",
                    } : {}),
                  },
                  isDesktop && !(isDynamicIslandActive || isHeartGlowing || isHeartPreparing || thinkingIslandPhase === "reveal" || isBatteryAlertActive)
                    ? alaGlassHostStyle
                    : null,
                  centerIslandAnimatedStyle,
                  {
                    transform: [
                      ...(centerIslandAnimatedStyle.transform || []),
                      {
                        scale: infoSpringAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 1.05],
                        }),
                      },
                    ],
                  },
                ]}
              >
                {isDesktop && !(isDynamicIslandActive || isHeartGlowing || isHeartPreparing || thinkingIslandPhase === "reveal" || isBatteryAlertActive) && (
                  <AlaGlassLayer {...chatChromeGlass} />
                )}
                {isHeartPreparing && (
                  <RNAnimated.View
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      {
                        opacity: pillBorderGlowAnim,
                        borderRadius: isDynamicIslandActive ? baseH / 2 : 9999,
                        borderWidth: 1.5,
                        borderColor: "rgba(244, 114, 182, 0.78)",
                        ...(Platform.OS === "web" ? {
                          boxShadow: "0 0 18px rgba(244, 114, 182, 0.65), 0 0 36px rgba(244, 63, 94, 0.35), inset 0 0 12px rgba(244, 114, 182, 0.22)",
                        } : {
                          shadowColor: "#f472b6",
                          shadowOffset: { width: 0, height: 0 },
                          shadowOpacity: 0.75,
                          shadowRadius: 16,
                        }),
                      },
                    ]}
                  />
                )}
                {callState.status === "idle" && thinkingIslandPhase === "reveal" ? (
                  <View
                    style={{
                      flex: 1,
                      width: "100%",
                      height: "100%",
                      alignItems: "center",
                      justifyContent: "center",
                      paddingHorizontal: 22,
                      paddingVertical: 14,
                      backgroundColor: "#000000",
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 8,
                      }}
                    >
                      <Heart size={15} color="#f472b6" fill="#f472b6" />
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "700",
                          letterSpacing: 0.8,
                          textTransform: "uppercase",
                          color: "rgba(251, 207, 232, 0.9)",
                        }}
                      >
                        Thinking of You
                      </Text>
                    </View>
                    <BlurRevealShimmerText
                      text={`${thinkingDisplayName} would like to know that they are thinking about you`}
                      letterDelay={22}
                      revealDuration={0.9}
                      shimmerDelay={300}
                      shimmerFadeIn={500}
                      shimmerDuration={4}
                      shimmerGradient="linear-gradient(100deg, rgba(255,255,255,0.75) 20%, #ffffff 42%, #f472b6 52%, #fbcfe8 60%, rgba(255,255,255,0.75) 82%)"
                      style={{
                        fontSize: 15,
                        fontWeight: "600",
                        color: "rgba(255, 255, 255, 0.96)",
                        textAlign: "center",
                        letterSpacing: 0.2,
                        lineHeight: Platform.OS === "web" ? "22px" : 22,
                        ...(Platform.OS === "web"
                          ? { textShadow: "0 0 18px rgba(244, 114, 182, 0.45)" }
                          : {}),
                      }}
                    />
                  </View>
                ) : isHeartGlowing ? (
                  <TouchableOpacity
                    style={{
                      flex: 1,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: isDynamicIslandActive && thinkingOfYou?.leftText && thinkingOfYou?.rightText ? 0 : 8,
                      width: "100%",
                      height: "100%",
                      paddingHorizontal: isDynamicIslandActive && thinkingOfYou?.leftText && thinkingOfYou?.rightText ? 10 : 14,
                    }}
                    activeOpacity={0.85}
                    onPress={() => {
                      if (isDynamicIslandActive) {
                        setIsIslandExpanded((prev) => !prev);
                      } else {
                        handleOpenChatInfoWithSpring();
                      }
                    }}
                  >
                    {isDynamicIslandActive && thinkingOfYou?.leftText && thinkingOfYou?.rightText ? (
                      <>
                        {/* Left wing: "Thinking" hugging the left side of the camera hole */}
                        <View
                          style={{
                            flex: 1,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "flex-end",
                            overflow: "hidden",
                            paddingRight: 6,
                          }}
                        >
                          <ShinyText
                            text={thinkingOfYou.leftText}
                            speed={1.6}
                            color="#f43f5e"
                            shineColor="#ffffff"
                            spread={120}
                            style={[
                              {
                                fontSize: 12,
                                fontWeight: "700",
                                letterSpacing: 0.15,
                                color: "#f43f5e",
                                textAlign: "right",
                                ...(Platform.OS === "web"
                                  ? { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }
                                  : {}),
                              },
                              chatSettings?.font_family && chatSettings.font_family !== "system"
                                ? { fontFamily: chatSettings.font_family }
                                : {},
                            ]}
                          />
                        </View>

                        {/* Center dead-zone spacer aligned to the camera punch-hole */}
                        <View style={{ width: 44 }} />

                        {/* Right wing: "of you" + heart hugging the right side of the camera hole */}
                        <View
                          style={{
                            flex: 1,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "flex-start",
                            gap: 5,
                            overflow: "hidden",
                            paddingLeft: 6,
                          }}
                        >
                          <ShinyText
                            text={thinkingOfYou.rightText}
                            speed={1.6}
                            color="#f43f5e"
                            shineColor="#ffffff"
                            spread={120}
                            style={[
                              {
                                fontSize: 12,
                                fontWeight: "700",
                                letterSpacing: 0.15,
                                color: "#f43f5e",
                                textAlign: "left",
                                ...(Platform.OS === "web"
                                  ? { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }
                                  : {}),
                              },
                              chatSettings?.font_family && chatSettings.font_family !== "system"
                                ? { fontFamily: chatSettings.font_family }
                                : {},
                            ]}
                          />
                          <RNAnimated.View style={{ transform: [{ scale: heartAnim }] }}>
                            <Heart size={14} color="#f43f5e" fill="#f43f5e" />
                          </RNAnimated.View>
                        </View>
                      </>
                    ) : (
                      <>
                        <RNAnimated.View style={{ transform: [{ scale: heartAnim }] }}>
                          <Heart size={18} color="#f43f5e" fill="#f43f5e" />
                        </RNAnimated.View>
                        <View style={{ flexShrink: 1, overflow: "hidden" }}>
                          <ShinyText
                            text={thinkingOfYou?.text || "Thinking of you..."}
                            speed={1.6}
                            color="#f43f5e"
                            shineColor="#ffffff"
                            spread={120}
                            style={[
                              {
                                fontSize: 13,
                                fontWeight: "700",
                                letterSpacing: 0.2,
                                color: "#f43f5e",
                                ...(Platform.OS === "web"
                                  ? { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }
                                  : {}),
                              },
                              chatSettings?.font_family && chatSettings.font_family !== "system"
                                ? { fontFamily: chatSettings.font_family }
                                : {},
                            ]}
                          />
                        </View>
                      </>
                    )}
                  </TouchableOpacity>
                ) : (callState.status === "idle" && batteryIslandAlert && !isIslandExpanded) ? (
                  <DynamicIslandLowBatteryView
                    alert={batteryIslandAlert}
                    onDismiss={() => setBatteryIslandAlert(null)}
                  />
                ) : (callState.status !== "idle" || isIslandExpanded) ? (
                  <DynamicIslandExpandedView
                    targetUser={targetUser}
                    isTargetOnline={isTargetOnline}
                    lastSeenText={formatLastSeenText(targetUser, isTargetOnline)}
                    partnerMood={partnerMood}
                    myMood={myMood}
                    onOpenMoodPicker={() => setIsMoodPickerOpen(true)}
                    theme={theme}
                    audioState={audioState}
                    isTyping={isTyping}
                    typingUsername={typingUsername}
                    isCalling={callState.status !== "idle"}
                    callDuration={callState.duration}
                    callType={callState.callType}
                    callStatus={callState.status}
                    callIsMuted={callState.isMuted}
                    callIsVideoOff={callState.isVideoOff}
                    localStream={callState.localStream}
                    remoteStream={callState.remoteStream}
                    audioVolume={callState.audioVolume}
                    radarDistanceKm={radarDistanceKm}
                    radarBearing={radarBearing}
                    radarLastUpdated={radarLastUpdated}
                    radarPartnerLoc={radarPartnerLoc}
                    onRefreshRadar={() => refreshRadarLocation(true)}
                    onStartCall={(type) => {
                      if (!targetUser?.id) return;
                      initiateCall({
                        chatId: (currentChatId || id) as string,
                        callerId: user?.id || "",
                        callerName: (myProfile as any)?.nickname || myProfile?.display_name || myProfile?.username || user?.email?.split("@")[0] || "User",
                        callerAvatar: myProfile?.avatar_url,
                        partnerId: targetUser.id,
                        partnerName: targetUser.nickname || targetUser.display_name || targetUser.username || name || "Partner",
                        partnerAvatar: (targetUser.id && chatAvatars[targetUser.id]) || targetUser.avatar_url,
                        callType: type,
                      });
                    }}
                    onAcceptCall={() => {
                      acceptIncomingCall();
                    }}
                    onRejectCall={() => {
                      rejectIncomingCall();
                    }}
                    onEndCall={() => {
                      endActiveCall();
                    }}
                    onToggleMute={() => {
                      toggleMicMute();
                    }}
                    onToggleVideo={() => {
                      toggleVideoCamera();
                    }}
                    onHeartPing={triggerHeartPing}
                    onOpenVault={handleOpenVaultFromIsland}
                    onOpenChatInfo={handleOpenProfileFromIsland}
                    onCollapse={() => setIsIslandExpanded(false)}
                    blurTarget={chatBlurTargetRef}
                    selfBattery={myBattery}
                    partnerBattery={!isGroup ? partnerBattery : null}
                  />
                ) : (
                  <TouchableOpacity 
                    style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
                    onPress={() => {
                      if (isDynamicIslandActive) {
                        setIsIslandExpanded((prev) => !prev);
                      } else {
                        handleOpenChatInfoWithSpring();
                      }
                    }}
                    activeOpacity={0.85}
                  >
                    {isGroup ? (
                      <View style={[styles.floatingAvatar, { backgroundColor: isAmoled ? '#222' : theme.accent, justifyContent: "center", alignItems: "center" }]}>
                        <Users size={18} color="#fff" />
                      </View>
                    ) : ((targetUser?.id && chatAvatars[targetUser.id]) || targetUser?.avatar_url) ? (
                      <Image source={{ uri: (targetUser?.id && chatAvatars[targetUser.id]) || targetUser?.avatar_url }} style={styles.floatingAvatar} />
                    ) : (
                      <View style={[styles.floatingAvatar, { backgroundColor: isAmoled ? '#222' : theme.accent, justifyContent: "center", alignItems: "center" }]}>
                        <User size={18} color="#fff" />
                      </View>
                    )}
                    <View style={{ flex: 1, marginLeft: 10, justifyContent: 'center' }}>
                      <Text 
                        style={[
                          styles.headerTitle, 
                          { color: (isDynamicIslandActive || isHeartGlowing || isAmoled) ? "#ffffff" : (theme.id === "light" ? "#111111" : theme.id === "pink" ? "#5c0a2e" : "#ffffff") },
                          chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {}
                        ]} 
                        numberOfLines={1}
                      >
                        {isGroup ? (groupChatData?.name || name || "Group Chat") : (targetUser?.nickname || targetUser?.display_name || targetUser?.username || name || "chat")}
                      </Text>
                      {isDynamicIslandActive && notchConfig.dynamicAnimationsEnabled && audioState.isPlaying ? (
                        <Text style={[styles.lastSeenText, { color: "#10b981", fontWeight: "600" }]} numberOfLines={1}>
                          {audioState.title ? `Playing ${audioState.title}...` : "Playing audio letter..."}
                        </Text>
                      ) : isDynamicIslandActive && notchConfig.dynamicAnimationsEnabled && isTyping ? (
                        <Text style={[styles.lastSeenText, { color: theme.accent || "#5865F2", fontWeight: "600" }]} numberOfLines={1}>
                          {isGroup && typingUsername ? `${typingUsername} is typing` : "typing"}
                        </Text>
                      ) : isGroup ? (
                        <Text style={[styles.groupSubtitle, (isDynamicIslandActive || isHeartGlowing) && { color: "rgba(255,255,255,0.68)" }, chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {}]}>
                          {groupMemberCount > 0 ? `${groupMemberCount} members` : "Group"}
                        </Text>
                      ) : targetUser ? (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "nowrap" }}>
                          <Text 
                            style={[
                              styles.lastSeenText, 
                              !isTargetOnline && styles.offlineText,
                              !isTargetOnline && (isDynamicIslandActive || isHeartGlowing) && { color: "rgba(255,255,255,0.68)" },
                              chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {}
                            ]}
                            numberOfLines={1}
                          >
                            {formatLastSeenText(targetUser, isTargetOnline)}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Dynamic Island Animated Indicator on the Right Side */}
                    {isDynamicIslandActive && notchConfig.dynamicAnimationsEnabled && audioState.isPlaying ? (
                      <View style={{ marginRight: 8 }}>
                        <DynamicEqualizerBars color="#10b981" active={true} />
                      </View>
                    ) : isDynamicIslandActive && notchConfig.dynamicAnimationsEnabled && isTyping ? (
                      <View style={{ marginRight: 8 }}>
                        <DynamicTypingDots color={theme.accent || "#5865F2"} active={true} />
                      </View>
                    ) : null}
                  </TouchableOpacity>
                )}
              </RNAnimated.View>

              {/* Right Pill (Heart & More) - Springs away to the right */}
              <RNAnimated.View style={rightPillAnimatedStyle}>
                <View
                  {...alaGlassHostProps}
                  style={[
                    styles.headerPill,
                    styles.headerActionsPill,
                    headerGlassStyle,
                    isDynamicIslandActive && {
                      height: effectivePillHeight,
                      borderRadius: effectivePillHeight / 2,
                      ...(isHeartGlowing && !isGroup
                        ? { width: effectivePillHeight, paddingHorizontal: 0, justifyContent: "center" }
                        : {}),
                    },
                    alaGlassHostStyle,
                  ]}
                >
                  <AlaGlassLayer {...chatChromeGlass} />
                  {Platform.OS !== "web" && (
                    <BlurView
                      blurTarget={chatBlurTargetRef}
                      blurMethod="dimezisBlurView"
                      experimentalBlurMethod="dimezisBlurView"
                      blurReductionFactor={4}
                      intensity={Platform.OS === "android" ? 45 : 30}
                      tint={isAmoled || showWallpaper || (theme.id !== "light" && theme.id !== "pink") ? "dark" : "light"}
                      style={StyleSheet.absoluteFill}
                    />
                  )}
                  {!isGroup && (
                    <TouchableOpacity
                      style={[
                        styles.floatingIconBtn,
                        (isHeartPreparing || isHeartGlowing) && {
                          backgroundColor: "rgba(244, 63, 94, 0.22)",
                          borderRadius: 9999,
                        }
                      ]}
                      onPress={triggerHeartPing}
                      activeOpacity={0.7}
                      accessibilityLabel="Send heart ping"
                    >
                      <RNAnimated.View style={{
                        transform: [{ scale: heartAnim }],
                      }}>
                        <Heart
                          size={20}
                          color="#f43f5e"
                          fill={(isHeartPreparing || isHeartGlowing || chatSettings?.anniversary_date) ? "#f43f5e" : (theme.id === "pink" ? "#f472b6" : "rgba(244, 63, 94, 0.35)")}
                        />
                      </RNAnimated.View>
                    </TouchableOpacity>
                  )}

                  {!(isHeartGlowing && !isGroup) && (
                    <TouchableOpacity
                      style={styles.floatingIconBtn}
                      onPress={() => (moreMenuVisible ? closeMoreMenu() : openMoreMenu())}
                      activeOpacity={0.7}
                      accessibilityLabel="More options"
                    >
                      <MoreVertical size={20} color={headerIconColor} />
                    </TouchableOpacity>
                  )}
                </View>
              </RNAnimated.View>
            </RNAnimated.View>
          ) : (
            <RNAnimated.View
              {...alaGlassHostProps}
              style={[
                styles.headerPill,
                headerGlassStyle,
                {
                  flex: 1,
                  height: effectivePillHeight,
                  paddingHorizontal: 8,
                  flexDirection: "row",
                  alignItems: "center",
                  opacity: searchHeaderAnim,
                  transform: [
                    {
                      scale: searchHeaderAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.96, 1],
                      }),
                    },
                  ],
                },
                alaGlassHostStyle,
              ]}
            >
              <AlaGlassLayer {...chatChromeGlass} />
              <TouchableOpacity
                onPress={closeSearch}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  justifyContent: "center",
                  alignItems: "center",
                  marginRight: 4,
                }}
                activeOpacity={0.7}
                accessibilityLabel="Close search"
              >
                <ChevronLeft size={22} color={headerIconColor} />
              </TouchableOpacity>

              <Search size={18} color={theme.textMuted} style={{ marginRight: 6 }} />

              <TextInput
                ref={searchInputRef}
                style={{
                  flex: 1,
                  height: 40,
                  color: headerTextColor,
                  fontSize: 15,
                  fontFamily: "Josefin Sans",
                  paddingVertical: 0,
                  paddingHorizontal: 0,
                  outlineStyle: "none",
                } as any}
                placeholder="Search messages..."
                placeholderTextColor={theme.textMuted}
                value={searchQuery}
                onChangeText={handleSearchChange}
                onSubmitEditing={handleNextMatch}
                autoFocus
                returnKeyType="search"
              />

              {searchQuery.trim().length > 0 && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                  {isSearchingDb ? (
                    <ActivityIndicator size="small" color={theme.accent || "#5865F2"} style={{ marginHorizontal: 6 }} />
                  ) : (
                    <Text
                      style={{
                        fontSize: 12,
                        fontFamily: "Josefin Sans",
                        color: theme.textMuted,
                        marginHorizontal: 4,
                      }}
                    >
                      {searchMatches.length > 0
                        ? `${currentMatchIdx + 1}/${searchMatches.length}`
                        : "0 found"}
                    </Text>
                  )}

                  <TouchableOpacity
                    onPress={handlePrevMatch}
                    disabled={searchMatches.length === 0}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      justifyContent: "center",
                      alignItems: "center",
                      opacity: searchMatches.length === 0 ? 0.3 : 1,
                    }}
                    accessibilityLabel="Previous match"
                  >
                    <ChevronUp size={18} color={headerIconColor} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleNextMatch}
                    disabled={searchMatches.length === 0}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      justifyContent: "center",
                      alignItems: "center",
                      opacity: searchMatches.length === 0 ? 0.3 : 1,
                    }}
                    accessibilityLabel="Next match"
                  >
                    <ChevronDown size={18} color={headerIconColor} />
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity
                onPress={() => {
                  if (searchQuery) {
                    handleSearchChange("");
                  } else {
                    closeSearch();
                  }
                }}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  justifyContent: "center",
                  alignItems: "center",
                  marginLeft: 2,
                }}
                activeOpacity={0.7}
                accessibilityLabel="Clear query or close"
              >
                <X size={17} color={theme.textMuted} />
              </TouchableOpacity>
            </RNAnimated.View>
          )}
        </View>

        {/* ANNIVERSARY COUNTDOWN / UNLOCK PILL (ONLY FOR PAIRED COUPLE) */}
        {anniversaryPairing && (
          <View
            style={[
              styles.anniversaryPillAnchor,
              { top: headerPaddingTop + effectivePillHeight + 6 },
            ]}
            pointerEvents="box-none"
          >
            {(() => {
              const isSenderOfPair = Boolean(user && anniversaryPairing && user.id === anniversaryPairing.sender_id);
              return (
                <TouchableOpacity
                  style={[
                    styles.anniversaryCountdownPill,
                    isAnniversaryUnlocked && styles.anniversaryUnlockedPill,
                    !isAnniversaryUnlocked && {
                      borderColor: "rgba(244, 63, 94, 0.45)",
                      backgroundColor: "rgba(244, 63, 94, 0.12)",
                    },
                    { overflow: "hidden" },
                  ]}
                  onPress={() => {
                    // SENDER can ALWAYS enter to preview & finalize!
                    if (isAnniversaryUnlocked || isSenderOfPair) {
                      router.push("/anv" as any);
                    } else {
                      if (pillNoticeTimeoutRef.current) clearTimeout(pillNoticeTimeoutRef.current);
                      setPillLockedNotice("🔒 Locked! Check back when countdown ends");
                      pillNoticeTimeoutRef.current = setTimeout(() => {
                        setPillLockedNotice(null);
                      }, 2200);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <BlurView
                    blurTarget={chatBlurTargetRef}
                    blurMethod="dimezisBlurView"
                    experimentalBlurMethod="dimezisBlurView"
                    blurReductionFactor={4}
                    intensity={Platform.OS === "android" ? 45 : 30}
                    tint="dark"
                    style={StyleSheet.absoluteFill}
                  />
                  {isAnniversaryUnlocked ? (
                    <Heart
                      size={12}
                      color="#f43f5e"
                      fill="#f43f5e"
                      style={{ marginRight: 6 }}
                    />
                  ) : isSenderOfPair ? (
                    <Sparkles
                      size={12}
                      color="#fda4af"
                      style={{ marginRight: 6 }}
                    />
                  ) : (
                    <Lock
                      size={12}
                      color="#fda4af"
                      style={{ marginRight: 6 }}
                    />
                  )}
                  <Text style={styles.anniversaryPillText}>
                    {pillLockedNotice ||
                      (isAnniversaryUnlocked
                        ? hasReplyLetter && anniversaryPairing.sender_id === user?.id
                          ? "She wrote back! 💌 · Tap to read her letter 💖"
                          : `${anniversaryPairing.pill_label || "Anniversary Surprise 💌"} · Tap to open ✨`
                        : isSenderOfPair
                        ? `Countdown: ${anniversaryCountdown || "..."} ⏳ · Tap to preview & edit ✨`
                        : `Unlocks in ${anniversaryCountdown || "..."} ⏳`)}
                  </Text>
                  <Sparkles size={11} color="#fda4af" style={{ marginLeft: 6 }} />
                </TouchableOpacity>
              );
            })()}
          </View>
        )}

        {/* APPLE LIQUID GLASS MORPHING ⋮ MENU */}
        <AlaGlassMorphMenu
          open={moreMenuVisible}
          onClose={closeMoreMenu}
          isDark={isAmoled || showWallpaper || (theme.id !== "light" && theme.id !== "pink")}
          buttonSize={effectivePillHeight}
          menuWidth={248}
          top={headerPaddingTop + effectivePillHeight + 10}
          right={isDesktop ? 20 : 10}
          iconColor={headerIconColor}
          items={[
            ...(!isGroup && targetUser
              ? ([
                  {
                    id: "voice-call",
                    label: "Voice Call",
                    icon: <Phone size={18} color="#30d158" strokeWidth={1.9} />,
                    onPress: () => {
                      initiateCall({
                        chatId: (currentChatId || id) as string,
                        callerId: user?.id || "",
                        callerName:
                          (myProfile as any)?.nickname ||
                          myProfile?.display_name ||
                          myProfile?.username ||
                          user?.email?.split("@")[0] ||
                          "User",
                        callerAvatar: myProfile?.avatar_url,
                        partnerId: targetUser.id,
                        partnerName:
                          targetUser.nickname ||
                          targetUser.display_name ||
                          targetUser.username ||
                          name ||
                          "Partner",
                        partnerAvatar:
                          (targetUser.id && chatAvatars[targetUser.id]) || targetUser.avatar_url,
                        callType: "audio",
                      });
                    },
                  },
                  {
                    id: "video-call",
                    label: "Video Call",
                    icon: <Video size={18} color="#bf5af2" strokeWidth={1.9} />,
                    onPress: () => {
                      initiateCall({
                        chatId: (currentChatId || id) as string,
                        callerId: user?.id || "",
                        callerName:
                          (myProfile as any)?.nickname ||
                          myProfile?.display_name ||
                          myProfile?.username ||
                          user?.email?.split("@")[0] ||
                          "User",
                        callerAvatar: myProfile?.avatar_url,
                        partnerId: targetUser.id,
                        partnerName:
                          targetUser.nickname ||
                          targetUser.display_name ||
                          targetUser.username ||
                          name ||
                          "Partner",
                        partnerAvatar:
                          (targetUser.id && chatAvatars[targetUser.id]) || targetUser.avatar_url,
                        callType: "video",
                      });
                    },
                  },
                ] as AlaGlassMenuItem[])
              : []),
            {
              id: "search",
              label: "Search in Chat",
              dividerBefore: !isGroup && !!targetUser,
              icon: <Search size={18} color={isAmoled || showWallpaper || theme.id !== "light" ? "#f5f5f7" : "#111827"} strokeWidth={1.85} />,
              onPress: openSearch,
            },
            {
              id: "settings",
              label: "Chat Settings & Theme",
              icon: <Settings size={18} color={isAmoled || showWallpaper || theme.id !== "light" ? "#f5f5f7" : "#111827"} strokeWidth={1.85} />,
              onPress: () => setSettingsVisible(true),
            },
            {
              id: "info",
              label: isGroup ? "Group Info & Media" : "Chat Info & Media",
              icon: isGroup
                ? <Users size={18} color={isAmoled || showWallpaper || theme.id !== "light" ? "#f5f5f7" : "#111827"} strokeWidth={1.85} />
                : <User size={18} color={isAmoled || showWallpaper || theme.id !== "light" ? "#f5f5f7" : "#111827"} strokeWidth={1.85} />,
              onPress: openChatInfo,
            },
          ]}
        />

        {pinnedMessage && (
          <View
            {...alaGlassHostProps}
            style={[
              {
                position: "absolute",
                top: headerPaddingTop + effectivePillHeight + 8,
                left: isDesktop ? 20 : 10,
                right: isDesktop ? 20 : 10,
                zIndex: 40,
                borderRadius: 16,
                paddingHorizontal: 12,
                paddingVertical: 8,
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: isAmoled ? "rgba(12,12,16,0.28)" : (theme.id === "light" ? "rgba(255,255,255,0.22)" : "rgba(22,24,32,0.24)"),
                borderWidth: 1,
                borderColor: isAmoled ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.18)",
              },
              alaGlassHostStyle,
            ]}
          >
            <AlaGlassLayer {...chatChromeGlass} />
            <TouchableOpacity
              style={[{ flex: 1, flexDirection: "row", alignItems: "center", zIndex: 1 }, Platform.OS === "web" && ({ cursor: "pointer" } as any)]}
              activeOpacity={0.7}
              onPress={() => scrollToAndHighlightMessage(pinnedMessage.id)}
            >
              <Pin size={16} color={theme.accent || "#5865F2"} style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontWeight: "700", color: theme.accent || "#5865F2", fontFamily: "Josefin Sans" }}>Pinned Message</Text>
                <Text
                  style={[
                    { fontSize: 13, color: isAmoled || showWallpaper ? "#fff" : theme.text, fontFamily: "Josefin Sans" },
                    Platform.OS === "web" && (isAmoled || showWallpaper || theme.id !== "light") ? ({ textShadow: "0 1px 6px rgba(0,0,0,0.4)" } as any) : null,
                  ]}
                  numberOfLines={1}
                >
                  {pinnedMessage.text}
                </Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handlePinMessage(null)} style={{ padding: 4, zIndex: 1 }}>
              <X size={16} color={isAmoled || showWallpaper ? "rgba(255,255,255,0.8)" : theme.textMuted} />
            </TouchableOpacity>
          </View>
        )}

        <DoodleOverlay type={chatSettings?.wallpaper_doodle || "none"} />

        <View
          pointerEvents="box-none"
          style={
            Platform.OS === "web" && !isDesktop
              ? {
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: kbTop ?? "100%",
                  zIndex: 10,
                }
              : { flex: 1 }
          }
        >
        {messages.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.hashCircle}><Hash size={36} color={isAmoled ? "#ffffff" : theme.text} /></View>
            <Text style={[styles.welcomeTitle, chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {}]}>
              Welcome to #{name || "chat"}!
            </Text>
            <Text style={[styles.welcomeSubtitle, chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {}]}>
              This is the start of your direct messages with {targetUser?.nickname || name || targetUser?.username}.
            </Text>
          </View>
        ) : (
          <Animated.View style={[{ flex: 1, marginBottom: -LIST_LIFT_BUFFER }, typingListAnimatedStyle]}>
          <FlatList
            ref={flatListRef}
            data={messages}
            extraData={listExtraData}
            renderItem={renderMessage}
            keyExtractor={item => item.client_id || item.id}
            inverted
            initialNumToRender={15}
            windowSize={Platform.OS === 'web' ? 7 : 11}
            maxToRenderPerBatch={Platform.OS === 'web' ? 10 : 15}
            updateCellsBatchingPeriod={50}
            removeClippedSubviews={false}
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            keyboardShouldPersistTaps="handled"
            onTouchStart={() => {
              if (fontPickerOpen) setFontPickerOpen(false);
              if (isGlassKeyboardOpen) setIsGlassKeyboardOpen(false);
            }}
            onEndReached={loadOlderMessages}
            onEndReachedThreshold={0.3}
            ListFooterComponent={loadingOlder ? <ActivityIndicator size="small" color={theme.accent} style={{ marginVertical: 10 }} /> : null}
            style={[{ flex: 1 }, Platform.OS === 'web' && ({ overscrollBehaviorY: 'contain' } as any)]}
            contentContainerStyle={[
              styles.listContainer,
              isDesktop && {
                paddingTop: (Platform.OS === "web" ? 74 : 98) + LIST_LIFT_BUFFER,
              },
              !isDesktop && {
                paddingTop: (Platform.OS === "web" ? (isKeyboardOpen ? 66 : 82) : 98) + (notchConfig.topOffset || 0) + (notchConfig.mode === "floating_breathe" ? 16 : 0) + (Platform.OS === "web" ? 0 : nativeKbBottom) + LIST_LIFT_BUFFER,
              },
              isGlassKeyboardOpen && !isDesktop && {
                paddingTop: (Platform.OS === "web" ? (isDesktop ? 74 : 82) : 98) + 290 + LIST_LIFT_BUFFER,
              },
            ]}
            showsVerticalScrollIndicator={false}
            onScrollToIndexFailed={(info) => {
              setTimeout(() => {
                flatListRef.current?.scrollToIndex({
                  index: info.index,
                  animated: true,
                  viewPosition: 0.5,
                });
              }, 100);
            }}
          />
          </Animated.View>
        )}

        {Platform.OS === "web" && kbDebugText && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 76,
              left: 8,
              right: 8,
              zIndex: 9999,
              backgroundColor: "rgba(0,0,0,0.82)",
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 6,
            }}
          >
            <Text style={{ color: "#22c55e", fontSize: 10, fontFamily: "monospace" }}>
              {kbDebugText}
            </Text>
          </View>
        )}

        <KeyboardAvoidingView
          enabled={Platform.OS === "ios"}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={0}
          style={Platform.OS === "web" ? StyleSheet.absoluteFill : undefined}
          pointerEvents="box-none"
        >
          <View style={[
            styles.inputArea,
            {
              bottom: Platform.OS === "web" ? 0 : nativeKbBottom,
              paddingBottom: isGlassKeyboardOpen ? 0 : (isKeyboardOpen ? 6 : (Platform.OS === "web" ? (isDesktop ? 16 : 22) : (Platform.OS === "ios" ? 28 : 19)))
            },
            showWallpaper && { backgroundColor: "transparent" }
          ]}>
            <View style={{
              width: "100%",
              paddingHorizontal: isDesktop ? 20 : 10,
              paddingTop: 8,
              paddingBottom: isGlassKeyboardOpen ? 6 : 0,
            }}>
            {renderTypingBanner && (() => {
              const typerLabel = typingUsername || targetUser?.nickname || targetUser?.username || name || "Someone";
              const ghostTextColor = isAmoled ? "#ffffff" : (theme.id === "light" || theme.id === "pink" ? "#333333" : "#ffffff");
              const fontOverride = chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {};
              const bannerThemeStyle =
                isAmoled ? { backgroundColor: 'rgba(0,0,0,0.85)', borderColor: '#222' } :
                showWallpaper ? { backgroundColor: 'rgba(20,20,30,0.5)', borderColor: 'rgba(255,255,255,0.18)' } :
                theme.id === 'light' ? { backgroundColor: 'rgba(255,255,255,0.88)', borderColor: 'rgba(0,0,0,0.08)' } :
                theme.id === 'pink' ? { backgroundColor: 'rgba(252,231,243,0.88)', borderColor: 'rgba(131,24,67,0.12)' } :
                { backgroundColor: 'rgba(43,45,49,0.88)', borderColor: 'rgba(255,255,255,0.08)' };
              const padStyle = ghostText ? { paddingVertical: 5, paddingHorizontal: 13 } : { paddingVertical: 5, paddingHorizontal: 14 };
              const hChrome = ghostText ? 28 : 30;
              const maxBoxW = typingContainerWidth > 32 ? typingContainerWidth : Math.max(220, width - 32);
              const maxInnerW = Math.max(160, maxBoxW - hChrome);
              return (
                <View
                  onLayout={(e) => {
                    const cw = Math.floor(e.nativeEvent.layout.width);
                    if (cw > 0 && Math.abs(cw - typingContainerWidthRef.current) > 1) {
                      typingContainerWidthRef.current = cw;
                      setTypingContainerWidth(cw);
                    }
                  }}
                  style={{ position: "relative", alignSelf: "stretch", marginHorizontal: 4, alignItems: "flex-start" }}
                >
                  {/* Hidden natural-size measurer laid out at the exact full inner width (no stale state or trailing-space wrap quirk) */}
                  <View
                    pointerEvents="none"
                    onLayout={handleTypingBannerMeasure}
                    style={[
                      styles.typingBanner,
                      padStyle,
                      {
                        position: "absolute",
                        top: 0,
                        left: 0,
                        opacity: 0,
                        marginLeft: 0,
                        marginBottom: 0,
                        maxWidth: maxBoxW,
                        zIndex: -1,
                      },
                    ]}
                  >
                    {ghostText ? (
                      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 6, maxWidth: maxInnerW }}>
                        <View style={{ paddingTop: 1.5, flexShrink: 0 }}>
                          <Ghost size={13} color={theme.accent || "#a855f7"} />
                        </View>
                        <Text style={[styles.typingText, { flexShrink: 1, lineHeight: 17 }, fontOverride]}>
                          <Text style={{ fontWeight: "700" }}>{typerLabel}: </Text>
                          <Text style={{ fontStyle: "italic" }}>"{ghostText}"{"\u00A0"}...</Text>
                        </Text>
                      </View>
                    ) : (
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <Text numberOfLines={1} style={[styles.typingText, { lineHeight: 17 }, fontOverride]}>
                          {`${typerLabel} is typing\u00A0...`}
                        </Text>
                      </View>
                    )}
                  </View>

                  <Animated.View
                    {...alaGlassHostProps}
                    style={[
                      styles.typingBanner,
                      bannerThemeStyle,
                      padStyle,
                      {
                        borderRadius: PILL_CORNER_RADIUS,
                        marginLeft: 0,
                        maxHeight: GHOST_MAX_HEIGHT,
                        maxWidth: maxBoxW,
                        alignItems: ghostText ? "flex-start" : "center",
                      },
                      alaGlassHostStyle,
                      typingBannerAnimatedStyle,
                    ]}
                  >
                    <AlaGlassLayer {...chatChromeGlass} />
                    <View style={{ overflow: "hidden", width: "100%", maxHeight: GHOST_MAX_HEIGHT, justifyContent: "center", alignItems: ghostText ? "flex-start" : "center" }}>
                    {ghostText ? (
                      <ScrollView
                        ref={ghostScrollRef}
                        nestedScrollEnabled
                        showsVerticalScrollIndicator={false}
                        onContentSizeChange={() => ghostScrollRef.current?.scrollToEnd({ animated: true })}
                        style={{
                          maxHeight: GHOST_MAX_HEIGHT - 12,
                          width: maxInnerW,
                          flexShrink: 0,
                        }}
                        contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
                      >
                        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 6, width: maxInnerW }}>
                          <View style={{ paddingTop: 1.5, flexShrink: 0 }}>
                            <Ghost size={13} color={theme.accent || "#a855f7"} />
                          </View>
                          <Text style={[styles.typingText, { flexShrink: 1, lineHeight: 17 }, fontOverride]}>
                            <Text style={{ fontWeight: "700", color: theme.accent || "#a855f7" }}>
                              {typerLabel}:{" "}
                            </Text>
                            <Text style={{ color: ghostTextColor, fontStyle: "italic", opacity: 0.92 }}>
                              "{ghostText}"{"\u00A0"}<StableTypingDots color={ghostTextColor} />
                            </Text>
                          </Text>
                        </View>
                      </ScrollView>
                    ) : (
                      <View style={{ flexDirection: "row", alignItems: "center", flexShrink: 0 }}>
                        <ShinyText
                          text={`${typerLabel} is typing`}
                          speed={2}
                          color={isAmoled ? "#aaaaaa" : (theme.id === "light" ? "#4b5563" : "#d1d5db")}
                          shineColor={isAmoled ? "#ffffff" : (theme.id === "light" ? "#111827" : "#ffffff")}
                          spread={120}
                          style={[styles.typingText, { color: ghostTextColor, lineHeight: 17 }, fontOverride]}
                        />
                        <Text style={[styles.typingText, { color: ghostTextColor, lineHeight: 17 }]}>
                          {"\u00A0"}<StableTypingDots color={ghostTextColor} />
                        </Text>
                      </View>
                    )}
                    </View>
                  </Animated.View>
                </View>
              );
            })()}

            {uploadProgress.active && (
              <View
                {...alaGlassHostProps}
                style={[
                  styles.editingBanner,
                  {
                    backgroundColor: isAmoled
                      ? "rgba(12,12,16,0.24)"
                      : theme.id === "light"
                        ? "rgba(255,255,255,0.22)"
                        : "rgba(22,24,32,0.22)",
                    borderColor: isAmoled ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.18)",
                    flexDirection: "column",
                    alignItems: "stretch",
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                    borderRadius: 18,
                  },
                  alaGlassHostStyle,
                ]}
              >
                <AlaGlassLayer {...chatChromeGlass} />
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6, zIndex: 1 }}>
                  <Text
                    style={[
                      { color: isAmoled || showWallpaper ? "#ffffff" : theme.text, fontSize: 13, fontWeight: "600", fontFamily: "Josefin Sans" },
                      Platform.OS === "web" && (isAmoled || showWallpaper || theme.id !== "light") ? ({ textShadow: "0 1px 6px rgba(0,0,0,0.45)" } as any) : null,
                    ]}
                  >
                    Uploading {uploadProgress.current} of {uploadProgress.total} media...
                  </Text>
                  <Text style={{ color: theme.accent || "#5865F2", fontSize: 13, fontWeight: "bold", fontFamily: "Josefin Sans" }}>
                    {uploadProgress.percent}%
                  </Text>
                </View>
                <View style={{ height: 6, width: "100%", backgroundColor: isAmoled ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.18)", borderRadius: 3, overflow: "hidden", zIndex: 1 }}>
                  <View style={{ height: "100%", width: `${uploadProgress.percent}%`, backgroundColor: theme.accent || "#5865F2", borderRadius: 3 }} />
                </View>
              </View>
            )}

            {displayedReply && (
              <Animated.View
                {...alaGlassHostProps}
                onLayout={(e) => {
                  const h = Math.round(e.nativeEvent.layout.height);
                  if (h > 0 && h !== replyBannerHeight) setReplyBannerHeight(h);
                }}
                style={[
                  styles.replyBanner,
                  isAmoled ? { backgroundColor: 'rgba(0,0,0,0.85)', borderColor: '#222' } :
                  showWallpaper ? { backgroundColor: 'rgba(20,20,30,0.5)', borderColor: 'rgba(255,255,255,0.18)' } :
                  theme.id === 'light' ? { backgroundColor: 'rgba(255,255,255,0.88)', borderColor: 'rgba(0,0,0,0.08)' } :
                  theme.id === 'pink' ? { backgroundColor: 'rgba(252,231,243,0.88)', borderColor: 'rgba(131,24,67,0.12)' } :
                  { backgroundColor: 'rgba(43,45,49,0.88)', borderColor: 'rgba(255,255,255,0.08)' },
                  alaGlassHostStyle,
                  replyBannerAnimatedStyle,
                ]}
              >
                <AlaGlassLayer {...chatChromeGlass} />
                <TouchableOpacity
                  style={[{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }, Platform.OS === 'web' && ({ cursor: 'pointer' } as any)]}
                  activeOpacity={0.7}
                  onPress={() => scrollToAndHighlightMessage(displayedReply.id)}
                >
                  <Reply size={16} color={isAmoled ? "#ffffff" : theme.accent} style={{ marginRight: 10 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.replyBannerSender, { color: theme.accent }, chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {}]}>{displayedReply.sender}</Text>
                    {displayedReply.text?.startsWith("http") ? (
                      <Image source={{ uri: displayedReply.text }} style={{ width: 32, height: 32, borderRadius: 8, marginTop: 4 }} resizeMode="cover" />
                    ) : (
                      <Text style={[styles.replyBannerText, { color: isAmoled ? "#aaaaaa" : theme.textMuted }]} numberOfLines={1}>{displayedReply.text}</Text>
                    )}
                  </View>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setReplyingTo(null)}><X size={20} color={isAmoled ? "#888888" : theme.textMuted} /></TouchableOpacity>
              </Animated.View>
            )}

            {editingMsgId && (
              <View style={[
                styles.editingBanner,
                isAmoled ? { backgroundColor: 'rgba(0,0,0,0.85)', borderColor: '#222' } :
                showWallpaper ? { backgroundColor: 'rgba(20,20,30,0.5)', borderColor: 'rgba(255,255,255,0.18)' } :
                theme.id === 'light' ? { backgroundColor: 'rgba(255,255,255,0.88)', borderColor: 'rgba(0,0,0,0.08)' } :
                theme.id === 'pink' ? { backgroundColor: 'rgba(252,231,243,0.88)', borderColor: 'rgba(131,24,67,0.12)' } :
                { backgroundColor: 'rgba(43,45,49,0.88)', borderColor: 'rgba(255,255,255,0.08)' }
              ]}>
                <Text style={[styles.editingBannerText, { color: isAmoled ? "#ffffff" : theme.text }]}>Editing Message</Text>
                <TouchableOpacity onPress={() => { setEditingMsgId(null); setInputText(""); }}><X size={16} color={isAmoled ? "#888888" : theme.textMuted} /></TouchableOpacity>
              </View>
            )}

            {fontPickerOpen && (
              <View 
                nativeID="font-picker-tray"
                {...({ id: "font-picker-tray" } as any)}
                style={{
                  backgroundColor: isAmoled ? "#111" : theme.surface,
                  padding: 12,
                  borderRadius: 16,
                  marginBottom: 8,
                  elevation: 4,
                  borderWidth: 1,
                  borderColor: isShimmerActive ? (theme.id === "pink" ? "#f472b6" : "#c084fc") : "rgba(255,255,255,0.08)"
                }}>
                {/* Top Action Row: Shimmer Effect Toggle + Rich Text Format Helpers */}
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <TouchableOpacity
                    onPress={() => setIsShimmerActive(prev => !prev)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 20,
                      backgroundColor: isShimmerActive
                        ? (theme.id === "pink" ? "rgba(244, 63, 94, 0.22)" : "rgba(192, 132, 252, 0.25)")
                        : (isAmoled ? "#1c1c1c" : "rgba(255,255,255,0.06)"),
                      borderWidth: 1,
                      borderColor: isShimmerActive
                        ? (theme.id === "pink" ? "#f43f5e" : "#c084fc")
                        : "rgba(255,255,255,0.12)",
                      gap: 6,
                    }}
                    activeOpacity={0.8}
                  >
                    <Sparkles size={14} color={isShimmerActive ? (theme.id === "pink" ? "#f43f5e" : "#c084fc") : theme.textMuted} />
                    <Text style={{
                      fontSize: 12,
                      fontWeight: "700",
                      fontFamily: "Josefin Sans",
                      color: isShimmerActive ? (theme.id === "pink" ? "#f43f5e" : "#c084fc") : theme.textMuted,
                    }}>
                      {isShimmerActive ? "✨ Shimmer: ON" : "✨ Shimmer: OFF"}
                    </Text>
                  </TouchableOpacity>

                  {/* Markdown Quick Format Helpers */}
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <TouchableOpacity
                      onPress={() => applyTextFormat("*")}
                      style={styles.formatChip}
                      accessibilityLabel="Bold"
                    >
                      <Bold size={13} color={theme.text} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => applyTextFormat("_")}
                      style={styles.formatChip}
                      accessibilityLabel="Italic"
                    >
                      <Italic size={13} color={theme.text} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => applyTextFormat("~")}
                      style={styles.formatChip}
                      accessibilityLabel="Strikethrough"
                    >
                      <Strikethrough size={13} color={theme.text} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => applyTextFormat("`")}
                      style={styles.formatChip}
                      accessibilityLabel="Monospace Code"
                    >
                      <Code size={13} color={theme.text} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => setFontPickerOpen(false)}
                      style={[styles.formatChip, { backgroundColor: isAmoled ? "#222" : "rgba(255,255,255,0.06)", marginLeft: 2 }]}
                      accessibilityLabel="Close Font Picker"
                    >
                      <X size={13} color={isAmoled ? "#aaa" : theme.textMuted} />
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={{ color: isAmoled ? "#aaa" : theme.textMuted, fontSize: 12, fontWeight: "600", marginBottom: 8, fontFamily: "Josefin Sans" }}>Select Font for this Message</Text>
                <FlatList
                  horizontal
                  data={FONT_OPTIONS}
                  keyExtractor={(item) => item.value}
                  showsHorizontalScrollIndicator={false}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 6,
                        backgroundColor: messageFont === item.value ? theme.accent : (isAmoled ? "#222" : "rgba(255,255,255,0.08)"),
                        borderRadius: 14,
                        marginRight: 8,
                      }}
                      onPress={() => setMessageFont(item.value)}
                    >
                      <Text style={{ 
                        color: messageFont === item.value ? "#fff" : (isAmoled ? "#ddd" : theme.text), 
                        fontFamily: item.value === "system" ? undefined : getSafeFontFamily(item.value),
                        fontSize: 13,
                      }}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  )}
                />
              </View>
            )}

            {/* Discord-style colon emoji search autocomplete */}
            <EmojiAutocomplete
              matches={emojiMatches}
              selectedIndex={selectedEmojiIdx}
              onSelect={handleSelectAutocompleteEmoji}
              theme={theme}
              isAmoled={isAmoled}
            />

            <View style={styles.inputAreaRow}>
              {isRecordingVoice ? (
                <VoiceRecorder onSendAudio={handleSendVoiceMessage} onCancel={() => setIsRecordingVoice(false)} />
              ) : (
                <>
                  <Pressable 
                    {...alaGlassHostProps}
                    onPress={() => textInputRef.current?.focus()}
                    style={[
                      styles.inputWrapper,
                      isAmoled ? { backgroundColor: 'rgba(0,0,0,0.85)', borderColor: '#222' } :
                      showWallpaper ? { backgroundColor: 'rgba(20,20,30,0.5)', borderColor: 'rgba(255,255,255,0.18)' } :
                      theme.id === 'light' ? { backgroundColor: 'rgba(255,255,255,0.88)', borderColor: 'rgba(0,0,0,0.08)' } :
                      theme.id === 'pink' ? { backgroundColor: 'rgba(252,231,243,0.88)', borderColor: 'rgba(131,24,67,0.12)' } :
                      { backgroundColor: 'rgba(43,45,49,0.88)', borderColor: 'rgba(255,255,255,0.08)' },
                      composerHeight > 24 ? { height: undefined, minHeight: 46, maxHeight: 120, paddingVertical: 8 } : { height: 46 },
                      alaGlassHostStyle
                    ]}
                  >
                    <AlaGlassLayer {...chatChromeGlass} />
                    {Platform.OS !== "web" && (
                      <BlurView
                        blurTarget={chatBlurTargetRef}
                        blurMethod="dimezisBlurView"
                        experimentalBlurMethod="dimezisBlurView"
                        blurReductionFactor={4}
                        intensity={Platform.OS === "android" ? 45 : 30}
                        tint="dark"
                        style={StyleSheet.absoluteFill}
                        pointerEvents="none"
                      />
                    )}
                    <TouchableOpacity style={styles.attachButton} onPress={handlePickImage} disabled={uploadingImage}>
                      {uploadingImage ? <ActivityIndicator size="small" color="#ffffff" /> : <Plus size={20} color="#ffffff" />}
                    </TouchableOpacity>
                    {Platform.OS === "web" && (
                      <input ref={fileInputRef} type="file" accept="image/*,video/*,application/pdf,.doc,.docx,.txt,.zip,.csv" multiple style={{ display: "none" } as any} onChange={handleWebFileChange} />
                    )}
                    {!isDesktop && (
                      <>
                        <TouchableOpacity
                          style={styles.inputIconButton}
                          onPress={() => {
                            if (Platform.OS === "web") {
                              setInAppCameraOpen(true);
                            } else {
                              handleMobileCameraCapture();
                            }
                          }}
                          disabled={uploadingImage}
                          accessibilityLabel="Take Photo with Camera"
                        >
                          <Camera
                            size={20}
                            color={theme.id === "pink" ? (theme.accent || "#f472b6") : (isAmoled ? "#888888" : theme.textMuted)}
                          />
                        </TouchableOpacity>
                        {Platform.OS === "web" && (
                          <input
                            ref={cameraInputRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            style={{ display: "none" } as any}
                            onChange={handleCameraCaptureChange}
                          />
                        )}
                      </>
                    )}
                    {isDesktop && isFeatureEnabled("custom_fonts", myProfile, publicFeatures) && (
                      <TouchableOpacity 
                        nativeID="font-picker-trigger"
                        {...({ id: "font-picker-trigger" } as any)}
                        style={styles.inputIconButton} 
                        onPress={() => {
                          if (isGlassKeyboardOpen) setIsGlassKeyboardOpen(false);
                          setFontPickerOpen(!fontPickerOpen);
                        }}
                      >
                        <Type size={20} color={fontPickerOpen || isShimmerActive ? (theme.id === "pink" ? "#f43f5e" : "#c084fc") : (theme.id === "pink" ? (theme.accent || "#f472b6") : (isAmoled ? "#888888" : theme.textMuted))} />
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity 
                      style={styles.inputIconButton} 
                      onPress={() => {
                        if (isGlassKeyboardOpen) setIsGlassKeyboardOpen(false);
                        setStickerPickerOpen(true);
                      }}
                      accessibilityLabel="Open Stickers and Emojis"
                    >
                      <Sticker size={20} color={theme.id === "pink" ? (theme.accent || "#f472b6") : (isAmoled ? "#888888" : theme.textMuted)} />
                    </TouchableOpacity>
                    {!isDesktop && isFeatureEnabled("glass_keyboard", myProfile, publicFeatures) && (
                      <TouchableOpacity 
                        style={styles.inputIconButton} 
                        onPress={() => {
                          if (isGlassKeyboardOpen) {
                            setIsGlassKeyboardOpen(false);
                            textInputRef.current?.focus();
                          } else {
                            Keyboard.dismiss();
                            setEmojiOpen(false);
                            setStickerPickerOpen(false);
                            setFontPickerOpen(false);
                            setIsGlassKeyboardOpen(true);
                          }
                        }}
                        accessibilityLabel="Toggle AlaGlass Keyboard"
                      >
                        <KeyboardIcon 
                          size={20} 
                          color={isGlassKeyboardOpen 
                            ? (theme.id === "pink" ? "#f43f5e" : (theme.accent || "#5865F2")) 
                            : (theme.id === "pink" ? (theme.accent || "#f472b6") : (isAmoled ? "#888888" : theme.textMuted))} 
                        />
                      </TouchableOpacity>
                    )}
                    <TextInput 
                      ref={textInputRef}
                      showSoftInputOnFocus={Platform.OS === "web" ? true : !isGlassKeyboardOpen}
                      inputMode={isGlassKeyboardOpen && Platform.OS !== "web" ? "none" : "text"}
                      {...(Platform.OS === "web" ? ({ rows: 1 } as any) : {})}
                      style={[
                        styles.textInput, 
                        (messageFont && messageFont !== "system")
                          ? { fontFamily: getSafeFontFamily(messageFont) }
                          : (chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: getSafeFontFamily(chatSettings.font_family) } : {}),
                        !inputText
                          ? { height: 20, minHeight: 20 }
                          : { height: composerHeight, minHeight: 20, maxHeight: 100 }
                      ]} 
                      onContentSizeChange={(e: any) => {
                        if (!inputText) {
                          setComposerHeight(20);
                          return;
                        }
                        const h = Math.ceil(e?.nativeEvent?.contentSize?.height || 20);
                        setComposerHeight(Math.max(20, Math.min(100, h)));
                      }}
                      placeholder={`Message #${name || "chat"}`} 
                      placeholderTextColor={theme.id === "pink" ? "rgba(244, 114, 182, 0.6)" : (isAmoled ? "#888888" : theme.textMuted)}
                      value={inputText}
                      onChangeText={(txt: string) => {
                        if (!txt) setComposerHeight(20);
                        handleInputChange(txt);
                      }}
                      onFocus={() => {
                        tabTitleManager.clearUnread();
                      }}
                      onKeyPress={(e: any) => {
                        if (emojiMatches.length > 0) {
                          if (e.nativeEvent.key === "ArrowDown") {
                            e.preventDefault?.();
                            setSelectedEmojiIdx(prev => (prev + 1) % emojiMatches.length);
                            return;
                          }
                          if (e.nativeEvent.key === "ArrowUp") {
                            e.preventDefault?.();
                            setSelectedEmojiIdx(prev => (prev - 1 + emojiMatches.length) % emojiMatches.length);
                            return;
                          }
                          if (e.nativeEvent.key === "Tab" || (e.nativeEvent.key === "Enter" && !e.nativeEvent.shiftKey)) {
                            e.preventDefault?.();
                            const chosen = emojiMatches[selectedEmojiIdx];
                            if (chosen) {
                              handleSelectAutocompleteEmoji(chosen.emoji);
                              return;
                            }
                          }
                          if (e.nativeEvent.key === "Escape") {
                            e.preventDefault?.();
                            setEmojiMatches([]);
                            return;
                          }
                        }

                        if (Platform.OS === "web" && e.nativeEvent.key === "Enter" && !e.nativeEvent.shiftKey) {
                          e.preventDefault();
                          sendMessage();
                        }
                      }}
                      multiline />
                  </Pressable>
                  <TouchableOpacity
                    {...alaGlassHostProps}
                    style={[
                      styles.circularSendBtn,
                      isAmoled ? { backgroundColor: 'rgba(0,0,0,0.85)', borderColor: '#222' } :
                      showWallpaper ? { backgroundColor: 'rgba(20,20,30,0.5)', borderColor: 'rgba(255,255,255,0.18)' } :
                      theme.id === 'light' ? { backgroundColor: 'rgba(255,255,255,0.88)', borderColor: 'rgba(0,0,0,0.08)' } :
                      theme.id === 'pink' ? { backgroundColor: 'rgba(252,231,243,0.88)', borderColor: 'rgba(131,24,67,0.12)' } :
                      { backgroundColor: 'rgba(43,45,49,0.88)', borderColor: 'rgba(255,255,255,0.08)' },
                      alaGlassHostStyle
                    ]}
                    onPress={() => {
                      if (inputText.trim()) {
                        sendMessage();
                      } else {
                        setIsRecordingVoice(true);
                      }
                    }}
                  >
                    <AlaGlassLayer {...chatChromeGlass} swell={true} pull={true} />
                    {Platform.OS !== "web" && (
                      <BlurView
                        blurTarget={chatBlurTargetRef}
                        blurMethod="dimezisBlurView"
                        experimentalBlurMethod="dimezisBlurView"
                        blurReductionFactor={4}
                        intensity={Platform.OS === "android" ? 45 : 30}
                        tint="dark"
                        style={StyleSheet.absoluteFill}
                        pointerEvents="none"
                      />
                    )}
                    <RNAnimated.View
                      style={{
                        transform: [
                          {
                            scale: inputText.trim() ? 1.08 : 1,
                          },
                        ],
                      }}
                    >
                      {inputText.trim() ? (
                        chatSettings?.send_button_emoji ? (
                          <Text style={{ fontSize: 22 }}>{chatSettings.send_button_emoji}</Text>
                        ) : (
                          <Send
                            size={22}
                            color={theme.accent || "#5865F2"}
                            style={{ marginLeft: 2 }}
                          />
                        )
                      ) : (
                        <Mic size={22} color={theme.accent || "#5865F2"} />
                      )}
                    </RNAnimated.View>
                  </TouchableOpacity>
                </>
              )}
            </View>
            </View>
            {isGlassKeyboardOpen && !isDesktop && isFeatureEnabled("glass_keyboard", myProfile, publicFeatures) && (
              <AlaGlassKeyboard
                onInsertText={(char) => handleInputChange(inputText + char)}
                onBackspace={() => handleInputChange(inputText.slice(0, -1))}
                onSend={sendMessage}
                onClose={() => setIsGlassKeyboardOpen(false)}
                onSwitchToSystem={() => {
                  setIsGlassKeyboardOpen(false);
                  setTimeout(() => textInputRef.current?.focus(), 100);
                }}
                theme={theme}
                isAmoled={isAmoled}
                onOpenFontPicker={() => {
                  setIsGlassKeyboardOpen(false);
                  setFontPickerOpen(true);
                }}
                onToggleShimmer={() => setIsShimmerActive(prev => !prev)}
                isShimmerActive={isShimmerActive}
                onOpenEmoji={() => {
                  setIsGlassKeyboardOpen(false);
                  setEmojiOpen(true);
                }}
                onOpenStickers={() => {
                  setIsGlassKeyboardOpen(false);
                  setStickerPickerOpen(true);
                }}
                onToggleBold={toggleBold}
                onToggleItalic={toggleItalic}
              />
            )}
          </View>
        </KeyboardAvoidingView>
        </View>
      </View>

      {stickerPickerOpen && user && (
        <StickerPicker 
          visible={true}
          onClose={() => setStickerPickerOpen(false)} 
          chatId={id as string} 
          userId={user.id} 
          onSelectSticker={(url) => {
            supabase.from('messages').insert({
              chat_id: id as string,
              sender_id: user.id,
              content: url,
              type: 'sticker',
              reply_to_id: replyingTo?.id || null,
              reply_to_content: replyingTo?.text || null,
              reply_to_sender: replyingTo?.sender || null
            }).then();
            setReplyingTo(null);
          }} 
          onSelectEmoji={(emoji) => setInputText(prev => prev + emoji)}
        />
      )}
      <CustomEmojiPicker 
        onEmojiSelected={(emoji) => setInputText(prev => prev + emoji.emoji)} 
        open={emojiOpen} 
        onClose={() => setEmojiOpen(false)} 
      />

      {/* In-app Web/PWA camera — never exits DOM fullscreen! */}
      {Platform.OS === "web" && (
        <AlaInAppCamera
          visible={inAppCameraOpen}
          onClose={() => setInAppCameraOpen(false)}
          onCapture={({ file, previewUrl, mimeType }) => {
            setInAppCameraOpen(false);
            setPhotoPreview({
              file,
              previewUrl,
              mimeType,
              caption: inputText.trim() || "",
            });
          }}
          onOpenGallery={() => fileInputRef.current?.click()}
          onFallbackSystemCamera={() => cameraInputRef.current?.click()}
        />
      )}

      {/* ========================================================= */}
      {/* PHOTO EDITOR (WEB) / PREVIEW MODAL (NATIVE)               */}
      {/* ========================================================= */}
      {photoPreview && Platform.OS === "web" && (
        <AlaPhotoEditor
          visible={true}
          previewUrl={photoPreview.previewUrl}
          initialCaption={photoPreview.caption}
          compressionMode={photoCompressionMode}
          accentColor={theme.accent || "#3b82f6"}
          onChangeCompression={setPhotoCompressionMode}
          onCaptionChange={(text) => setPhotoPreview((prev) => (prev ? { ...prev, caption: text } : null))}
          onRetake={handleRetakePhoto}
          onCancel={handleCancelPhoto}
          onSend={(edited) => handleSendCapturedPhoto(edited)}
        />
      )}
      {photoPreview && Platform.OS !== "web" && (
        <Modal visible={true} transparent animationType="fade" onRequestClose={handleCancelPhoto}>
          <Pressable
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.85)",
              justifyContent: "center",
              alignItems: "center",
              padding: 16,
              zIndex: 2000,
            }}
            onPress={handleCancelPhoto}
          >
            <Pressable
              style={{
                width: Math.min(380, width - 32),
                backgroundColor: isAmoled ? "#000000" : (theme.id === "light" ? "#ffffff" : "#1e1f22"),
                borderRadius: 24,
                borderWidth: 1,
                borderColor: isAmoled ? "#2a2a2a" : (theme.id === "light" ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.12)"),
                padding: 16,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 16 },
                shadowOpacity: 0.5,
                shadowRadius: 30,
              }}
              onPress={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Camera size={16} color={theme.accent || "#3b82f6"} />
                  <Text style={{ color: isAmoled ? "#ffffff" : (theme.id === "light" ? "#111827" : "#dbdee1"), fontSize: 13, fontWeight: "700", fontFamily: "Josefin Sans", letterSpacing: 0.5 }}>
                    PHOTO PREVIEW
                  </Text>
                </View>
                <TouchableOpacity onPress={handleCancelPhoto} style={{ padding: 4 }}>
                  <X size={18} color="#949ba4" />
                </TouchableOpacity>
              </View>

              {/* Photo Display */}
              <View
                style={{
                  width: "100%",
                  height: 280,
                  borderRadius: 16,
                  overflow: "hidden",
                  backgroundColor: "#000000",
                  marginBottom: 12,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Image
                  source={{ uri: photoPreview.previewUrl }}
                  style={{ width: "100%", height: "100%" }}
                  resizeMode="contain"
                />
              </View>

              {/* Quality Selection Pill (NO EMOJIS) */}
              <View style={{ marginBottom: 12 }}>
                <View
                  style={{
                    flexDirection: "row",
                    backgroundColor: isAmoled ? "#141414" : (theme.id === "light" ? "#f1f3f5" : "#25272b"),
                    borderRadius: 12,
                    padding: 3,
                    borderWidth: 1,
                    borderColor: isAmoled ? "#242424" : (theme.id === "light" ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.08)"),
                  }}
                >
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setPhotoCompressionMode("fast")}
                    style={{
                      flex: 1,
                      paddingVertical: 7,
                      borderRadius: 9,
                      backgroundColor: photoCompressionMode === "fast" ? (theme.accent || "#2563eb") : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: photoCompressionMode === "fast" ? "#ffffff" : (theme.id === "light" ? "#4b5563" : "#949ba4"),
                        fontSize: 12,
                        fontWeight: "700",
                        fontFamily: "Josefin Sans",
                        letterSpacing: 0.3,
                      }}
                    >
                      Fast (Compressed)
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setPhotoCompressionMode("original")}
                    style={{
                      flex: 1,
                      paddingVertical: 7,
                      borderRadius: 9,
                      backgroundColor: photoCompressionMode === "original" ? (theme.accent || "#2563eb") : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: photoCompressionMode === "original" ? "#ffffff" : (theme.id === "light" ? "#4b5563" : "#949ba4"),
                        fontSize: 12,
                        fontWeight: "700",
                        fontFamily: "Josefin Sans",
                        letterSpacing: 0.3,
                      }}
                    >
                      HD Original
                    </Text>
                  </TouchableOpacity>
                </View>
                <Text
                  style={{
                    fontSize: 11,
                    color: theme.id === "light" ? "#6b7280" : "#80848e",
                    fontFamily: "Josefin Sans",
                    textAlign: "center",
                    marginTop: 5,
                  }}
                >
                  {photoCompressionMode === "fast"
                    ? "Resizes locally to max 1280px for instant upload"
                    : "Sends full resolution uncompressed file"}
                </Text>
              </View>

              {/* Caption Input */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: isAmoled ? "#121212" : (theme.id === "light" ? "#f3f4f6" : "#2b2d31"),
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                  borderWidth: 1,
                  borderColor: isAmoled ? "#222222" : (theme.id === "light" ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.08)"),
                  marginBottom: 12,
                }}
              >
                <TextInput
                  style={{
                    flex: 1,
                    color: isAmoled ? "#ffffff" : (theme.id === "light" ? "#111827" : "#f2f3f5"),
                    fontSize: 14,
                    fontFamily: "Josefin Sans",
                    paddingVertical: 8,
                  }}
                  value={photoPreview.caption}
                  onChangeText={(text) => setPhotoPreview((prev) => prev ? { ...prev, caption: text } : null)}
                  placeholder="Add a caption..."
                  placeholderTextColor="#72767d"
                />
              </View>

              {/* Action Buttons: Retake vs Send */}
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    paddingVertical: 12,
                    borderRadius: 14,
                    backgroundColor: isAmoled ? "#161616" : (theme.id === "light" ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.08)"),
                    borderWidth: 1,
                    borderColor: isAmoled ? "#2a2a2a" : (theme.id === "light" ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.12)"),
                  }}
                  onPress={handleRetakePhoto}
                >
                  <RotateCcw size={16} color="#949ba4" />
                  <Text style={{ color: theme.id === "light" ? "#374151" : "#dbdee1", fontSize: 13, fontWeight: "700", fontFamily: "Josefin Sans" }}>
                    Retake
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    flex: 1.5,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    paddingVertical: 12,
                    borderRadius: 14,
                    backgroundColor: theme.accent || "#3b82f6",
                  }}
                  onPress={() => handleSendCapturedPhoto()}
                >
                  <Send size={15} color="#ffffff" />
                  <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "700", fontFamily: "Josefin Sans" }}>
                    Send Photo
                  </Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      )}

      {/* ========================================================= */}
      {/* WEB PDF VIEWER MODAL */}
      {/* ========================================================= */}
      {pdfViewerUrl && (
        <Modal visible={true} transparent animationType="fade" onRequestClose={() => setPdfViewerUrl(null)}>
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.85)",
              justifyContent: "center",
              alignItems: "center",
              padding: 16,
              zIndex: 3000,
            }}
          >
            <View
              style={{
                width: Math.min(920, width - 24),
                height: Math.min(820, height - 32),
                backgroundColor: isAmoled ? "#000000" : (theme.id === "light" ? "#ffffff" : "#1e1f22"),
                borderRadius: 20,
                borderWidth: 1,
                borderColor: isAmoled ? "#2a2a2a" : (theme.id === "light" ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.12)"),
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                ...(Platform.OS === "web" ? { boxShadow: "0 24px 60px rgba(0,0,0,0.6)" } : {}),
              } as any}
            >
              {/* Modal Header */}
              <View
                style={{
                  height: 52,
                  paddingHorizontal: 16,
                  borderBottomWidth: 1,
                  borderBottomColor: isAmoled ? "#222222" : (theme.id === "light" ? "#e5e7eb" : "rgba(255,255,255,0.08)"),
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  backgroundColor: isAmoled ? "#0a0a0a" : (theme.id === "light" ? "#f9fafb" : "#2b2d31"),
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, marginRight: 12 }}>
                  <View style={{ width: 28, height: 28, borderRadius: 6, backgroundColor: "#ef4444", justifyContent: "center", alignItems: "center" }}>
                    <FileText size={16} color="#ffffff" />
                  </View>
                  <Text style={{ color: isAmoled ? "#ffffff" : (theme.id === "light" ? "#111827" : "#f2f3f5"), fontSize: 14, fontWeight: "700", fontFamily: "Josefin Sans" }} numberOfLines={1}>
                    {pdfViewerTitle}
                  </Text>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  {Platform.OS === "web" && typeof window !== "undefined" && (
                    <TouchableOpacity
                      onPress={() => window.open(pdfViewerUrl, "_blank")}
                      style={{
                        paddingVertical: 6,
                        paddingHorizontal: 10,
                        borderRadius: 8,
                        backgroundColor: "rgba(255,255,255,0.08)",
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <ExternalLink size={14} color="#949ba4" />
                      <Text style={{ color: "#949ba4", fontSize: 12, fontWeight: "600", fontFamily: "Josefin Sans" }}>
                        Open in New Tab
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => setPdfViewerUrl(null)} style={{ padding: 6, borderRadius: 8 }}>
                    <X size={20} color="#949ba4" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* PDF Content Area */}
              <View style={{ flex: 1, backgroundColor: "#525659" }}>
                {Platform.OS === "web" ? (
                  <iframe
                    src={pdfViewerUrl}
                    title={pdfViewerTitle}
                    style={{ width: "100%", height: "100%", border: "none" } as any}
                  />
                ) : (
                  <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
                    <Text style={{ color: "#ffffff" }}>PDF Preview</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        </Modal>
      )}
      {settingsVisible && user && (
        <ChatSettingsModal 
          visible={settingsVisible} 
          onClose={() => setSettingsVisible(false)} 
          chatId={id as string} 
          userId={user.id} 
          isGroup={isGroup}
          targetUser={targetUser}
          currentSettings={chatSettings} 
          onSettingsSaved={(newSettings) => {
            setChatSettings(newSettings);
            if (newSettings.wallpaper_deck) {
              setWallpaperDeck(newSettings.wallpaper_deck);
              wallpaperDeckRef.current = newSettings.wallpaper_deck;
            }
            if (newSettings.partner_nickname !== undefined || newSettings.nickname !== undefined) {
              const newNick = newSettings.partner_nickname || newSettings.nickname || null;
              setTargetUser((prev: any) => prev ? { ...prev, nickname: newNick } : prev);
            }
            if (newSettings.sticker_size_sync_partner && typingChannelRef.current) {
              typingChannelRef.current.send({
                type: "broadcast",
                event: "sticker_size_sync",
                payload: {
                  size: newSettings.sticker_size || "small",
                  sender_id: user.id,
                  updatedAt: Date.now(),
                },
              });
            }
            if (newSettings.bubble_scale_sync_partner && typingChannelRef.current) {
              typingChannelRef.current.send({
                type: "broadcast",
                event: "bubble_scale_sync",
                payload: {
                  scale: Number(newSettings.bubble_scale) || 1,
                  sender_id: user.id,
                  updatedAt: Date.now(),
                },
              });
            }
            if (newSettings.liquid_glass?.syncPartner && typingChannelRef.current) {
              typingChannelRef.current.send({
                type: "broadcast",
                event: "liquid_glass_sync",
                payload: {
                  settings: normalizeLiquidGlass(newSettings.liquid_glass),
                  sender_id: user.id,
                  updatedAt: Date.now(),
                },
              });
            }
          }} 
          onSendAlert={handleSendAlert} 
          myProfile={myProfile}
          publicFeatures={publicFeatures}
          chatAvatars={chatAvatars}
          onChatAvatarUpdated={(uId, url) => setChatAvatars(prev => ({ ...prev, [uId]: url }))}
        />
      )}
      {infoVisible && user && (
        <ChatInfoModal 
          visible={infoVisible} 
          onClose={() => setInfoVisible(false)} 
          chatId={id as string} 
          isGroup={isGroup} 
          targetUser={targetUser} 
          currentUserId={user.id}
          chatAvatar={targetUser?.id ? chatAvatars[targetUser.id] : null}
          onGroupUpdated={(updated) => {
            setGroupChatData((prev: any) => ({ ...prev, ...updated }));
          }}
          onMembersChanged={(count) => setGroupMemberCount(count)}
          onOpenImageViewer={(url) => setImageViewerUrl(url)}
          radarDistanceKm={radarDistanceKm}
        />
      )}
      <ZoomableImageViewer
        visible={!!imageViewerData.url}
        imageUrl={imageViewerData.url}
        images={imageViewerData.images}
        initialIndex={imageViewerData.initialIndex}
        onClose={() => setImageViewerUrl(null)}
        onDownload={handleDownloadImage}
        onCopy={handleCopyImage}
        viewerToast={viewerToast}
      />
      <Modal visible={!!customAlert} transparent animationType="fade" onRequestClose={() => {}}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ width: '90%', maxWidth: 440, backgroundColor: '#313338', borderRadius: 8, overflow: 'hidden' }}>
            <View style={{ padding: 24, paddingBottom: 16 }}>
              <Text style={{ color: '#f2f3f5', fontSize: 20, fontWeight: '800', textTransform: 'uppercase', marginBottom: 12 }}>{customAlert?.title}</Text>
              <Text style={{ color: '#dbdee1', fontSize: 16, lineHeight: 22 }}>{customAlert?.message}</Text>
            </View>
            <View style={{ backgroundColor: '#2b2d31', padding: 16, flexDirection: 'row', justifyContent: 'flex-end', gap: 12 }}>
              <TouchableOpacity onPress={() => handleRespondToAlert(customAlert?.cancelText || "Cancel")} style={{ paddingVertical: 10, paddingHorizontal: 16 }}>
                <Text style={{ color: '#f2f3f5', fontSize: 15, fontWeight: '500' }}>{customAlert?.cancelText}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleRespondToAlert(customAlert?.actionText || "Action")} style={{ backgroundColor: '#f23f43', paddingVertical: 10, paddingHorizontal: 20, borderRadius: 8 }}>
                <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '600' }}>{customAlert?.actionText}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 6-Hour Ephemeral Mood Picker Modal */}
      <Modal
        visible={isMoodPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsMoodPickerOpen(false)}
      >
        <Pressable
          style={{
            flex: 1,
            backgroundColor: "rgba(0, 0, 0, 0.65)",
            justifyContent: "flex-end",
          }}
          onPress={() => setIsMoodPickerOpen(false)}
        >
          <Pressable
            style={{
              backgroundColor: isAmoled ? "#0a0a0c" : (theme.surface || "#181a20"),
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              borderTopWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.12)",
              paddingHorizontal: 20,
              paddingTop: 16,
              paddingBottom: Platform.OS === "ios" ? 36 : 24,
              maxHeight: "80%",
            }}
            onPress={(e) => e.stopPropagation()}
          >
            {/* Grab handle */}
            <View
              style={{
                width: 36,
                height: 4,
                borderRadius: 2,
                backgroundColor: "rgba(255, 255, 255, 0.25)",
                alignSelf: "center",
                marginBottom: 16,
              }}
            />

            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Sparkles size={18} color="#f43f5e" />
                <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "700", fontFamily: "Josefin Sans" }}>
                  Set 6-Hour Ephemeral Mood
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsMoodPickerOpen(false)}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: "rgba(255, 255, 255, 0.1)",
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <X size={15} color="#ffffff" />
              </TouchableOpacity>
            </View>

            <Text style={{ color: "rgba(255, 255, 255, 0.5)", fontSize: 12, fontFamily: "Josefin Sans", marginBottom: 16 }}>
              Shows in the Dynamic Island and automatically expires after 6 hours.
            </Text>

            {/* Current Active Mood Display */}
            {myMood && isMoodActive(myMood) && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: "rgba(244, 63, 94, 0.12)",
                  borderWidth: 1,
                  borderColor: "rgba(244, 63, 94, 0.25)",
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  marginBottom: 16,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ fontSize: 18 }}>{myMood.emoji}</Text>
                  <View>
                    <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "600", fontFamily: "Josefin Sans" }}>
                      {myMood.text}
                    </Text>
                    <Text style={{ color: "rgba(255, 255, 255, 0.5)", fontSize: 10.5, fontFamily: "Josefin Sans" }}>
                      Active • {formatMoodRemaining(myMood.timestamp)}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={handleClearMyMood}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 8,
                    backgroundColor: "rgba(239, 68, 68, 0.2)",
                    borderWidth: 1,
                    borderColor: "rgba(239, 68, 68, 0.4)",
                  }}
                >
                  <Text style={{ color: "#ef4444", fontSize: 11, fontWeight: "600", fontFamily: "Josefin Sans" }}>
                    Clear
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Presets Grid */}
            <Text style={{ color: "rgba(255, 255, 255, 0.7)", fontSize: 12, fontWeight: "600", fontFamily: "Josefin Sans", marginBottom: 8 }}>
              Quick Presets
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
              {MOOD_PRESETS.map((preset) => (
                <TouchableOpacity
                  key={preset.label}
                  onPress={() => handleSelectMood(preset.emoji, preset.label)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 12,
                    backgroundColor: myMood?.text === preset.label
                      ? "rgba(244, 63, 94, 0.2)"
                      : "rgba(255, 255, 255, 0.07)",
                    borderWidth: 1,
                    borderColor: myMood?.text === preset.label
                      ? "#f43f5e"
                      : "rgba(255, 255, 255, 0.1)",
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={{ fontSize: 14 }}>{preset.emoji}</Text>
                  <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "600", fontFamily: "Josefin Sans" }}>
                    {preset.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Custom Mood Input */}
            <Text style={{ color: "rgba(255, 255, 255, 0.7)", fontSize: 12, fontWeight: "600", fontFamily: "Josefin Sans", marginBottom: 8 }}>
              Or write your own
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <TextInput
                value={customMoodEmoji}
                onChangeText={(t) => setCustomMoodEmoji(t.slice(-2))}
                style={{
                  width: 44,
                  height: 42,
                  borderRadius: 12,
                  backgroundColor: "rgba(255, 255, 255, 0.08)",
                  borderWidth: 1,
                  borderColor: "rgba(255, 255, 255, 0.15)",
                  textAlign: "center",
                  fontSize: 18,
                  color: "#ffffff",
                }}
                maxLength={4}
              />
              <TextInput
                value={customMoodText}
                onChangeText={setCustomMoodText}
                placeholder="What are you doing?"
                placeholderTextColor="rgba(255, 255, 255, 0.35)"
                maxLength={30}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 12,
                  backgroundColor: "rgba(255, 255, 255, 0.08)",
                  borderWidth: 1,
                  borderColor: "rgba(255, 255, 255, 0.15)",
                  paddingHorizontal: 12,
                  color: "#ffffff",
                  fontSize: 13,
                  fontFamily: "Josefin Sans",
                }}
              />
              <TouchableOpacity
                onPress={() => {
                  if (customMoodText.trim()) {
                    handleSelectMood(customMoodEmoji || "✨", customMoodText.trim());
                    setCustomMoodText("");
                  }
                }}
                disabled={!customMoodText.trim()}
                style={{
                  height: 42,
                  paddingHorizontal: 16,
                  borderRadius: 12,
                  backgroundColor: customMoodText.trim() ? "#f43f5e" : "rgba(244, 63, 94, 0.3)",
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "700", fontFamily: "Josefin Sans" }}>
                  Set
                </Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </RNAnimated.View>
  );

  if (isDesktop) {
    return (
      <View style={{ flex: 1, flexDirection: "row", backgroundColor: isAmoled ? "#000000" : theme.background, overflow: "hidden" }}>
        {!sidebarCollapsed && (
          <View style={{ width: 380, height: "100%", zIndex: 10, backgroundColor: isAmoled ? "#000000" : theme.background, overflow: "hidden" }}>
            <ChatSidebar
              activeChatId={id as string}
              onSelectChat={(selectedId, selectedName) => {
                if (selectedId === id) return;
                router.replace({ pathname: "/chat", params: { id: selectedId, name: selectedName } });
              }}
              onToggleCollapse={toggleSidebar}
            />
          </View>
        )}
        <View key={id as string} style={{ flex: 1, height: "100%", position: "relative", overflow: "hidden", borderRadius: screenRadius }}>
          {chatViewContent}
        </View>
      </View>
    );
  }

  return chatViewContent;
}

const createStyles = (isAmoled: boolean, theme: any, isDesktop: boolean = false) => {
  const bg = isAmoled ? '#000000' : theme.background;
  const surface = isAmoled ? '#000000' : (theme.surface || '#2b2d31');
  const border = isAmoled ? '#222222' : (theme.border || '#1e1f22');
  const text = isAmoled ? '#ffffff' : (theme.text || '#dbdee1');
  const textMuted = isAmoled ? '#888888' : (theme.textMuted || '#949ba4');
  const accent = theme.accent || '#5865F2';
  const inputBg = isAmoled ? '#000000' : (theme.surface || '#2b2d31');
  const screenRadius = theme.screenRadius ?? 0;

  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: bg },
  container: { flex: 1, height: "100%", backgroundColor: bg, maxWidth: "100%" as any, width: "100%", borderLeftWidth: 0, borderRightWidth: 0, overflow: "hidden", borderRadius: screenRadius },
  floatingHeaderWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: isDesktop ? 20 : 10,
    paddingTop: Platform.OS === "ios" ? 52 : (isDesktop ? 16 : 44),
    paddingBottom: 6,
    zIndex: 100,
    gap: 8,
  },
  anniversaryPillAnchor: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 96,
  },
  anniversaryCountdownPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 9999,
    backgroundColor: "rgba(244, 63, 94, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(244, 63, 94, 0.38)",
    backdropFilter: "blur(16px)",
    WebkitBackdropFilter: "blur(16px)",
    shadowColor: "#f43f5e",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
    ...(Platform.OS === "web" ? {
      boxShadow: "0 2px 14px rgba(244, 63, 94, 0.28)",
      cursor: "pointer",
    } : {}),
  } as any,
  anniversaryUnlockedPill: {
    backgroundColor: "rgba(244, 63, 94, 0.25)",
    borderColor: "rgba(251, 113, 133, 0.6)",
    ...(Platform.OS === "web" ? {
      boxShadow: "0 0 18px rgba(244, 63, 94, 0.45), 0 2px 10px rgba(0, 0, 0, 0.3)",
    } : {}),
  } as any,
  anniversaryPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#fecdd3",
    letterSpacing: 0.2,
  },
  headerPill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 9999,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 5,
    backdropFilter: "blur(20px)",
  } as any,
  headerBackPill: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: "center",
    alignItems: "center",
  },
  headerProfilePill: {
    flex: 1,
    height: 46,
    borderRadius: 9999,
    paddingLeft: 5,
    paddingRight: 14,
  },
  headerActionsPill: {
    height: 46,
    borderRadius: 9999,
    paddingHorizontal: 6,
    gap: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  moreDropdownMenu: {
    position: "absolute",
    top: (Platform.OS === "ios" ? 52 : (isDesktop ? 16 : 44)) + 50,
    right: isDesktop ? 20 : 10,
    width: 240,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 6,
    zIndex: 10000,
    elevation: 25,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    backdropFilter: "blur(20px)",
  } as any,
  moreDropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 12,
  },
  moreDropdownIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  moreDropdownItemText: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Josefin Sans",
  },
  moreDropdownDivider: {
    height: 1,
    marginHorizontal: 12,
    opacity: 0.5,
  },
  floatingAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: surface,
  },
  floatingIconBtn: {
    padding: 7,
    borderRadius: 18,
  },
  headerTitle: { color: text, fontSize: 16, fontWeight: "700", fontFamily: "Josefin Sans" },
  hashIcon: { color: textMuted, fontSize: 18, fontWeight: "400" },
  lastSeenText: { color: "#23a559", fontSize: 12, fontWeight: "600", marginTop: 2, fontFamily: "Josefin Sans" },
  groupSubtitle: { color: textMuted, fontSize: 12, fontWeight: "500", marginTop: 2, fontFamily: "Josefin Sans" },
  streakText: { color: "#f43f5e", fontSize: 12, fontWeight: "600", marginTop: 2, fontFamily: "Josefin Sans" },
  offlineText: { color: textMuted, fontFamily: "Josefin Sans" },
  emptyContainer: { flex: 1, justifyContent: "flex-end", padding: 16, paddingBottom: 40 },
  hashCircle: { width: 68, height: 68, borderRadius: 34, backgroundColor: inputBg, justifyContent: "center", alignItems: "center", marginBottom: 16 },
  welcomeTitle: { color: text, fontSize: 24, fontWeight: "bold", marginBottom: 8, fontFamily: "Josefin Sans" },
  welcomeSubtitle: { color: textMuted, fontSize: 16, fontFamily: "Josefin Sans" },
  listContainer: { paddingHorizontal: isDesktop ? 20 : 16, paddingTop: Platform.OS === "web" ? (isDesktop ? 74 : 82) : 98, paddingBottom: 110 },
  messageContainer: {
    flexDirection: "row",
    marginBottom: 18,
    alignItems: "flex-end",
    ...(Platform.OS === "web" ? ({
      userSelect: "none",
      WebkitUserSelect: "none",
      WebkitTouchCallout: "none",
    } as any) : {}),
  },
  messageContainerLeft: { justifyContent: "flex-start", alignItems: "flex-start" },
  messageContainerRight: { justifyContent: "flex-end", alignItems: "flex-end" },
  avatarSlot: { width: 28, marginRight: 8 },
  previewImage: { width: "100%", height: "100%", resizeMode: "cover" },
  dimOverlay: { ...StyleSheet.absoluteFill },
  emptyPreviewBox: { flex: 1, justifyContent: "center", alignItems: "center" },
  messageAvatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: surface },
  avatarFallback: { justifyContent: "center", alignItems: "center" },
  messageContent: {
    maxWidth: isDesktop ? "68%" : "82%",
    minWidth: 0,
    flexShrink: 1,
  },
  messageContentLeft: { alignItems: "flex-start" },
  messageContentRight: { alignItems: "flex-end" },
  messageSender: { color: textMuted, fontSize: 12, fontWeight: "600", marginBottom: 3, marginLeft: 2, fontFamily: "Josefin Sans" },
  messageBubble: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 18,
    maxWidth: "100%",
    boxSizing: "border-box" as any,
    ...(Platform.OS === "web" ? ({
      userSelect: "none",
      WebkitUserSelect: "none",
      WebkitTouchCallout: "none",
      wordBreak: "break-word",
      overflowWrap: "anywhere",
      transition: "background-color 0.65s ease, border-color 0.65s ease, color 0.45s ease",
    } as any) : {}),
  },
  messageBubbleLeft: { backgroundColor: surface },
  messageBubbleRight: { backgroundColor: accent },
  bubbleFlatTop: { borderTopRightRadius: 4 },
  bubbleFlatTopLeft: { borderTopLeftRadius: 4 },
  bubbleFlatBottom: { borderBottomLeftRadius: 4 },
  bubbleFlatBottomRight: { borderBottomRightRadius: 4 },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: Platform.OS === "web" ? '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Segoe UI Emoji", "Segoe UI Symbol", "Apple Color Emoji", "Noto Color Emoji", sans-serif' : undefined,
    ...(Platform.OS === "web" ? ({
      userSelect: "none",
      WebkitUserSelect: "none",
      WebkitTouchCallout: "none",
      wordBreak: "break-word",
      overflowWrap: "anywhere",
      whiteSpace: "pre-wrap",
    } as any) : {}),
  },
  messageTextLeft: { color: text },
  messageTextRight: { color: text },
  msgMeta: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  timeText: { color: textMuted, fontSize: 10.5, fontWeight: "500", fontFamily: "Josefin Sans" },
  checkIcon: { marginLeft: 3 },
  inlineImage: { maxWidth: 280, maxHeight: 320, minWidth: 140, minHeight: 100, width: "100%", height: "auto", borderRadius: 12, resizeMode: "cover" },
  replyQuote: {
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 4,
    borderLeftWidth: 3.5,
    borderLeftColor: accent,
    backgroundColor: isAmoled ? "rgba(255,255,255,0.08)" : (theme.id === "light" ? "rgba(0,0,0,0.06)" : "rgba(0,0,0,0.20)"),
    maxWidth: "100%",
  } as any,
  replyQuoteLeft: { alignSelf: "stretch" },
  replyQuoteRight: { alignSelf: "stretch", backgroundColor: "rgba(0,0,0,0.18)" },
  replyQuoteSender: { color: text, fontSize: 12, fontWeight: "700", marginBottom: 1, fontFamily: "Josefin Sans" },
  replyQuoteText: { color: textMuted, fontSize: 12.5, fontFamily: "Josefin Sans" },
  messageActions: {
    position: "absolute",
    top: -2,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: isAmoled
      ? "rgba(18, 18, 22, 0.82)"
      : (theme.id === "light"
        ? "rgba(255, 255, 255, 0.85)"
        : (theme.id === "pink"
          ? "rgba(252, 231, 243, 0.85)"
          : "rgba(35, 37, 43, 0.82)")),
    borderWidth: 1,
    borderColor: isAmoled
      ? "rgba(255, 255, 255, 0.12)"
      : (theme.id === "light"
        ? "rgba(0, 0, 0, 0.08)"
        : (theme.id === "pink"
          ? "rgba(131, 24, 67, 0.12)"
          : "rgba(255, 255, 255, 0.12)")),
    borderRadius: 14,
    paddingHorizontal: 4,
    paddingVertical: 3,
    gap: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 8,
    backdropFilter: "blur(20px)",
    WebkitBackdropFilter: "blur(20px)",
    zIndex: 50,
  } as any,
  actionIcon: {
    padding: 6,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    ...(Platform.OS === "web" ? { cursor: "pointer", transition: "all 0.15s ease" } : {}),
  } as any,
  actionIconHover: {
    backgroundColor: isAmoled ? "rgba(255, 255, 255, 0.16)" : (theme.id === "light" ? "rgba(0, 0, 0, 0.08)" : "rgba(255, 255, 255, 0.14)"),
  },
  actionIconDeleteHover: {
    backgroundColor: "rgba(242, 63, 67, 0.18)",
  },
  typingBanner: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 23,
    marginBottom: 8,
    marginLeft: 4,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
    backdropFilter: "blur(20px)",
    WebkitBackdropFilter: "blur(20px)",
  } as any,
  typingText: { fontSize: 13, fontStyle: "italic", fontWeight: "600", fontFamily: "Josefin Sans" },
  thinkingOfYouBanner: {
    position: "absolute",
    alignSelf: "center",
    zIndex: 100,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 9999,
    borderWidth: 1.5,
    shadowColor: "#f43f5e",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
    backdropFilter: "blur(20px)",
    WebkitBackdropFilter: "blur(20px)",
    ...(Platform.OS === "web" ? {
      boxShadow: "0 4px 20px rgba(244, 63, 94, 0.35)",
    } : {}),
  } as any,
  thinkingOfYouText: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
    fontFamily: "'Josefin Sans', sans-serif",
  },
  replyBanner: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 23,
    marginBottom: 6,
    borderWidth: 1,
    overflow: "hidden",
    backdropFilter: "blur(20px)",
    WebkitBackdropFilter: "blur(20px)",
  } as any,
  replyBannerSender: { fontSize: 12, fontWeight: "700", fontFamily: "Josefin Sans" },
  replyBannerText: { fontSize: 13, fontFamily: "Josefin Sans" },
  editingBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    marginBottom: 6,
    borderWidth: 1,
    backdropFilter: "blur(20px)",
    WebkitBackdropFilter: "blur(20px)",
  } as any,
  editingBannerText: { fontSize: 14, fontWeight: "bold", fontFamily: "Josefin Sans" },
  inputArea: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "transparent",
    zIndex: 100,
  },
  inputAreaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: isAmoled ? "rgba(0,0,0,0.85)" : (theme.id === "light" ? "rgba(255,255,255,0.88)" : (theme.id === "pink" ? "rgba(252,231,243,0.88)" : "rgba(43,45,49,0.88)")),
    borderRadius: 9999,
    paddingLeft: 7,
    paddingRight: 12,
    paddingVertical: 0,
    height: 46,
    minHeight: 46,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: isAmoled ? "#222222" : (theme.id === "light" ? "rgba(0,0,0,0.08)" : (theme.id === "pink" ? "rgba(131,24,67,0.12)" : "rgba(255,255,255,0.08)")),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 5,
    backdropFilter: "blur(20px)",
  } as any,
  attachButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: isAmoled ? "#222" : (theme.accent || "#5865F2"),
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 2,
    marginRight: 6,
  },
  inputIconButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 4,
  },
  textInput: {
    flex: 1,
    color: isAmoled ? "#ffffff" : (theme.id === "pink" ? "#ffffff" : theme.text),
    fontSize: 15,
    lineHeight: 20,
    minHeight: 20,
    alignSelf: "center",
    paddingTop: 0,
    paddingBottom: 0,
    paddingHorizontal: 8,
    outlineStyle: "none" as any,
    textAlignVertical: "center",
    position: "relative",
    zIndex: 10,
    fontFamily: Platform.OS === "web" ? '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Segoe UI Emoji", "Segoe UI Symbol", "Apple Color Emoji", "Noto Color Emoji", sans-serif' : undefined,
  },
  circularSendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: isAmoled ? "rgba(0,0,0,0.85)" : (theme.id === "light" ? "rgba(255,255,255,0.88)" : (theme.id === "pink" ? "rgba(252,231,243,0.88)" : "rgba(43,45,49,0.88)")),
    borderWidth: 1,
    borderColor: isAmoled ? "#222222" : (theme.id === "light" ? "rgba(0,0,0,0.08)" : (theme.id === "pink" ? "rgba(131,24,67,0.12)" : "rgba(255,255,255,0.08)")),
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 5,
    backdropFilter: "blur(20px)",
  } as any,
  systemMessageContainer: { paddingVertical: 12, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", marginVertical: 8 },
  systemMessageText: { color: textMuted, fontSize: 14, fontStyle: "italic", textAlign: "center" },
  imageViewerOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.94)", justifyContent: "center", alignItems: "center" },
  imageViewerImg: { width: "100%", height: "85%" } as any,
  imageViewerToolbar: {
    position: "absolute",
    top: Platform.OS === "web" ? 24 : 52,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(20, 20, 24, 0.78)",
    borderRadius: 24,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    zIndex: 100,
  },
  imageViewerToolBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    justifyContent: "center",
    alignItems: "center",
  },
  imageViewerToast: {
    position: "absolute",
    bottom: 48,
    backgroundColor: "rgba(24, 24, 28, 0.92)",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    zIndex: 100,
  },
  imageViewerToastText: {
    color: "#ffffff",
    fontSize: 14,
    fontFamily: "Josefin Sans",
    fontWeight: "600",
  },
  formatChip: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: isAmoled ? "#222" : "rgba(255, 255, 255, 0.08)",
    justifyContent: "center",
    alignItems: "center",
  },
  mobileActionBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "flex-end",
  },
  mobileActionCard: {
    backgroundColor: isAmoled ? "#121214" : theme.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    borderTopWidth: 1,
    borderColor: isAmoled ? "rgba(255, 255, 255, 0.12)" : theme.border,
  },
  mobileActionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: isAmoled ? "rgba(255, 255, 255, 0.08)" : theme.border,
    marginBottom: 8,
  },
  mobileActionHeaderText: {
    color: theme.accent || "#5865F2",
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    flex: 1,
  },
  mobileActionItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: isAmoled ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.05)",
  },
  mobileActionItemText: {
    color: isAmoled ? "#ffffff" : theme.text,
    fontSize: 15,
    fontWeight: "600",
  },
});
};


// --- Circular Buffer / Upload Progress Ring Component ---
const CircularProgressRing = React.memo(({ percent }: { percent: number }) => {
  const size = 52;
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const cleanPct = Math.max(1, Math.min(100, Math.round(percent)));
  const offset = circumference - (circumference * cleanPct) / 100;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: "rgba(0, 0, 0, 0.68)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.16)",
        justifyContent: "center",
        alignItems: "center",
        ...(Platform.OS === "web" ? { backdropFilter: "blur(6px)" } : {}),
      } as any}
    >
      {Platform.OS === "web" ? (
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          style={{ position: "absolute", top: 0, left: 0 } as any}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="rgba(255, 255, 255, 0.22)"
            strokeWidth={strokeWidth}
            fill="none"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#3b82f6"
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: "stroke-dashoffset 0.18s ease" } as any}
          />
        </svg>
      ) : (
        <ActivityIndicator size="small" color="#3b82f6" />
      )}
      <Text
        style={{
          color: "#ffffff",
          fontSize: 11,
          fontWeight: "700",
          fontFamily: "Josefin Sans",
          zIndex: 2,
        }}
      >
        {cleanPct}%
      </Text>
    </View>
  );
});

// --- Dynamic Image Sizing & WhatsApp-Style Clumped Media Grid Components ---
const DynamicImage = React.memo(({ uri, onPress, style, item, showTail = false, isMe = false, cornerRadius = 18 }: { uri: string; onPress: () => void; style?: any; item?: Message; showTail?: boolean; isMe?: boolean; cornerRadius?: number }) => {
  const [aspectRatio, setAspectRatio] = useState<number>(1.2);
  const [hasError, setHasError] = useState<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [downloadPct, setDownloadPct] = useState<number>(20);

  const webSafeUri = useMemo(() => {
    return Platform.OS === "web" ? getWebCompatibleImageUrl(uri) : uri;
  }, [uri]);

  const isUploading = item?.status === "sending" || (typeof item?.upload_progress === "number" && item.upload_progress < 100);
  const uploadPct = typeof item?.upload_progress === "number" ? Math.max(1, Math.min(100, Math.round(item.upload_progress))) : 1;

  useEffect(() => {
    if (!webSafeUri || typeof webSafeUri !== "string") return;
    setHasError(false);
    try {
      Image.getSize(
        webSafeUri,
        (w, h) => {
          if (w && h) {
            const ratio = w / h;
            setAspectRatio(Math.max(0.65, Math.min(1.75, ratio)));
          }
        },
        (err) => {
          console.warn("[DynamicImage] Failed to get image size for:", webSafeUri, err);
        }
      );
    } catch (e) {}
  }, [webSafeUri]);

  useEffect(() => {
    if (isUploading || isLoaded) return;
    const t1 = setTimeout(() => setDownloadPct(50), 200);
    const t2 = setTimeout(() => setDownloadPct(80), 500);
    const t3 = setTimeout(() => setDownloadPct(95), 1100);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [isUploading, isLoaded]);

  if (!webSafeUri || typeof webSafeUri !== "string") return null;

  const maxW = 274;
  const computedW = Math.min(maxW, Math.max(160, 220 * (aspectRatio >= 1 ? Math.min(1.35, aspectRatio) : 1)));
  const computedH = Math.min(330, computedW / aspectRatio);

  if (hasError) {
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.8}
        style={[
          {
            width: computedW,
            minHeight: 110,
            borderRadius: 12,
            backgroundColor: "rgba(255, 255, 255, 0.06)",
            borderWidth: 1,
            borderColor: "rgba(239, 68, 68, 0.3)",
            padding: 12,
            justifyContent: "center",
            alignItems: "center",
          },
          style,
        ]}
      >
        <Text style={{ color: "#f87171", fontSize: 12, fontWeight: "600", marginBottom: 4 }}>
          Photo unavailable
        </Text>
        <Text style={{ color: "rgba(255, 255, 255, 0.45)", fontSize: 10, textAlign: "center" }} numberOfLines={2}>
          {uri}
        </Text>
      </TouchableOpacity>
    );
  }

  const showLoadingOverlay = isUploading || (!isLoaded && !item?.isMe);
  const currentPct = isUploading ? uploadPct : (isLoaded ? 100 : downloadPct);
  const r = Math.min(cornerRadius || 18, 18);
  const tailOffset = showTail ? 8 : 0;
  const totalW = computedW + tailOffset;
  const h = computedH;

  const photoClipPath = useMemo(() => {
    if (!showTail) return "";
    if (isMe) {
      const bw = computedW;
      return `M ${r} 0 L ${bw + 5.4} 0 C ${bw + 7.6} 0 ${bw + 8.2} 2.0 ${bw + 6.7} 3.5 C ${bw + 4.2} 6.0 ${bw + 1.8} 8.6 ${bw} 12 L ${bw} ${h - r} Q ${bw} ${h} ${bw - r} ${h} L ${r} ${h} Q 0 ${h} 0 ${h - r} L 0 ${r} Q 0 0 ${r} 0 Z`;
    }
    return `M 2.6 0 L ${totalW - r} 0 Q ${totalW} 0 ${totalW} ${r} L ${totalW} ${h - r} Q ${totalW} ${h} ${totalW - r} ${h} L ${8 + r} ${h} Q 8 ${h} 8 ${h - r} L 8 12 C 6.2 8.6 3.8 6.0 1.3 3.5 C -0.2 2.0 0.4 0 2.6 0 Z`;
  }, [showTail, isMe, computedW, totalW, h, r]);

  const clipId = useMemo(() => `photo_clip_${(item?.id || Math.random().toString(36).slice(2)).replace(/[^a-zA-Z0-9_-]/g, "")}`, [item?.id]);

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={[
        {
          width: totalW,
          height: h,
          borderRadius: showTail ? 0 : r,
          overflow: "hidden",
          position: "relative",
          backgroundColor: "transparent",
          marginRight: showTail && isMe ? -8 : 0,
          marginLeft: showTail && !isMe ? -8 : 0,
        },
        showTail && Platform.OS === "web" && photoClipPath
          ? ({
              clipPath: `path('${photoClipPath}')`,
              WebkitClipPath: `path('${photoClipPath}')`,
            } as any)
          : {},
        style,
      ]}
    >
      {showTail && Platform.OS !== "web" && photoClipPath ? (
        <Svg width={totalW} height={h}>
          <Defs>
            <ClipPath id={clipId}>
              <Path d={photoClipPath} />
            </ClipPath>
          </Defs>
          <SvgImage
            width={totalW}
            height={h}
            href={{ uri: webSafeUri }}
            clipPath={`url(#${clipId})`}
            preserveAspectRatio="xMidYMid slice"
            onLoad={() => {
              setIsLoaded(true);
              setDownloadPct(100);
            }}
          />
        </Svg>
      ) : (
        <Image
          source={{ uri: webSafeUri }}
          onLoad={() => {
            setIsLoaded(true);
            setDownloadPct(100);
          }}
          onError={(e) => {
            console.warn("[DynamicImage] Image loading error:", webSafeUri, e.nativeEvent);
            setHasError(true);
          }}
          style={[
            {
              width: "100%",
              height: "100%",
              borderRadius: showTail ? 0 : r,
              resizeMode: "cover",
            },
            showLoadingOverlay && Platform.OS === "web"
              ? ({
                  filter: "blur(14px)",
                  transform: "scale(1.08)",
                  transition: "filter 0.35s ease, transform 0.35s ease",
                } as any)
              : ({
                  filter: "blur(0px)",
                  transform: "scale(1)",
                  transition: "filter 0.35s ease, transform 0.35s ease",
                } as any),
          ]}
        />
      )}

      {showLoadingOverlay && (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "rgba(0, 0, 0, 0.18)",
            zIndex: 10,
          }}
        >
          <CircularProgressRing percent={currentPct} />
        </View>
      )}
    </TouchableOpacity>
  );
});

const MediaAlbumGrid = React.memo(({ items, setImageViewerUrl }: { items: any[]; setImageViewerUrl: (url: string, allUrls?: string[], index?: number) => void }) => {
  const total = items.length;
  const allUrls = React.useMemo(() => items.map((it: any) => it.text), [items]);

  if (total === 1) {
    return <DynamicImage uri={items[0].text} onPress={() => setImageViewerUrl(items[0].text, allUrls, 0)} item={items[0]} />;
  }

  if (total === 2) {
    return (
      <View style={{ flexDirection: "row", gap: 2, borderRadius: 12, overflow: "hidden", maxWidth: 274 }}>
        {items.map((item, idx) => (
          <TouchableOpacity key={item.id} onPress={() => setImageViewerUrl(item.text, allUrls, idx)} style={{ width: 136, height: 180 }} activeOpacity={0.85}>
            <Image source={{ uri: Platform.OS === "web" ? getWebCompatibleImageUrl(item.text) : item.text }} style={{ width: "100%", height: "100%", resizeMode: "cover" }} />
          </TouchableOpacity>
        ))}
      </View>
    );
  }

  if (total === 3) {
    return (
      <View style={{ flexDirection: "row", gap: 2, borderRadius: 12, overflow: "hidden", maxWidth: 274, height: 274 }}>
        <TouchableOpacity onPress={() => setImageViewerUrl(items[0].text, allUrls, 0)} style={{ width: 136, height: 274 }} activeOpacity={0.85}>
          <Image source={{ uri: Platform.OS === "web" ? getWebCompatibleImageUrl(items[0].text) : items[0].text }} style={{ width: "100%", height: "100%", resizeMode: "cover" }} />
        </TouchableOpacity>
        <View style={{ width: 136, height: 274, gap: 2 }}>
          <TouchableOpacity onPress={() => setImageViewerUrl(items[1].text, allUrls, 1)} style={{ width: 136, height: 136 }} activeOpacity={0.85}>
            <Image source={{ uri: Platform.OS === "web" ? getWebCompatibleImageUrl(items[1].text) : items[1].text }} style={{ width: "100%", height: "100%", resizeMode: "cover" }} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setImageViewerUrl(items[2].text, allUrls, 2)} style={{ width: 136, height: 136 }} activeOpacity={0.85}>
            <Image source={{ uri: Platform.OS === "web" ? getWebCompatibleImageUrl(items[2].text) : items[2].text }} style={{ width: "100%", height: "100%", resizeMode: "cover" }} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const displayItems = items.slice(0, 4);
  const remainingCount = total - 3;

  return (
    <View style={{ width: 274, height: 274, flexDirection: "row", flexWrap: "wrap", gap: 2, borderRadius: 12, overflow: "hidden" }}>
      {displayItems.map((item, idx) => {
        const isFourth = idx === 3 && total > 4;
        return (
          <TouchableOpacity
            key={item.id}
            onPress={() => setImageViewerUrl(item.text, allUrls, idx)}
            style={{ width: 136, height: 136, position: "relative" }}
            activeOpacity={0.85}
          >
            <Image source={{ uri: Platform.OS === "web" ? getWebCompatibleImageUrl(item.text) : item.text }} style={{ width: "100%", height: "100%", resizeMode: "cover" }} />
            {isFourth && (
              <View style={{
                position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
                backgroundColor: "rgba(0,0,0,0.55)",
                justifyContent: "center", alignItems: "center"
              }}>
                <Text style={{ color: "#ffffff", fontSize: 24, fontWeight: "bold" }}>
                  +{remainingCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
});

// --- Animated Glassmorphism Message Hover Action Bar ---
const MessageHoverActions = ({
  item,
  isMe,
  setReplyingTo,
  handlePinMessage,
  onCloseHover,
  setEditingMsgId,
  setInputText,
  deleteMessage,
  isAmoled,
  theme,
  styles,
}: any) => {
  const enterScale = useSharedValue(0.88);
  const enterOpacity = useSharedValue(0);
  const enterTranslateY = useSharedValue(4);

  useEffect(() => {
    enterScale.value = withSpring(1, { damping: 18, stiffness: 260, mass: 0.8 });
    enterOpacity.value = withTiming(1, { duration: 160 });
    enterTranslateY.value = withTiming(0, { duration: 160 });
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: enterOpacity.value,
    transform: [
      { scale: enterScale.value },
      { translateY: enterTranslateY.value },
    ],
  }));

  const [hoveredBtn, setHoveredBtn] = useState<string | null>(null);

  return (
    <Animated.View
      {...({ dataSet: { hoverActions: "true" } } as any)}
      style={[
        styles.messageActions,
        isMe ? { right: '100%', marginRight: 8, top: 0 } : { left: '100%', marginLeft: 8, top: 0, right: 'auto' },
        animatedStyle,
      ]}
    >
      <Pressable
        onPress={() => {
          setReplyingTo({ id: item.id, text: item.text, sender: item.sender });
          onCloseHover?.();
        }}
        onHoverIn={() => setHoveredBtn("reply")}
        onHoverOut={() => setHoveredBtn(null)}
        style={({ pressed }) => [
          styles.actionIcon,
          hoveredBtn === "reply" && styles.actionIconHover,
          pressed && { opacity: 0.7 },
        ]}
      >
        <Reply size={15} color={isAmoled ? "#ffffff" : (theme?.text || "#f2f3f5")} />
      </Pressable>

      <Pressable
        onPress={() => { handlePinMessage(item); onCloseHover?.(); }}
        onHoverIn={() => setHoveredBtn("pin")}
        onHoverOut={() => setHoveredBtn(null)}
        style={({ pressed }) => [
          styles.actionIcon,
          hoveredBtn === "pin" && styles.actionIconHover,
          pressed && { opacity: 0.7 },
        ]}
      >
        <Pin size={15} color={isAmoled ? "#ffffff" : (theme?.text || "#f2f3f5")} />
      </Pressable>

      {isMe && (
        <>
          <Pressable
            onPress={() => { setEditingMsgId(item.id); setInputText(item.text); onCloseHover?.(); }}
            onHoverIn={() => setHoveredBtn("edit")}
            onHoverOut={() => setHoveredBtn(null)}
            style={({ pressed }) => [
              styles.actionIcon,
              hoveredBtn === "edit" && styles.actionIconHover,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Edit2 size={15} color={isAmoled ? "#ffffff" : (theme?.text || "#f2f3f5")} />
          </Pressable>

          <Pressable
            onPress={() => deleteMessage(item.id)}
            onHoverIn={() => setHoveredBtn("delete")}
            onHoverOut={() => setHoveredBtn(null)}
            style={({ pressed }) => [
              styles.actionIcon,
              hoveredBtn === "delete" && styles.actionIconDeleteHover,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Trash2 size={15} color="#f23f43" />
          </Pressable>
        </>
      )}
    </Animated.View>
  );
};

// --- Snappy Animated Double Checkmark ---
const SnappyCheckmark = React.memo(({ isRead, isAmoled, theme, styles }: any) => {
  const checkScale = useRef(new RNAnimated.Value(isRead ? 1.15 : 0.9)).current;

  useEffect(() => {
    RNAnimated.spring(checkScale, {
      toValue: 1,
      friction: 5,
      tension: 100,
      useNativeDriver: false,
    }).start();
  }, [isRead]);

  return (
    <RNAnimated.View style={{ transform: [{ scale: checkScale }] }}>
      {isRead ? (
        <CheckCheck size={14} color={isAmoled ? "#ffffff" : "#5865F2"} style={styles.checkIcon} />
      ) : (
        <Check size={14} color={isAmoled ? "#888888" : (theme?.textMuted || "#b5bac1")} style={styles.checkIcon} />
      )}
    </RNAnimated.View>
  );
});

// --- MessageRow Component for Animations & Gradients ---
const MessageRowComponent = ({ item, index, messages, targetUser, chatSettings, isGroup, isDesktop, setReplyingTo, setEditingMsgId, setInputText, deleteMessage, isDeleting, onFinishDelete, handleApplyWallpaper, setSettingsVisible, setImageViewerUrl, setPdfViewerUrl, setPdfViewerTitle, handlePinMessage, isAmoled, styles, theme, isHighlighted, onScrollToMessage, chatAvatars, chatBlurTargetRef, msgReactions, currentUserId, onReactToMessage }: any) => {
  if (item.type === "wallpaper_deck" || item.type === "chat_avatar" || item.type === "msg_edit") return null;

  const { ref: dissolveRef, dissolving, dissolve } = useDissolve();
  const [webDissolving, setWebDissolving] = useState(false);
  const dissolveStartedRef = useRef(false);

  useEffect(() => {
    if (!isDeleting || dissolveStartedRef.current) return;
    dissolveStartedRef.current = true;
    if (Platform.OS === "web") {
      setWebDissolving(true);
      const domEl =
        (typeof document !== "undefined" ? document.getElementById(`msg-dissolve-${item.id}`) : null) ||
        (dissolveRef.current as unknown as HTMLElement);
      webDustDissolve(domEl, {
        grain: 2,
        duration: 1800,
        maxGrains: 6000,
      }).finally(() => {
        onFinishDelete?.(item.id);
      });
    } else {
      dissolve({
        preset: 'dust',
        grain: 2,
        duration: 1800,
      }).finally(() => {
        onFinishDelete?.(item.id);
      });
    }
  }, [isDeleting, item.id, dissolve, onFinishDelete]);

  // Live entrance: only newly sending messages or fresh received messages animate (avoids second bounce on status update/ID swap)
  const isLiveEntrance = useRef(
    index === 0 && (
      item.isMe
        ? item.status === "sending"
        : (Date.now() - (item.created_at_ts || 0) < 3000)
    )
  ).current;

  // Sleek rubbery bubble sending physics:
  // Starts collapsed into a small rubber bead / capsule at the origin corner (bottom right for sent, bottom left for received)
  const scaleX = useSharedValue(isLiveEntrance ? (item.isMe ? 0.38 : 0.6) : 1);
  const scaleY = useSharedValue(isLiveEntrance ? (item.isMe ? 0.22 : 0.4) : 1);
  const translateY = useSharedValue(isLiveEntrance ? (item.isMe ? 38 : 24) : 0);
  const opacity = useSharedValue(isLiveEntrance ? 0.5 : 1);
  const highlightAnim = useSharedValue(0);

  useEffect(() => {
    if (isHighlighted) {
      highlightAnim.value = withSequence(
        withTiming(1, { duration: 250 }),
        withDelay(1400, withTiming(0, { duration: 700 }))
      );
      scaleX.value = withSequence(
        withTiming(1.04, { duration: 180 }),
        withTiming(1, { duration: 180 })
      );
      scaleY.value = withSequence(
        withTiming(1.04, { duration: 180 }),
        withTiming(1, { duration: 180 })
      );
    } else {
      highlightAnim.value = 0;
    }
  }, [isHighlighted]);

  const highlightOverlayStyle = useAnimatedStyle(() => ({
    opacity: highlightAnim.value,
  }));

  const [isHovered, setIsHovered] = useState(false);
  const lastPressRef = useRef<number>(0);
  const handlePress = () => {
    const now = Date.now();
    if (now - lastPressRef.current < 320) {
      if (isDesktop) {
        setReplyingTo(item);
      } else {
        setIsHovered(prev => !prev);
      }
    }
    lastPressRef.current = now;
  };

  const hoverTimeoutRef = useRef<any>(null);

  const handleHoverIn = useCallback(() => {
    if (Platform.OS !== "web") return;
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(true);
    }, 120);
  }, []);

  const handleHoverOut = useCallback(() => {
    if (Platform.OS !== "web") return;
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setIsHovered(false);
  }, []);

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  const translateX = useSharedValue(0);
  const swipeProgress = useSharedValue(0);
  const hapticTriggeredRef = useRef(false);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        return Math.abs(gestureState.dx) > 10 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5;
      },
      onPanResponderGrant: () => {
        hapticTriggeredRef.current = false;
      },
      onPanResponderMove: (evt, gestureState) => {
        const rawDx = gestureState.dx;
        // Rubber-band drag: dx * 0.45, capped at max ±62px
        const clampedDx = Math.sign(rawDx) * Math.min(Math.abs(rawDx) * 0.45, 62);
        translateX.value = clampedDx;

        const progress = Math.min(Math.abs(clampedDx) / 44, 1);
        swipeProgress.value = progress;

        if (progress >= 1 && !hapticTriggeredRef.current) {
          hapticTriggeredRef.current = true;
          try {
            if (Platform.OS !== "web") {
              Vibration.vibrate(10);
            }
          } catch {}
        } else if (progress < 0.75) {
          hapticTriggeredRef.current = false;
        }
      },
      onPanResponderRelease: (evt, gestureState) => {
        if (swipeProgress.value >= 1) {
          setReplyingTo({ id: item.id, text: item.text, sender: item.sender });
          try {
            if (Platform.OS !== "web") {
              Vibration.vibrate(16);
            }
          } catch {}
        }
        translateX.value = withSpring(0, { damping: 22, stiffness: 280, mass: 0.85 });
        swipeProgress.value = withTiming(0, { duration: 180 });
        hapticTriggeredRef.current = false;
      },
      onPanResponderTerminate: () => {
        translateX.value = withSpring(0, { damping: 22, stiffness: 280, mass: 0.85 });
        swipeProgress.value = withTiming(0, { duration: 180 });
        hapticTriggeredRef.current = false;
      },
    })
  ).current;

  useEffect(() => {
    if (isLiveEntrance) {
      if (item.isMe) {
        // 1. Rocket stretch: stretches vertically as it shoots upward from the input bar
        scaleY.value = withSequence(
          withTiming(1.22, { duration: 90 }),
          withSpring(1, { damping: 13, stiffness: 210, mass: 0.85 })
        );
        // 2. Narrows horizontally during upward flight, then squashes out on impact with rubber rebound
        scaleX.value = withSequence(
          withTiming(0.86, { duration: 90 }),
          withSpring(1, { damping: 13, stiffness: 210, mass: 0.85 })
        );
        // 3. Elastic upward translation with slight cushion
        translateY.value = withSpring(0, { damping: 14, stiffness: 220, mass: 0.85 });
        opacity.value = withTiming(1, { duration: 80 });
      } else {
        // Incoming message pop
        scaleY.value = withSequence(
          withTiming(1.15, { duration: 90 }),
          withSpring(1, { damping: 15, stiffness: 230, mass: 0.85 })
        );
        scaleX.value = withSequence(
          withTiming(0.92, { duration: 90 }),
          withSpring(1, { damping: 15, stiffness: 230, mass: 0.85 })
        );
        translateY.value = withSpring(0, { damping: 15, stiffness: 230, mass: 0.85 });
        opacity.value = withTiming(1, { duration: 80 });
      }
    }
  }, [isLiveEntrance, item.isMe, scaleX, scaleY, translateY, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.value },
      { translateX: translateX.value },
      { scaleX: scaleX.value },
      { scaleY: scaleY.value },
    ],
    opacity: opacity.value,
    transformOrigin: item.isMe ? "bottom right" : "bottom left",
  }));

  const swipeCircleCircumference = 2 * Math.PI * 13;
  const animatedCircleProps = useAnimatedProps(() => {
    return {
      strokeDashoffset: swipeCircleCircumference * (1 - swipeProgress.value),
    };
  });

  const badgeAnimatedStyle = useAnimatedStyle(() => {
    const isSwipingLeft = translateX.value < 0;
    const isVisible = swipeProgress.value > 0.05;
    return {
      opacity: isVisible ? interpolate(swipeProgress.value, [0.05, 0.35, 1], [0, 0.75, 1]) : 0,
      transform: [
        { scale: interpolate(swipeProgress.value, [0, 0.85, 1], [0.5, 0.95, 1.15]) },
      ],
      position: "absolute" as const,
      top: "50%",
      marginTop: -18,
      left: isSwipingLeft ? undefined : 14,
      right: isSwipingLeft ? 14 : undefined,
      zIndex: 0,
    };
  });

  // Album Grouping logic for WhatsApp style multi-media clumps
  const isMedia = item.type === "image" || item.type === "video";
  const albumGroup: any[] = [];
  let isAlbumLeader = false;

  if (isMedia && !item.reply_to_id) {
    const canClump = (m1: any, m2: any) => {
      if (!m1 || !m2) return false;
      const isM1 = m1.type === "image" || m1.type === "video";
      const isM2 = m2.type === "image" || m2.type === "video";
      if (!isM1 || !isM2) return false;
      if (m1.sender_id !== m2.sender_id) return false;
      if (m1.reply_to_id || m2.reply_to_id) return false;
      return Math.abs(m1.created_at_ts - m2.created_at_ts) <= 60000;
    };

    let startIdx = index;
    while (startIdx > 0 && canClump(messages[startIdx], messages[startIdx - 1])) {
      startIdx--;
    }

    let endIdx = index;
    while (endIdx < messages.length - 1 && canClump(messages[endIdx], messages[endIdx + 1])) {
      endIdx++;
    }

    if (endIdx - startIdx >= 1) {
      if (index === startIdx) {
        isAlbumLeader = true;
        const clump = messages.slice(startIdx, endIdx + 1);
        albumGroup.push(...clump.slice().sort((a: any, b: any) => a.created_at_ts - b.created_at_ts));
      } else {
        return null;
      }
    }
  }

  if (item.type === "system") {
    if (isHeartPingSystemContent(item.text)) {
      const myMinute = Math.floor((item.created_at_ts || 0) / 60000);
      const newerMsg = index > 0 ? messages[index - 1] : null;
      if (
        newerMsg &&
        newerMsg.type === "system" &&
        newerMsg.sender_id === item.sender_id &&
        isHeartPingSystemContent(newerMsg.text) &&
        Math.floor((newerMsg.created_at_ts || 0) / 60000) === myMinute
      ) {
        return null;
      }

      let pingCount = 1;
      for (let j = index + 1; j < messages.length; j++) {
        const olderMsg = messages[j];
        if (
          olderMsg &&
          olderMsg.type === "system" &&
          olderMsg.sender_id === item.sender_id &&
          isHeartPingSystemContent(olderMsg.text) &&
          Math.floor((olderMsg.created_at_ts || 0) / 60000) === myMinute
        ) {
          pingCount++;
        } else {
          break;
        }
      }

      const timeStr = formatHeartPingTime(item.created_at_ts);
      const displayPhrase = stripHeartPingPrefix(item.text || "");
      const countAndTime = pingCount > 1 ? `${pingCount}x (${timeStr})` : `(${timeStr})`;

      return (
        <View style={[styles.systemMessageContainer, { marginVertical: 6 }]}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
              setReplyingTo({
                id: item.id,
                text: `${HEART_PING_PREFIX}${item.sender} ${displayPhrase}`,
                sender: item.sender,
              });
            }}
            accessibilityLabel="Reply to heart ping"
            style={[
              {
                flexDirection: "row",
                alignItems: "center",
                gap: 7,
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: 999,
                overflow: "hidden",
                backgroundColor: isAmoled ? "rgba(24, 12, 18, 0.72)" : "rgba(244, 63, 94, 0.16)",
                borderWidth: 1,
                borderColor: "rgba(244, 114, 182, 0.34)",
                maxWidth: "90%",
              },
              Platform.OS === "web"
                ? ({
                    backdropFilter: "blur(20px) saturate(180%)",
                    WebkitBackdropFilter: "blur(20px) saturate(180%)",
                    boxShadow: "0 4px 16px rgba(0, 0, 0, 0.22)",
                  } as any)
                : {
                    shadowColor: "#000",
                    shadowOffset: { width: 0, height: 3 },
                    shadowOpacity: 0.22,
                    shadowRadius: 8,
                    elevation: 4,
                  },
            ]}
          >
            {Platform.OS !== "web" && chatBlurTargetRef && (
              <BlurView
                blurTarget={chatBlurTargetRef}
                blurMethod="dimezisBlurView"
                experimentalBlurMethod="dimezisBlurView"
                blurReductionFactor={4}
                intensity={Platform.OS === "android" ? 45 : 30}
                tint="dark"
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
            )}
            <Heart size={13} color="#f43f5e" fill="#f43f5e" />
            <Text
              style={[
                {
                  fontSize: 12.5,
                  color: "rgba(255, 255, 255, 0.92)",
                  flexShrink: 1,
                },
                chatSettings?.font_family && chatSettings.font_family !== "system"
                  ? { fontFamily: chatSettings.font_family }
                  : {},
              ]}
            >
              <Text style={{ fontWeight: "700", color: "#fbcfe8" }}>{item.sender}</Text>{" "}
              {displayPhrase}{" "}
              <Text style={{ fontSize: 11.5, fontWeight: "600", color: "rgba(251, 207, 232, 0.72)" }}>
                {countAndTime}
              </Text>
            </Text>
            <Reply size={12} color="rgba(251, 207, 232, 0.78)" />
          </TouchableOpacity>
        </View>
      );
    }

    const isWallpaperMsg = typeof item.text === "string" && item.text.includes("Tap here");
    return (
      <View style={styles.systemMessageContainer}>
        {isWallpaperMsg ? (
          <TouchableOpacity onPress={() => item.isMe ? setSettingsVisible(true) : handleApplyWallpaper()}>
            <Text style={[styles.systemMessageText, { color: "#5865F2" }]}>
              <Text style={[{ fontWeight: "bold", color: "#949ba4" }, chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {}]}>{item.sender}</Text> {item.text}
            </Text>
          </TouchableOpacity>
        ) : (
          <Text style={styles.systemMessageText}>
            <Text style={[{ fontWeight: "bold" }, chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {}]}>{item.sender}</Text> {item.text}
          </Text>
        )}
      </View>
    );
  }

  const prevMsg = index < messages.length - 1 ? messages[index + 1] : null;
  const nextMsg = index > 0 ? messages[index - 1] : null;
  const groupWithPrev = !!(prevMsg && prevMsg.sender_id === item.sender_id && prevMsg.type !== "system" && Math.abs(item.created_at_ts - prevMsg.created_at_ts) < 60000);
  const groupWithNext = !!(nextMsg && nextMsg.sender_id === item.sender_id && nextMsg.type !== "system" && Math.abs(item.created_at_ts - nextMsg.created_at_ts) < 60000);
  const showMeta = !groupWithNext;
  const displayTime =
    typeof item.time === "string"
      ? item.time.replace(/^(\d{1,2}:\d{2}):\d{2}(\s*[APMapm.]{2,4})?$/i, "$1$2")
      : item.time;

  // Cosmetic overrides
  const gradientEnabled = chatSettings?.bubble_gradient_enabled || false;
  const gradientColor2 = chatSettings?.bubble_gradient_color2 || "#a78bfa";
  const baseSentColor = chatSettings?.bubble_color_sent || (theme.accent || "#5865F2");
  const sentColor = (isAmoled && !gradientEnabled) ? "#000000" : baseSentColor;
  const receivedColor = isAmoled ? "#000000" : (chatSettings?.bubble_color_received || "#2b2d31");
  const bubbleTextColor = (isAmoled && !gradientEnabled) ? "#ffffff" : undefined;
  const shape = chatSettings?.bubble_shape || "round";
  const bubbleScale = Math.max(0.85, Math.min(1.25, Number(chatSettings?.bubble_scale) || 1));

  let radius = 18;
  if (shape === "soft") radius = 10;
  if (shape === "sharp") radius = 4;
  const scaledRadius = Math.round(radius * Math.min(1.15, bubbleScale));

  const isShimmer = item.custom_font?.includes(":shimmer") || item.custom_font === "shimmer";
  const rawFont = item.custom_font?.replace(":shimmer", "");
  const activeFont = (rawFont && rawFont !== "system" ? rawFont : null) || chatSettings?.font_family;

  const isDocFallback =
    (item.type === "text" || !item.type) &&
    typeof item.text === "string" &&
    /^https?:\/\/\S+(\/chat-docs\/|\.(pdf|doc|docx|xls|xlsx|txt|zip|csv)(\?.*)?$)/i.test(item.text.trim());

  const isSingleEmoji = (() => {
    if ((item.type !== "text" && item.type) || item.reply_to_id || isShimmer || isDocFallback) return false;
    if (typeof item.text !== "string") return false;
    const trimmed = item.text.trim();
    if (!trimmed || trimmed.length > 16) return false;
    const stripped = trimmed.replace(/[\uFE0E\uFE0F\u200D\u{1F3FB}-\u{1F3FF}]/gu, "");
    if (!stripped) return false;
    if (typeof Intl !== "undefined" && (Intl as any).Segmenter) {
      const segs = Array.from(new (Intl as any).Segmenter(undefined, { granularity: "grapheme" }).segment(trimmed));
      if (segs.length !== 1) return false;
    } else if (Array.from(stripped).length > 2) {
      return false;
    }
    return /\p{Extended_Pictographic}/u.test(trimmed);
  })();

  const isLove = (item.type === "text" || !item.type) && !isSingleEmoji && !isDocFallback && isLoveMessage(item.text);

  const isSinglePhoto = item.type === "image" && !(isAlbumLeader && albumGroup.length > 1);
  const showBubbleTail = !groupWithPrev && item.type !== "sticker" && !isSinglePhoto && !isSingleEmoji;
  const effectiveRadius = scaledRadius;
  const bubbleTailPath = item.isMe
    ? "M 0 0 L 5.4 0 C 7.6 0 8.2 2.0 6.7 3.5 C 4.2 6.0 1.8 8.6 0 12 Z"
    : "M 8 0 L 2.6 0 C 0.4 0 -0.2 2.0 1.3 3.5 C 3.8 6.0 6.2 8.6 8 12 Z";
  const tailFillColor = isLove
    ? (item.isMe ? "#fb7185" : "#be123c")
    : (item.isMe ? (gradientEnabled ? gradientColor2 : sentColor) : receivedColor);

  const bubbleStyles: any[] = [
    styles.messageBubble,
    { borderRadius: effectiveRadius, alignSelf: item.isMe ? "flex-end" : "flex-start" },
    bubbleScale !== 1 && {
      paddingHorizontal: Math.round(11 * bubbleScale),
      paddingVertical: Math.round(6 * bubbleScale),
    },
    item.isMe
      ? { backgroundColor: (item.type === "sticker" || isSinglePhoto || isSingleEmoji) ? "transparent" : (gradientEnabled ? "transparent" : sentColor) }
      : { backgroundColor: (item.type === "sticker" || isSinglePhoto || isSingleEmoji) ? "transparent" : receivedColor },
    (item.type === "text" || !item.type) && (item.reply_to_id || isDocFallback || (typeof item.text === "string" && /https?:\/\/[^\s]+/i.test(item.text))) && !isSingleEmoji && { paddingTop: 5, paddingHorizontal: 5, paddingBottom: 6 },
    (item.type === "document" || item.type === "file") && { paddingTop: 5, paddingHorizontal: 5, paddingBottom: 6 },
    isSinglePhoto && { paddingHorizontal: 0, paddingVertical: 0 },
    item.type === "video" && { paddingHorizontal: 2, paddingVertical: 2 },
    item.type === "sticker" && { paddingHorizontal: 0, paddingVertical: 0 },
    isSingleEmoji && { paddingHorizontal: 2, paddingVertical: 2 },
    isLove && {
      backgroundColor: item.isMe ? "#f43f5e" : "#be123c",
      shadowColor: "#f43f5e",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.5,
      shadowRadius: 10,
    },
    isShimmer && {
      shadowColor: "#ffffff",
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
    },
  ];
  // WhatsApp-style curved tail on first message of a turn; subsequent messages stay rounded on both sides
  if (showBubbleTail) {
    if (item.isMe) bubbleStyles.push({ borderTopRightRadius: 0 });
    else bubbleStyles.push({ borderTopLeftRadius: 0 });
  }

  const msgTs = Number(item.created_at_ts) || (item.created_at ? new Date(item.created_at).getTime() : 0);
  const partnerReadTs = targetUser?.last_read_at ? new Date(targetUser.last_read_at).getTime() : 0;
  const isRead = Boolean(
    item.isMe &&
      item.status !== "sending" &&
      item.status !== "failed" &&
      msgTs > 0 &&
      partnerReadTs > 0 &&
      !isNaN(msgTs) &&
      !isNaN(partnerReadTs) &&
      msgTs <= partnerReadTs
  );

  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const touchMovedRef = useRef<boolean>(false);

  const handleTouchStart = useCallback((e: any) => {
    const t = e?.nativeEvent?.touches?.[0] || e?.nativeEvent?.changedTouches?.[0];
    if (t) {
      touchStartPosRef.current = { x: t.clientX ?? t.pageX, y: t.clientY ?? t.pageY };
      touchMovedRef.current = false;
    }
  }, []);

  const handleTouchMove = useCallback((e: any) => {
    if (touchMovedRef.current || !touchStartPosRef.current) return;
    const t = e?.nativeEvent?.touches?.[0] || e?.nativeEvent?.changedTouches?.[0];
    if (t) {
      const curX = t.clientX ?? t.pageX;
      const curY = t.clientY ?? t.pageY;
      const dist = Math.hypot(curX - touchStartPosRef.current.x, curY - touchStartPosRef.current.y);
      if (dist > 8) {
        touchMovedRef.current = true;
      }
    }
  }, []);

  const renderBubbleContent = () => {
    if (isAlbumLeader && albumGroup.length > 1) {
      return <MediaAlbumGrid items={albumGroup} setImageViewerUrl={setImageViewerUrl} />;
    }
    if (item.type === "sticker") {
      const stickerScaleMode = chatSettings?.sticker_size || "small";
      const stickerDim =
        stickerScaleMode === "massive"
          ? (Platform.OS === "web" ? 204 : 228)
          : stickerScaleMode === "big"
            ? (Platform.OS === "web" ? 156 : 180)
            : (Platform.OS === "web" ? 104 : 128);
      const stickerOpacity = (chatSettings?.screen_dim > 0) ? Math.max(0.55, 1 - (chatSettings.screen_dim * 0.45)) : 1;
      const isLottieSticker = typeof item.text === "string" && item.text.includes(".json");
      const isVideoSticker = typeof item.text === "string" && item.text.includes(".webm");

      if (isLottieSticker && Platform.OS === "web") {
        return <LottieSticker url={item.text} size={stickerDim} opacity={stickerOpacity} />;
      }

      if (isVideoSticker && Platform.OS === "web") {
        return (
          <video
            src={item.text}
            autoPlay
            loop
            muted
            playsInline
            style={{
              width: stickerDim,
              height: stickerDim,
              objectFit: "contain",
              pointerEvents: "none",
              opacity: stickerOpacity,
              background: "transparent",
            }}
          />
        );
      }

      return <Image source={{ uri: item.text }} style={{ width: stickerDim, height: stickerDim, opacity: stickerOpacity }} resizeMode="contain" />;
    }
    if (item.type === "image") {
      const imgOpacity = (chatSettings?.screen_dim > 0) ? Math.max(0.7, 1 - (chatSettings.screen_dim * 0.3)) : 1;
      return (
        <DynamicImage
          uri={item.text}
          onPress={() => setImageViewerUrl(item.text)}
          style={{ opacity: imgOpacity }}
          item={item}
          showTail={!groupWithPrev}
          isMe={item.isMe}
          cornerRadius={radius}
        />
      );
    }
    if (item.type === "audio") {
      return <AudioPlayerBubble audioUrl={item.text} isMe={item.isMe} />;
    }
    if (item.type === "video") {
      return <VideoPlayerBubble videoUrl={item.text} isMe={item.isMe} />;
    }
    if (item.type === "document" || item.type === "file" || isDocFallback) {
      const rawUrl = typeof item.text === "string" ? item.text : "";
      const rawFileName = rawUrl.split("/").pop()?.split("?")[0] || "Document";
      const isPdf = rawFileName.toLowerCase().endsWith(".pdf") || rawUrl.toLowerCase().includes(".pdf");
      const decodedName = decodeURIComponent(rawFileName);
      // Strip uploaded storage prefix like "3535774b-...-1797568000-Weekly Study Schedule.pdf"
      const cleanFileName = decodedName.replace(/^[0-9a-f-]{8,}-\d{10,}-/i, "");
      const docTimeColor = item.isMe ? "rgba(255, 255, 255, 0.72)" : (theme.id === "light" ? "rgba(0,0,0,0.48)" : "rgba(255,255,255,0.55)");

      const handlePressDoc = () => {
        if (Platform.OS === "web") {
          if (isPdf) {
            setPdfViewerUrl(rawUrl);
            setPdfViewerTitle(cleanFileName);
          } else if (typeof window !== "undefined") {
            window.open(rawUrl, "_blank");
          }
        }
      };

      return (
        <View style={{ minWidth: 215, maxWidth: 295 }}>
          <TouchableOpacity
            onPress={handlePressDoc}
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 10,
              borderRadius: Math.max(10, effectiveRadius - 5),
              backgroundColor: isAmoled ? "rgba(255,255,255,0.08)" : (item.isMe ? "rgba(0,0,0,0.18)" : "rgba(0,0,0,0.2)"),
              gap: 10,
            }}
            activeOpacity={0.8}
          >
            <View style={{ width: 36, height: 40, borderRadius: 8, backgroundColor: isPdf ? "#ef4444" : "#3b82f6", justifyContent: "center", alignItems: "center" }}>
              <FileText size={19} color="#ffffff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "700", lineHeight: 18 }} numberOfLines={2}>
                {cleanFileName}
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.68)", fontSize: 11, marginTop: 2 }}>
                {isPdf ? "PDF • Tap to preview" : "Document • Tap to open"}
              </Text>
            </View>
            <View style={{ padding: 2 }}>
              <Download size={16} color="rgba(255,255,255,0.65)" />
            </View>
          </TouchableOpacity>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", paddingHorizontal: 6, paddingTop: 4 }}>
            <Text style={[styles.timeText, { color: docTimeColor, lineHeight: 14 }]}>
              {displayTime}
              {item.status === "sending" && <Text> <SendingDots /></Text>}
              {item.status === "failed" && <Text style={{ color: "#fca5a5" }}> (failed)</Text>}
            </Text>
            {item.isMe && item.status !== "sending" && item.status !== "failed" && (
              <SnappyCheckmark isRead={isRead} isAmoled={isAmoled} theme={theme} styles={styles} />
            )}
          </View>
        </View>
      );
    }
    if (isSingleEmoji) {
      return (
        <Text style={{ fontSize: 40, lineHeight: 46, textAlign: item.isMe ? "right" : "left" }}>
          {String(item.text).trim()}
        </Text>
      );
    }
    const loveTextColor = isLove ? "#ffffff" : bubbleTextColor;
    const urlMatch = typeof item.text === "string" ? item.text.match(/https?:\/\/[^\s]+/i) : null;
    const inlineTimeColor = isLove || item.isMe ? "rgba(255, 255, 255, 0.72)" : (theme.id === "light" ? "rgba(0,0,0,0.48)" : "rgba(255,255,255,0.55)");

    return (
      <View>
        {item.reply_to_id && (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={(e: any) => {
              e?.stopPropagation?.();
              if (item.reply_to_id && onScrollToMessage) {
                onScrollToMessage(item.reply_to_id);
              }
            }}
            style={[
              styles.replyQuote,
              item.isMe ? styles.replyQuoteRight : styles.replyQuoteLeft,
              Platform.OS === "web" && ({ cursor: "pointer" } as any),
            ]}
          >
            <Text style={[
              styles.replyQuoteSender,
              { color: item.isMe || isLove ? "#ffffff" : (theme.accent || "#34d399") },
              chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {}
            ]}>
              {item.reply_to_sender}
            </Text>
            {item.reply_to_content?.startsWith("http") ? (
              item.reply_to_content.includes(".json") && Platform.OS === "web" ? (
                <LottieSticker url={item.reply_to_content} size={36} />
              ) : item.reply_to_content.includes(".webm") && Platform.OS === "web" ? (
                <video
                  src={item.reply_to_content}
                  autoPlay
                  loop
                  muted
                  playsInline
                  style={{ width: 36, height: 36, borderRadius: 4, marginTop: 2, objectFit: "cover", pointerEvents: "none" }}
                />
              ) : (
                <Image source={{ uri: item.reply_to_content }} style={{ width: 36, height: 36, borderRadius: 4, marginTop: 2 }} resizeMode="cover" />
              )
            ) : (
              <Text style={[styles.replyQuoteText, { color: item.isMe || isLove ? "rgba(255,255,255,0.78)" : theme.textMuted }]} numberOfLines={1}>
                {item.reply_to_content}
              </Text>
            )}
          </TouchableOpacity>
        )}
        {urlMatch && (
          <LinkPreviewCard
            url={urlMatch[0]}
            isMe={item.isMe}
            isAmoled={isAmoled}
            borderRadius={Math.max(10, effectiveRadius - 5)}
          />
        )}
        <View
          style={[
            { position: "relative" },
            (item.reply_to_id || urlMatch) && { paddingHorizontal: 6 },
          ]}
        >
          {renderFormattedContent(
            typeof item.text === "string" ? item.text : (item.text ? JSON.stringify(item.text) : ""),
            {
              isShimmer,
              baseStyle: [
                styles.messageText,
                item.isMe ? styles.messageTextRight : styles.messageTextLeft,
                bubbleScale !== 1 && {
                  fontSize: Math.round(15 * bubbleScale * 10) / 10,
                  lineHeight: Math.round(20 * bubbleScale * 10) / 10,
                },
              ],
              textColor: loveTextColor,
              isMe: item.isMe,
              fontFamily: activeFont,
              isLove,
              trailingSpacer: (
                <Text
                  style={[
                    styles.timeText,
                    {
                      color: "transparent",
                      opacity: 0,
                      lineHeight: 16,
                    },
                  ]}
                >
                  {`\u00A0\u00A0${String(displayTime || "00:00").replace(/ /g, "\u00A0")}${
                    item.status === "sending"
                      ? "\u00A0..."
                      : item.status === "failed"
                        ? "\u00A0(failed)"
                        : item.isMe
                          ? "\u00A0\u00A0\u00A0\u00A0\u00A0"
                          : "\u00A0"
                  }`}
                </Text>
              ),
            }
          )}
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              right: (item.reply_to_id || urlMatch) ? 6 : 0,
              bottom: 1,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <Text style={[styles.timeText, { color: inlineTimeColor, lineHeight: 14 }]}>
              {displayTime}
              {item.status === "sending" && <Text> <SendingDots /></Text>}
              {item.status === "failed" && <Text style={{ color: "#fca5a5" }}> (failed)</Text>}
            </Text>
            {item.isMe && item.status !== "sending" && item.status !== "failed" && (
              <SnappyCheckmark isRead={isRead} isAmoled={isAmoled} theme={theme} styles={styles} />
            )}
          </View>
        </View>
      </View>
    );
  };

  const getBubbleRect = () => {
    if (Platform.OS !== "web" || typeof document === "undefined") return null;
    try {
      const el = document.querySelector(`[data-msg-id="${item.id}"], [data-msgid="${item.id}"]`) as HTMLElement | null;
      if (!el) return null;
      const dr = el.getBoundingClientRect();
      return { top: dr.top, left: dr.left, width: dr.width, height: dr.height };
    } catch {
      return null;
    }
  };

  const handleBubbleContextMenu = (e: any) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      e?.preventDefault?.();
      e?.stopPropagation?.();
      const clientX = e?.clientX ?? (window.innerWidth / 2 - 110);
      const clientY = e?.clientY ?? (window.innerHeight / 2 - 120);
      const myRx = currentUserId && msgReactions ? msgReactions[currentUserId] || "" : "";
      window.dispatchEvent(
        new CustomEvent("open_ala_context_menu", {
          detail: {
            x: clientX,
            y: clientY,
            type: "message",
            item,
            isGroup,
            rect: getBubbleRect(),
            myReaction: myRx,
            bubbleBg: tailFillColor,
            bubbleTextColor: isLove ? "#ffffff" : bubbleTextColor,
          },
        })
      );
    }
  };

  const handleLongPress = (e?: any) => {
    // If thumb moved >8px, user is scrolling or dragging, NOT long-pressing!
    if (touchMovedRef.current) {
      return;
    }
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const touch = e?.nativeEvent?.touches?.[0] || e?.nativeEvent?.changedTouches?.[0];
      const rawX = e?.nativeEvent?.clientX ?? touch?.clientX ?? e?.clientX ?? e?.nativeEvent?.pageX;
      const rawY = e?.nativeEvent?.clientY ?? touch?.clientY ?? e?.clientY ?? e?.nativeEvent?.pageY;
      const x = rawX !== undefined ? Math.min(Math.max(16, rawX - 60), window.innerWidth - 240) : (window.innerWidth / 2 - 110);
      const y = rawY !== undefined ? Math.min(Math.max(40, rawY - 60), window.innerHeight - 300) : (window.innerHeight / 2 - 120);

      try {
        if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(25);
      } catch {}

      const myRx = currentUserId && msgReactions ? msgReactions[currentUserId] || "" : "";
      window.dispatchEvent(
        new CustomEvent("open_ala_context_menu", {
          detail: {
            x,
            y,
            type: "message",
            item,
            isGroup,
            rect: getBubbleRect(),
            myReaction: myRx,
            bubbleBg: tailFillColor,
            bubbleTextColor: isLove ? "#ffffff" : bubbleTextColor,
          },
        })
      );
    }
  };

  return (
    <View style={{ position: "relative", width: "100%", justifyContent: "center" }}>
      {/* Instagram-style Circular Reply Indicator behind the message */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            width: 36,
            height: 36,
            alignItems: "center",
            justifyContent: "center",
          },
          badgeAnimatedStyle,
        ]}
      >
        <Svg width={36} height={36} viewBox="0 0 36 36">
          <Circle
            cx={18}
            cy={18}
            r={13}
            stroke={isAmoled ? "rgba(255, 255, 255, 0.15)" : (theme.id === "pink" ? "rgba(244, 114, 182, 0.25)" : "rgba(255, 255, 255, 0.20)")}
            strokeWidth={2.5}
            fill={isAmoled ? "#141414" : (theme.id === "pink" ? "#fce7f3" : (theme.id === "light" ? "#f0f2f5" : "#222428"))}
          />
          <AnimatedCircle
            cx={18}
            cy={18}
            r={13}
            stroke={theme.accent || "#5865F2"}
            strokeWidth={2.5}
            strokeDasharray={swipeCircleCircumference}
            animatedProps={animatedCircleProps}
            strokeLinecap="round"
            fill="none"
            transform="rotate(-90 18 18)"
          />
        </Svg>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Reply size={15} color={theme.accent || (isAmoled ? "#ffffff" : theme.text)} />
          </View>
        </View>
      </Animated.View>

      <Animated.View
        layout={Platform.OS !== "web" ? LinearTransition.springify().damping(15).stiffness(210).mass(0.85) : undefined}
        style={animatedStyle}
        {...(!isDesktop && (Platform.OS !== "web" || (typeof window !== "undefined" && ("ontouchstart" in window || (navigator as any)?.maxTouchPoints > 0))) ? panResponder.panHandlers : {})}
      >
      <View ref={dissolveRef} nativeID={`msg-dissolve-${item.id}`} collapsable={false} style={{ opacity: (dissolving || webDissolving) ? 0 : 1 }}>
      <View
        style={[styles.messageContainer, item.isMe ? styles.messageContainerRight : styles.messageContainerLeft, { marginBottom: groupWithNext ? 3 : 10 }]}
      >
        {!item.isMe && isGroup && (
          <View style={styles.avatarSlot}>
            {showMeta && (((item.sender_id && chatAvatars?.[item.sender_id]) || item.avatar)
              ? <Image source={{ uri: (item.sender_id && chatAvatars?.[item.sender_id]) || item.avatar }} style={styles.messageAvatar} />
              : <View style={[styles.messageAvatar, styles.avatarFallback]}><User size={20} color={isAmoled ? "#888888" : (theme?.textMuted || "#b5bac1")} /></View>
            )}
          </View>
        )}
        <Pressable
          dataSet={{ msgId: item.id, "msg-id": item.id }}
          style={[
            styles.messageContent,
            item.isMe ? styles.messageContentRight : styles.messageContentLeft,
            item.type !== "sticker" && (item.isMe ? { marginRight: 8 } : { marginLeft: 8 }),
          ]}
          delayLongPress={450}
          onHoverIn={handleHoverIn}
          onHoverOut={handleHoverOut}
          onPress={handlePress}
          onLongPress={handleLongPress}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          {...({
            onContextMenu: handleBubbleContextMenu,
            onDoubleClick: isDesktop ? () => setReplyingTo(item) : undefined,
            "data-msg-id": item.id,
            "data-msgid": item.id,
          } as any)}
        >
          <Animated.View
            pointerEvents="none"
            {...({ dataSet: { msgHighlight: "true" } } as any)}
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: isAmoled
                  ? "rgba(255, 255, 255, 0.22)"
                  : (theme.id === "pink" ? "rgba(244, 114, 182, 0.32)" : "rgba(88, 101, 242, 0.25)"),
                borderRadius: 18,
                borderWidth: 2,
                borderColor: theme.accent || "#5865F2",
                zIndex: 15,
                margin: -4,
              },
              highlightOverlayStyle,
            ]}
          />
          {(!item.isMe && isGroup && showMeta && !groupWithPrev) && (
            <Text style={[
              styles.messageSender,
              chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {}
            ]}>
              {item.sender}
            </Text>
          )}
          {item.reply_to_id && item.type !== "text" && !!item.type && (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={(e: any) => {
                e?.stopPropagation?.();
                if (item.reply_to_id && onScrollToMessage) {
                  onScrollToMessage(item.reply_to_id);
                }
              }}
              style={[
                styles.replyQuote, 
                item.isMe ? styles.replyQuoteRight : styles.replyQuoteLeft,
                Platform.OS === "web" && ({ cursor: "pointer" } as any)
              ]}
            >
              <Text style={[
                styles.replyQuoteSender,
                chatSettings?.font_family && chatSettings.font_family !== "system" ? { fontFamily: chatSettings.font_family } : {}
              ]}>
                {item.reply_to_sender}
              </Text>
              {item.reply_to_content?.startsWith("http") ? (
                item.reply_to_content.includes(".json") && Platform.OS === "web" ? (
                  <LottieSticker url={item.reply_to_content} size={40} />
                ) : item.reply_to_content.includes(".webm") && Platform.OS === "web" ? (
                  <video
                    src={item.reply_to_content}
                    autoPlay
                    loop
                    muted
                    playsInline
                    style={{ width: 40, height: 40, borderRadius: 4, marginTop: 2, objectFit: "cover", pointerEvents: "none" }}
                  />
                ) : (
                  <Image source={{ uri: item.reply_to_content }} style={{ width: 40, height: 40, borderRadius: 4, marginTop: 2 }} resizeMode="cover" />
                )
              ) : (
                <Text style={styles.replyQuoteText} numberOfLines={1}>{item.reply_to_content}</Text>
              )}
            </TouchableOpacity>
          )}
          
          {isLove ? (
            <LinearGradient
              colors={item.isMe ? ["#f43f5e", "#fb7185"] : ["#be123c", "#f43f5e"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={bubbleStyles}
              {...({ "data-msg-id": item.id } as any)}
            >
              {showBubbleTail && (
                <Svg
                  width={8}
                  height={12}
                  viewBox="0 0 8 12"
                  style={{ position: "absolute", top: 0, ...(item.isMe ? { right: -7 } : { left: -7 }), zIndex: 2 }}
                  pointerEvents="none"
                >
                  <Path
                    d={bubbleTailPath}
                    fill={tailFillColor}
                    style={Platform.OS === "web" ? ({ transition: "fill 0.65s ease" } as any) : undefined}
                  />
                </Svg>
              )}
              {renderBubbleContent()}
            </LinearGradient>
          ) : item.isMe && gradientEnabled && item.type !== "sticker" && !isSinglePhoto && !isSingleEmoji ? (
            <LinearGradient
              colors={[sentColor, gradientColor2]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={bubbleStyles}
              {...({ "data-msg-id": item.id } as any)}
            >
              {showBubbleTail && (
                <Svg
                  width={8}
                  height={12}
                  viewBox="0 0 8 12"
                  style={{ position: "absolute", top: 0, right: -7, zIndex: 2 }}
                  pointerEvents="none"
                >
                  <Path
                    d={bubbleTailPath}
                    fill={tailFillColor}
                    style={Platform.OS === "web" ? ({ transition: "fill 0.65s ease" } as any) : undefined}
                  />
                </Svg>
              )}
              {renderBubbleContent()}
            </LinearGradient>
          ) : (
            <View
              style={bubbleStyles}
              dataSet={{ msgId: item.id }}
              {...({ "data-msg-id": item.id } as any)}
            >
              {showBubbleTail && (
                <Svg
                  width={8}
                  height={12}
                  viewBox="0 0 8 12"
                  style={{ position: "absolute", top: 0, ...(item.isMe ? { right: -7 } : { left: -7 }), zIndex: 2 }}
                  pointerEvents="none"
                >
                  <Path
                    d={bubbleTailPath}
                    fill={tailFillColor}
                    style={Platform.OS === "web" ? ({ transition: "fill 0.65s ease" } as any) : undefined}
                  />
                </Svg>
              )}
              {renderBubbleContent()}
            </View>
          )}

          {((item.type !== "text" && item.type !== "document" && item.type !== "file") || isSingleEmoji) && !!item.type && item.isMe && showMeta && (
            <View style={styles.msgMeta}>
              <Text style={styles.timeText}>
                {displayTime}
                {item.status === "sending" && <Text> <SendingDots /></Text>}
                {item.status === "failed" && <Text style={{ color: '#f43f5e' }}> (failed)</Text>}
              </Text>
              {item.status !== "sending" && item.status !== "failed" && (
                <SnappyCheckmark isRead={isRead} isAmoled={isAmoled} theme={theme} styles={styles} />
              )}
            </View>
          )}
          {((item.type !== "text" && item.type !== "document" && item.type !== "file") || isSingleEmoji) && !!item.type && !item.isMe && showMeta && <Text style={[styles.timeText, { alignSelf: "flex-start", marginTop: 4 }]}>{displayTime}</Text>}

          {msgReactions && Object.keys(msgReactions).length > 0 && (() => {
            const grouped: Record<string, { count: number; mine: boolean }> = {};
            for (const [uid, em] of Object.entries(msgReactions)) {
              if (!em || typeof em !== "string") continue;
              if (!grouped[em]) grouped[em] = { count: 0, mine: false };
              grouped[em].count += 1;
              if (uid === currentUserId) grouped[em].mine = true;
            }
            const entries = Object.entries(grouped);
            if (entries.length === 0) return null;
            return (
              <View
                {...({ dataSet: { msgReactions: "true" } } as any)}
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 4,
                  marginTop: -6,
                  marginBottom: 2,
                  alignSelf: item.isMe ? "flex-end" : "flex-start",
                  zIndex: 6,
                }}
              >
                {entries.map(([emoji, info]) => {
                  const isLightTheme = !isAmoled && theme.id === "light";
                  return (
                    <TouchableOpacity
                      key={emoji}
                      activeOpacity={0.75}
                      onPress={(e: any) => {
                        e?.stopPropagation?.();
                        onReactToMessage?.(item.id, emoji);
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 3,
                        paddingHorizontal: 8,
                        paddingVertical: 2.5,
                        borderRadius: 999,
                        backgroundColor: info.mine
                          ? (isLightTheme ? "rgba(99, 102, 241, 0.22)" : "rgba(255, 255, 255, 0.22)")
                          : (isLightTheme ? "rgba(255, 255, 255, 0.56)" : "rgba(255, 255, 255, 0.14)"),
                        borderWidth: 1,
                        borderColor: info.mine
                          ? (isLightTheme ? "rgba(99, 102, 241, 0.45)" : "rgba(255, 255, 255, 0.44)")
                          : (isLightTheme ? "rgba(255, 255, 255, 0.72)" : "rgba(255, 255, 255, 0.26)"),
                        ...(Platform.OS === "web"
                          ? ({
                              backdropFilter: "blur(14px) saturate(185%)",
                              WebkitBackdropFilter: "blur(14px) saturate(185%)",
                              boxShadow: "0 4px 12px rgba(0,0,0,0.20), inset 0 1px 0 rgba(255,255,255,0.34)",
                              cursor: "pointer",
                            } as any)
                          : {}),
                      }}
                    >
                      <Text style={{ fontSize: 13 }}>{emoji}</Text>
                      {info.count > 1 && (
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: "600",
                            fontFamily: "Josefin Sans",
                            color: isLightTheme ? "#111827" : "#f5f5f7",
                          }}
                        >
                          {info.count}
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            );
          })()}

          {isHovered && (
            <MessageHoverActions
              item={item}
              isMe={item.isMe}
              setReplyingTo={setReplyingTo}
              handlePinMessage={handlePinMessage}
              onCloseHover={() => setIsHovered(false)}
              setEditingMsgId={setEditingMsgId}
              setInputText={setInputText}
              deleteMessage={deleteMessage}
              isAmoled={isAmoled}
              theme={theme}
              styles={styles}
            />
          )}
        </Pressable>
      </View>
      </View>
      </Animated.View>
    </View>
  );
};

const areMessageRowsEqual = (prev: any, next: any) => {
  if (prev.item.id !== next.item.id) return false;
  if (prev.item.text !== next.item.text) return false;
  if (prev.item.status !== next.item.status) return false;
  if (prev.item.created_at_ts !== next.item.created_at_ts) return false;
  if (prev.item.type !== next.item.type) return false;
  if (prev.item.custom_font !== next.item.custom_font) return false;
  if (prev.item.custom_font !== next.item.custom_font) return false;
  if (prev.item.reply_to_id !== next.item.reply_to_id) return false;
  if (prev.index !== next.index) return false;

  if (prev.isHighlighted !== next.isHighlighted) return false;
  if (prev.isDeleting !== next.isDeleting) return false;
  if (prev.msgReactions !== next.msgReactions) return false;

  if (prev.isAmoled !== next.isAmoled) return false;
  if (prev.theme?.id !== next.theme?.id) return false;
  if (prev.isGroup !== next.isGroup) return false;

  if (prev.targetUser?.id !== next.targetUser?.id || prev.targetUser?.avatar_url !== next.targetUser?.avatar_url || prev.targetUser?.last_read_at !== next.targetUser?.last_read_at) return false;
  if (prev.chatAvatars !== next.chatAvatars) return false;

  if (prev.chatSettings?.bubble_gradient_enabled !== next.chatSettings?.bubble_gradient_enabled) return false;
  if (prev.chatSettings?.bubble_color_sent !== next.chatSettings?.bubble_color_sent) return false;
  if (prev.chatSettings?.bubble_color_received !== next.chatSettings?.bubble_color_received) return false;
  if (prev.chatSettings?.font_family !== next.chatSettings?.font_family) return false;
  if (prev.chatSettings?.sticker_size !== next.chatSettings?.sticker_size) return false;
  if (prev.chatSettings?.bubble_scale !== next.chatSettings?.bubble_scale) return false;

  // Check neighbor message IDs to know if grouping / clump changed
  const prevNext = prev.messages[prev.index - 1]?.id;
  const nextNext = next.messages[next.index - 1]?.id;
  if (prevNext !== nextNext) return false;

  const prevPrev = prev.messages[prev.index + 1]?.id;
  const nextPrev = next.messages[next.index + 1]?.id;
  if (prevPrev !== nextPrev) return false;

  return true;
};

const MessageRow = React.memo(MessageRowComponent, areMessageRowsEqual);








