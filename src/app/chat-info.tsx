import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import AlaGlassSwitch from "../components/AlaGlassSwitch";
import {
  AlaGlassLayer,
  alaGlassHostProps,
  alaGlassHostStyle,
  getChatChromeGlass,
} from "../components/AlaLiquidGlass";
import type { AlaLiquidGlassSettings } from "../lib/liquidGlassSettings";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  FlatList,
  TextInput,
  ActivityIndicator,
  Platform,
  ScrollView,
  useWindowDimensions,
  Modal,
  Animated as RNAnimated,
  Easing,
  Switch,
} from "react-native";
import {
  ArrowLeft,
  Heart,
  Sparkles,
  FileText,
  Image as ImageIcon,
  Video,
  Mic,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  Lock,
  Unlock,
  Calendar,
  Users,
  UserPlus,
  UserMinus,
  Crown,
  Camera,
  Pin,
  Play,
  Pause,
  ExternalLink,
  Shield,
  Search,
  Settings,
  LogOut,
  MessageSquare,
  MapPin,
  Eye,
  EyeOff,
  Fingerprint,
  CheckCircle2,
  Circle,
  ListTodo,
  ShieldAlert,
  Compass,
  Clock,
  Navigation,
  Phone,
  Download,
  Link as LinkIcon,
  ChevronUp,
  ChevronDown,
  KeyRound,
} from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import AudioPlayerBubble from "../components/AudioPlayerBubble";
import { supabase } from "../lib/supabase";
import { uploadImageToR2, deleteFileFromR2ByUrl, getThumbnailUrl, uploadBlobToR2 } from "../lib/r2";
import { initiateCall } from "../utils/webrtcCall";
import {
  getCurrentDeviceLocation,
  syncLocationToCloud,
  fetchPartnerLocationFromCloud,
  calculateDistanceKm,
  formatCoupleDistance,
} from "../utils/coupleRadar";
import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { useAlaPin } from "../context/AlaPinContext";
import { ZoomableImageViewer } from "../components/ZoomableImageViewer";
import ChatSettingsModal from "../components/ChatSettingsModal";
import VaultUnlockModal from "../components/VaultUnlockModal";
import {
  MemoryItem,
  NoteItem,
  ChecklistItem,
  fetchMemories,
  addMemory,
  updateMemory,
  reorderMemories,
  deleteMemory,
  fetchNotes,
  saveNote,
  deleteNote,
  toggleChecklistItem,
  fetchLockAllMemoriesSetting,
  saveLockAllMemoriesSetting,
} from "../utils/memoriesAndNotes";

type ActiveTab = "media" | "memories" | "notes" | "vault" | "members" | "settings";
type MediaFilter = "all" | "images" | "videos" | "audio" | "links" | "documents";
type MemoryViewMode = "timeline" | "map" | "milestones";
type MemoryFilter = "all" | "photos" | "voice" | "places" | "vault";

const NOTE_COLORS = [
  "#5865F2", // Indigo
  "#ec4899", // Pink / Rose
  "#10b981", // Emerald
  "#f59e0b", // Amber
  "#8b5cf6", // Purple
  "#3b82f6", // Blue
  "#ef4444", // Crimson
];

const MediaImageThumb = React.memo(({ uri, style }: { uri: string; style: any }) => {
  const initialThumb = useMemo(() => getThumbnailUrl(uri, 260, 260, 75), [uri]);
  const [imgSrc, setImgSrc] = useState<string>(initialThumb || uri);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setImgSrc(initialThumb || uri);
    setHasError(false);
  }, [initialThumb, uri]);

  if (hasError) {
    return (
      <View style={[style, { alignItems: "center", justifyContent: "center", backgroundColor: "#1e1e24" }]}>
        <ImageIcon size={22} color="#666" />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: imgSrc }}
      style={style}
      {...(Platform.OS === "web" ? { loading: "lazy", decoding: "async" } : {})}
      onError={() => {
        if (imgSrc !== uri) {
          setImgSrc(uri);
        } else {
          setHasError(true);
        }
      }}
    />
  );
});

export default function ChatInfoScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const chatId = (params.id as string) || "";
  const isGroupParam = params.isGroup === "true";
  const targetUserIdParam = (params.targetUserId as string) || "";
  const targetUsernameParam = (params.targetUsername as string) || "";
  const targetDisplayNameParam = (params.targetDisplayName as string) || "";
  const targetNicknameParam = (params.targetNickname as string) || "";
  const targetAvatarParam = (params.targetAvatar as string) || "";
  const targetBioParam = (params.targetBio as string) || "";
  const groupNameParam = (params.groupName as string) || "";
  const groupAvatarParam = (params.groupAvatar as string) || "";

  const { theme } = useTheme();
  const { user } = useAuth();
  const {
    isPinEnabled,
    realPin,
    decoyPin,
    isDecoyMode,
    isBiometricSupported,
    isBiometricEnabled,
    vaultUnlocked,
    setVaultUnlocked,
    unlockVaultWithBiometrics,
    lockVault,
  } = useAlaPin();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === "web" && width >= 768;
  const isAmoled = theme.id === "black";

  const styles = useMemo(() => createStyles(theme, isDesktop, isAmoled), [theme, isDesktop, isAmoled]);

  // Current User ID
  const currentUserId = user?.id || "";

  // Core States
  const wallpaperUrlParam = (params.wallpaperUrl as string) || "";
  const [wallpaperUrl, setWallpaperUrl] = useState<string>(wallpaperUrlParam);
  const [liquidGlassSettings, setLiquidGlassSettings] = useState<Partial<AlaLiquidGlassSettings> | null>(null);

  useEffect(() => {
    if (!chatId) return;
    AsyncStorage.getItem(`chat_${chatId}_settings`).then((raw) => {
      if (raw) {
        try {
          const s = JSON.parse(raw);
          if (!wallpaperUrl && s?.wallpaper_url) setWallpaperUrl(s.wallpaper_url);
          if (s?.liquid_glass) setLiquidGlassSettings(s.liquid_glass);
        } catch (e) {}
      }
    });
  }, [chatId, wallpaperUrl]);

  const infoGlass = useMemo(
    () => getChatChromeGlass(theme.id, isAmoled, true, liquidGlassSettings),
    [theme.id, isAmoled, liquidGlassSettings]
  );

  const heroGlass = useMemo(
    () => ({
      ...infoGlass,
      optics: {
        ...infoGlass.optics,
        tintColor: "rgb(20, 22, 28)",
      },
    }),
    [infoGlass]
  );

  const activePillGlass = useMemo(
    () => ({
      ...infoGlass,
      tint: 0.52,
      optics: {
        ...infoGlass.optics,
        tintColor: theme.accent || "#5865F2",
      },
    }),
    [infoGlass, theme.accent]
  );

  const glassOn = Platform.OS === "web" && !infoGlass.disabled;
  const glassClearHost = glassOn
    ? ({
        backgroundColor: "transparent",
        backdropFilter: "none",
        WebkitBackdropFilter: "none",
        borderColor: "transparent",
      } as any)
    : null;

  // Fluid screen entrance slide animation (works across Web/PWA/mobile browsers)
  // When coming from dynamic island downward expand, animate down from top (-40) instead of bottom (44)
  const isOpenVaultFromIsland = params.openVault === "true";
  const screenSlideAnim = useRef(new RNAnimated.Value(Platform.OS === "web" ? (isOpenVaultFromIsland ? -40 : 44) : 0)).current;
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
          toValue: isOpenVaultFromIsland ? -40 : 44,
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
        else router.replace("/(tabs)");
      });
    } else {
      if (router.canGoBack()) router.back();
      else router.replace("/(tabs)");
    }
  }, [router, screenSlideAnim, screenFadeAnim, isOpenVaultFromIsland]);

  const initialTabParam = (params.initialTab as ActiveTab) || (isOpenVaultFromIsland ? "notes" : (isGroupParam ? "members" : "media"));
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTabParam);
  const [loading, setLoading] = useState(true);
  const [chatData, setChatData] = useState<any>(null);
  const [isGroup, setIsGroup] = useState(isGroupParam);
  const [partnerUser, setPartnerUser] = useState<any>(() => {
    if (targetUserIdParam || targetUsernameParam) {
      return {
        id: targetUserIdParam,
        username: targetUsernameParam,
        display_name: targetDisplayNameParam || targetUsernameParam,
        avatar_url: targetAvatarParam || null,
        bio: targetBioParam || null,
      };
    }
    return null;
  });
  const [partnerNickname, setPartnerNickname] = useState<string>(targetNicknameParam || targetDisplayNameParam || targetUsernameParam);
  const [customAvatar, setCustomAvatar] = useState<string | null>(targetAvatarParam || null);
  const [anniversaryDate, setAnniversaryDate] = useState<string | null>(null);
  const [groupParticipants, setGroupParticipants] = useState<any[]>([]);

  // Shared Media States
  const [sharedMedia, setSharedMedia] = useState<any[]>([]);
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>("all");
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [selectedViewerImage, setSelectedViewerImage] = useState<string | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);

  // Optimized Message Count (cached with 15s session delay check)
  const [totalMessagesCount, setTotalMessagesCount] = useState<number>(0);
  // Accurate Geodesic Distance
  const [accurateDistance, setAccurateDistance] = useState<string>("");
  // Document uploading
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const docInputRef = useRef<any>(null);

  // Vault Unlock Modal State
  const [vaultModalVisible, setVaultModalVisible] = useState(false);

  // Memories States & Mapping
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [loadingMemories, setLoadingMemories] = useState(false);
  const [memoryModalVisible, setMemoryModalVisible] = useState(false);
  const [newMemoryTitle, setNewMemoryTitle] = useState("");
  const [newMemoryCaption, setNewMemoryCaption] = useState("");
  const [newMemoryImage, setNewMemoryImage] = useState<string | null>(null);
  const [newMemoryDate, setNewMemoryDate] = useState(new Date().toISOString().split("T")[0]);
  const [newMemoryLocation, setNewMemoryLocation] = useState("");
  const [newMemoryMilestone, setNewMemoryMilestone] = useState("");
  const [newMemoryIsVault, setNewMemoryIsVault] = useState(false);
  const [savingMemory, setSavingMemory] = useState(false);

  // Memory Edit & Reorder State
  const [editMemoryModalVisible, setEditMemoryModalVisible] = useState(false);
  const [editingMemory, setEditingMemory] = useState<MemoryItem | null>(null);
  const [editMemoryTitle, setEditMemoryTitle] = useState("");
  const [editMemoryCaption, setEditMemoryCaption] = useState("");
  const [editMemoryDate, setEditMemoryDate] = useState("");
  const [editMemoryLocation, setEditMemoryLocation] = useState("");
  const [editMemoryMilestone, setEditMemoryMilestone] = useState("");
  const [editMemoryIsVault, setEditMemoryIsVault] = useState(false);
  const [savingEditMemory, setSavingEditMemory] = useState(false);

  // Memories Views & Privacy Veil
  const [memoryViewMode, setMemoryViewMode] = useState<MemoryViewMode>("timeline");
  const [memoryFilter, setMemoryFilter] = useState<MemoryFilter>("all");
  const [privacyVeil, setPrivacyVeil] = useState(false);
  const [peekingMemoryId, setPeekingMemoryId] = useState<string | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<string | null>(null);

  // Security: Lock/Hide All Memories Behind Secret Vault PIN
  const [lockAllMemories, setLockAllMemories] = useState(false);

  useEffect(() => {
    if (chatId) {
      AsyncStorage.getItem(`@chat_${chatId}_privacy_veil`).then((val) => {
        if (val === "true") setPrivacyVeil(true);
      });
      fetchLockAllMemoriesSetting(currentUserId, chatId).then((val) => {
        setLockAllMemories(val);
      });
    }
  }, [chatId, currentUserId]);

  const togglePrivacyVeil = () => {
    setPrivacyVeil((prev) => {
      const next = !prev;
      AsyncStorage.setItem(`@chat_${chatId}_privacy_veil`, next ? "true" : "false");
      return next;
    });
  };

  const handleToggleLockAllMemories = async (nextVal: boolean) => {
    if (nextVal && !realPin) {
      // Must have PIN set to lock behind vault
      setVaultModalVisible(true);
      return;
    }
    setLockAllMemories(nextVal);
    await saveLockAllMemoriesSetting(currentUserId, chatId, nextVal);
  };

  // Notes & Interactive Checklists
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteColor, setNoteColor] = useState(NOTE_COLORS[0]);
  const [noteIsVault, setNoteIsVault] = useState(false);
  const [notePinned, setNotePinned] = useState(false);
  const [noteType, setNoteType] = useState<"text" | "checklist">("text");
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [newChecklistText, setNewChecklistText] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Group edit states
  const [isEditingGroupName, setIsEditingGroupName] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState(groupNameParam || "Group Chat");
  const [uploadingGroupAvatar, setUploadingGroupAvatar] = useState(false);

  // Add Member to Group states
  const [addMemberModalVisible, setAddMemberModalVisible] = useState(false);
  const [memberSearchQuery, setMemberSearchQuery] = useState("");
  const [memberSearchResults, setMemberSearchResults] = useState<any[]>([]);
  const [searchingMembers, setSearchingMembers] = useState(false);
  const [addingMemberId, setAddingMemberId] = useState<string | null>(null);

  // Group Settings Modal
  const [settingsModalVisible, setSettingsModalVisible] = useState(false);

  // -------------------------------------------------------------
  // DATA FETCHING
  // -------------------------------------------------------------
  const loadChatDetails = useCallback(async () => {
    if (!chatId) return;
    setLoading(true);

    try {
      let effectiveUserId = currentUserId;
      if (!effectiveUserId) {
        const { data: authData } = await supabase.auth.getUser();
        effectiveUserId = authData?.user?.id || "";
      }

      // 1. Fetch chat row
      const { data: chat } = await supabase.from("chats").select("*").eq("id", chatId).maybeSingle();
      if (chat) {
        setChatData(chat);
        setIsGroup(!!chat.is_group);
        if (chat.name) setGroupNameInput(chat.name);
      }

      // 2. Fetch raw participants for this chat
      let rawParts: any[] = [];
      const { data: pData, error: pErr } = await supabase
        .from("chat_participants")
        .select("*")
        .eq("chat_id", chatId);

      if (!pErr && Array.isArray(pData) && pData.length > 0) {
        rawParts = pData;
      } else {
        // Fallback in case select("*") had an issue
        const { data: pSimple } = await supabase
          .from("chat_participants")
          .select("user_id")
          .eq("chat_id", chatId);
        if (Array.isArray(pSimple) && pSimple.length > 0) {
          rawParts = pSimple;
        }
      }

      // 3. Fetch profiles for all participants directly from profiles table
      const userIds = rawParts.map((p: any) => p.user_id).filter(Boolean);
      const profMap = new Map<string, any>();
      // Seed current user's profile from auth context immediately as reliable fallback
      if (effectiveUserId && user) {
        profMap.set(effectiveUserId, {
          id: effectiveUserId,
          username: user.user_metadata?.username || user.email?.split("@")[0] || "you",
          display_name: user.user_metadata?.display_name || user.user_metadata?.username || user.user_metadata?.name || "You",
          avatar_url: user.user_metadata?.avatar_url || null,
        });
      }

      if (userIds.length > 0) {
        try {
          // Select all existing profile fields (id, username, display_name, avatar_url, etc.)
          const { data: profs, error: profErr } = await supabase
            .from("profiles")
            .select("*")
            .in("id", userIds);

          if (!profErr && Array.isArray(profs) && profs.length > 0) {
            profs.forEach((pr) => profMap.set(pr.id, { ...profMap.get(pr.id), ...pr }));
          } else {
            if (profErr) console.warn("[chat-info] profiles select(*) error:", profErr);
            // Fallback to basic guaranteed columns (id, username)
            const { data: profsBasic } = await supabase
              .from("profiles")
              .select("id, username")
              .in("id", userIds);
            if (Array.isArray(profsBasic) && profsBasic.length > 0) {
              profsBasic.forEach((pr) => profMap.set(pr.id, { ...profMap.get(pr.id), ...pr }));
            }
          }
        } catch (e) {
          console.error("Failed to fetch participant profiles:", e);
        }
      }

      const isGroupChat = !!chat?.is_group || isGroupParam;

      // 4. If DM: extract partner info & anniversary
      if (!isGroupChat) {
        const myPart = rawParts.find((p: any) => p.user_id === effectiveUserId);
        if (myPart) {
          if (myPart.anniversary_date) setAnniversaryDate(myPart.anniversary_date);
          if (myPart.partner_nickname || myPart.nickname) {
            setPartnerNickname(myPart.partner_nickname || myPart.nickname);
          }
        }

        const partnerPart =
          rawParts.find((p: any) => p.user_id !== effectiveUserId) ||
          (targetUserIdParam ? rawParts.find((p: any) => p.user_id === targetUserIdParam) : null) ||
          rawParts[0];

        if (partnerPart) {
          if (partnerPart.custom_avatar_url) setCustomAvatar(partnerPart.custom_avatar_url);
          if (partnerPart.anniversary_date) setAnniversaryDate(partnerPart.anniversary_date);

          const partnerProf = profMap.get(partnerPart.user_id);
          if (partnerProf) {
            setPartnerUser(partnerProf);
          }
        } else if (targetUserIdParam) {
          const partnerProf = profMap.get(targetUserIdParam);
          if (partnerProf) setPartnerUser(partnerProf);
        }
      }

      // 5. If Group: format and set group participants
      if (isGroupChat) {
        const formatted = rawParts.map((p: any) => {
          const isMe = p.user_id === effectiveUserId;
          const pr = profMap.get(p.user_id) || {};
          const fallbackName = isMe
            ? (user?.user_metadata?.display_name || user?.user_metadata?.username || "You")
            : (p.nickname || "Member");
          const fallbackUsername = isMe
            ? (user?.user_metadata?.username || user?.email?.split("@")[0] || "you")
            : "user";

          return {
            user_id: p.user_id,
            username: pr.username || fallbackUsername,
            display_name: pr.display_name || pr.username || fallbackName,
            avatar_url: p.custom_avatar_url || pr.avatar_url || null,
            bio: pr.bio || null,
            updated_at: pr.updated_at || null,
          };
        });
        setGroupParticipants(formatted);
      }
    } catch (e) {
      console.error("Failed to load chat details:", e);
    } finally {
      setLoading(false);
    }
  }, [chatId, currentUserId, isGroupParam, targetUserIdParam]);

  // Load Shared Media (images, videos, voice notes)
  const loadSharedMedia = useCallback(async () => {
    if (!chatId) return;
    setLoadingMedia(true);

    const isMediaMsg = (m: any) => {
      if (!m) return false;
      if (m.type === "sticker") return false;
      const str = (typeof m.content === "string" ? m.content : typeof m.text === "string" ? m.text : "") || "";
      if (!str) return false;

      // Exclude stickers
      if (
        str.includes("/stickers/") ||
        str.includes("/sticker-packs/") ||
        str.includes("t.me/addstickers")
      ) {
        return false;
      }

      // Explicit media types (image, video, audio, document, file)
      if (m.type === "image" || m.type === "video" || m.type === "audio" || m.type === "document" || m.type === "file") {
        return true;
      }

      // URL patterns for media files & documents
      if (
        str.includes("/chat-images/") ||
        str.includes("/chat-videos/") ||
        str.includes("/chat-docs/") ||
        str.includes("/audio-messages/") ||
        str.includes("/voice-messages/") ||
        str.startsWith("data:image/") ||
        str.startsWith("blob:") ||
        str.match(/\.(jpeg|jpg|png|webp|gif|mp4|webm|mov|m4a|mp3|ogg|wav|pdf|doc|docx|txt|zip|csv)(\?.*)?$/i)
      ) {
        return true;
      }

      // Detect links in message
      if (str.match(/https?:\/\/[^\s]+/i)) {
        return true;
      }
      return false;
    };

    const resolveType = (m: any) => {
      if (m.type === "video") return "video";
      if (m.type === "audio") return "audio";
      if (m.type === "image") return "image";
      if (m.type === "document" || m.type === "file") return "document";
      const str = (typeof m.content === "string" ? m.content : typeof m.text === "string" ? m.text : "") || "";
      if (str.includes("/chat-videos/") || str.match(/\.(mp4|webm|mov)(\?.*)?$/i)) return "video";
      if (str.includes("/audio-messages/") || str.includes("/voice-messages/") || str.match(/\.(m4a|mp3|ogg|wav)(\?.*)?$/i)) return "audio";
      if (str.includes("/chat-docs/") || str.match(/\.(pdf|doc|docx|txt|zip|csv)(\?.*)?$/i)) return "document";
      if (str.match(/https?:\/\/[^\s]+/i)) return "link";
      return "image";
    };

    // 1. Instant local cache load (check dedicated shared media archive first)
    let cachedMedia: any[] = [];
    try {
      const allCached = await AsyncStorage.getItem(`@chat_${chatId}_all_shared_media`);
      if (allCached) {
        const parsed = JSON.parse(allCached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          cachedMedia = parsed;
          setSharedMedia(parsed);
        }
      }

      if (cachedMedia.length === 0) {
        const cachedRaw = await AsyncStorage.getItem(`chat_${chatId}_messages`);
        if (cachedRaw) {
          const cachedMsgs = JSON.parse(cachedRaw);
          if (Array.isArray(cachedMsgs)) {
            cachedMedia = cachedMsgs
              .filter(isMediaMsg)
              .map((m: any) => ({
                id: m.id,
                content: (typeof m.content === "string" && m.content) || (typeof m.text === "string" && m.text) || "",
                type: resolveType(m),
                created_at: m.created_at || (m.timestamp ? new Date(m.timestamp).toISOString() : new Date().toISOString()),
                sender_id: m.sender_id || (m.isMe ? currentUserId : ""),
              }))
              .filter((m: any) => !!m.content);
            if (cachedMedia.length > 0) {
              setSharedMedia(cachedMedia);
            }
          }
        }
      }
    } catch (e) {
      console.error("Local media load error:", e);
    }

    // 2. Fetch ALL media from Supabase across complete chat history (with pagination & fallback queries)
    try {
      let remoteMediaRaw: any[] = [];
      const CHUNK_SIZE = 1000;
      let from = 0;
      let hasMore = true;

      // 2a. Paginated query over all messages where type is in ('image', 'video', 'audio')
      while (hasMore) {
        const { data, error } = await supabase
          .from("messages")
          .select("id, content, type, created_at, sender_id")
          .eq("chat_id", chatId)
          .in("type", ["image", "video", "audio", "document", "file"])
          .order("created_at", { ascending: false })
          .range(from, from + CHUNK_SIZE - 1);

        if (error || !data || data.length === 0) {
          hasMore = false;
        } else {
          remoteMediaRaw = remoteMediaRaw.concat(data);
          if (data.length < CHUNK_SIZE) {
            hasMore = false;
          } else {
            from += CHUNK_SIZE;
          }
        }
      }

      // 2b. Query any legacy messages that have media URLs in content (e.g. if type was null or 'text')
      try {
        const { data: legacyData } = await supabase
          .from("messages")
          .select("id, content, type, created_at, sender_id")
          .eq("chat_id", chatId)
          .or("content.ilike.%http%,content.ilike.%.pdf%,content.ilike.%.doc%,content.ilike.%/chat-docs/%,content.ilike.%/chat-images/%,content.ilike.%/chat-videos/%,content.ilike.%/audio-messages/%,content.ilike.%/voice-messages/%,content.ilike.%.jpg%,content.ilike.%.jpeg%,content.ilike.%.png%,content.ilike.%.webp%,content.ilike.%.gif%,content.ilike.%.mp4%,content.ilike.%.mov%,content.ilike.%.m4a%,content.ilike.%.mp3%")
          .order("created_at", { ascending: false })
          .limit(1000);

        if (legacyData && legacyData.length > 0) {
          remoteMediaRaw = remoteMediaRaw.concat(legacyData);
        }
      } catch (legacyErr) {
        console.warn("Legacy media query warning:", legacyErr);
      }

      // 2c. Also fetch media memories from chat_memories
      try {
        const { data: memoryData } = await supabase
          .from("chat_memories")
          .select("id, media_url, media_type, created_at, created_by")
          .eq("chat_id", chatId)
          .not("media_url", "is", null);

        if (memoryData && memoryData.length > 0) {
          const mappedMem = memoryData
            .filter((m: any) => m.media_url && typeof m.media_url === "string" && !m.media_url.startsWith("sticker:"))
            .map((m: any) => ({
              id: `memory_${m.id}`,
              content: m.media_url,
              type: m.media_type || "image",
              created_at: m.created_at || new Date().toISOString(),
              sender_id: m.created_by || "",
            }));
          remoteMediaRaw = remoteMediaRaw.concat(mappedMem);
        }
      } catch (memErr) {
        console.warn("Memory media query warning:", memErr);
      }

      const formattedRemote = remoteMediaRaw
        .filter(isMediaMsg)
        .map((m: any) => {
          const raw = (typeof m.content === "string" && m.content) || (typeof m.text === "string" && m.text) || "";
          const t = resolveType(m);
          let finalContent = raw;
          if (t === "link") {
            const match = raw.match(/https?:\/\/[^\s]+/i);
            if (match) finalContent = match[0];
          }
          return {
            id: m.id,
            content: finalContent,
            type: t,
            created_at: m.created_at || new Date().toISOString(),
            sender_id: m.sender_id || "",
          };
        })
        .filter((m: any) => !!m.content);

      // Merge local cache and remote messages by ID without duplicates
      setSharedMedia((prev) => {
        const mergedMap = new Map<string, any>();
        // Retain cached media
        cachedMedia.forEach((m) => mergedMap.set(m.id, m));
        // Add fresh remote media
        formattedRemote.forEach((m) => mergedMap.set(m.id, m));
        // Preserve any existing media already in state
        prev.forEach((m) => {
          if (!mergedMap.has(m.id) && isMediaMsg(m)) {
            mergedMap.set(m.id, m);
          }
        });
        const combined = Array.from(mergedMap.values());
        combined.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

        // Cache the entire shared media archive locally for instant subsequent loads
        AsyncStorage.setItem(`@chat_${chatId}_all_shared_media`, JSON.stringify(combined)).catch(() => {});

        return combined;
      });
    } catch (e) {
      console.error("Failed to load shared media:", e);
    } finally {
      setLoadingMedia(false);
    }
  }, [chatId, currentUserId]);

  // Load Memories
  const loadMemoriesData = useCallback(async () => {
    if (!chatId) return;
    setLoadingMemories(true);
    try {
      const data = await fetchMemories(chatId);
      setMemories(data);
    } catch (e) {
      console.error("Failed to load memories:", e);
    } finally {
      setLoadingMemories(false);
    }
  }, [chatId]);

  // Load Notes
  const loadNotesData = useCallback(async () => {
    if (!chatId) return;
    setLoadingNotes(true);
    try {
      const data = await fetchNotes(chatId);
      setNotes(data);
    } catch (e) {
      console.error("Failed to load notes:", e);
    } finally {
      setLoadingNotes(false);
    }
  }, [chatId]);

  useEffect(() => {
    loadChatDetails();
    loadSharedMedia();
    loadMemoriesData();
    loadNotesData();

    // Realtime channel for sync
    const channel = supabase
      .channel(`chat_info_${chatId}`)
      .on("broadcast", { event: "memories_updated" }, () => loadMemoriesData())
      .on("broadcast", { event: "notes_updated" }, () => loadNotesData())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [chatId, loadChatDetails, loadSharedMedia, loadMemoriesData, loadNotesData]);

  // -------------------------------------------------------------
  // CALCULATE ANNIVERSARY / DAYS TOGETHER
  // -------------------------------------------------------------
  const daysTogether = useMemo(() => {
    if (!anniversaryDate) return null;
    const start = new Date(anniversaryDate).getTime();
    const now = Date.now();
    if (isNaN(start)) return null;
    const diffDays = Math.floor((now - start) / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  }, [anniversaryDate]);

  // -------------------------------------------------------------
  // MEMORY CREATION & DELETION
  // -------------------------------------------------------------
  const handlePickMemoryImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.7,
        base64: true,
      });
      if (!result.canceled && result.assets?.[0]?.base64) {
        const asset = result.assets[0];
        const mimeType = asset.mimeType || "image/jpeg";
        const url = await uploadImageToR2(`memories/${chatId}/${Date.now()}`, asset.base64!, mimeType);
        setNewMemoryImage(url);
      }
    } catch (e) {
      console.error("Failed to pick memory image:", e);
    }
  };

  const handleSaveMemory = async () => {
    if (!newMemoryTitle.trim() && !newMemoryCaption.trim() && !newMemoryImage) return;
    const activeUid = currentUserId || user?.id || (await supabase.auth.getUser()).data.user?.id;
    if (!activeUid) return;
    setSavingMemory(true);
    try {
      await addMemory(chatId, activeUid, {
        title: newMemoryTitle.trim() || "Cherished Memory",
        caption: newMemoryCaption.trim(),
        media_url: newMemoryImage || null,
        media_type: newMemoryImage ? "image" : "text",
        memory_date: new Date(newMemoryDate).toISOString(),
        sender_name: user?.user_metadata?.username || user?.user_metadata?.name || "Me",
        is_vault: newMemoryIsVault,
        location_name: newMemoryLocation.trim() || undefined,
        milestone_tag: newMemoryMilestone.trim() || undefined,
      });
      setMemoryModalVisible(false);
      setNewMemoryTitle("");
      setNewMemoryCaption("");
      setNewMemoryImage(null);
      setNewMemoryLocation("");
      setNewMemoryMilestone("");
      setNewMemoryIsVault(false);
      await loadMemoriesData();
    } catch (e) {
      console.error("Failed to save memory:", e);
    } finally {
      setSavingMemory(false);
    }
  };

  const handleDeleteMemory = async (memId: string) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const confirmDelete = window.confirm("Remove this memory?");
      if (!confirmDelete) return;
    }
    await deleteMemory(chatId, memId);
    setMemories(prev => prev.filter(m => m.id !== memId));
  };

  const handleOpenEditMemory = (mem: MemoryItem) => {
    setEditingMemory(mem);
    setEditMemoryTitle(mem.title || "");
    setEditMemoryCaption(mem.caption || "");
    setEditMemoryDate(
      mem.memory_date
        ? new Date(mem.memory_date).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0]
    );
    setEditMemoryLocation(mem.location_name || "");
    setEditMemoryMilestone(mem.milestone_tag || "");
    setEditMemoryIsVault(!!mem.is_vault);
    setEditMemoryModalVisible(true);
  };

  const handleSaveEditedMemory = async () => {
    if (!editingMemory || !editMemoryTitle.trim()) return;
    setSavingEditMemory(true);
    try {
      await updateMemory(chatId, editingMemory.id, {
        title: editMemoryTitle.trim(),
        caption: editMemoryCaption.trim() || undefined,
        memory_date: editMemoryDate || undefined,
        location_name: editMemoryLocation.trim() || undefined,
        milestone_tag: editMemoryMilestone.trim() || undefined,
        is_vault: editMemoryIsVault,
      });
      setEditMemoryModalVisible(false);
      setEditingMemory(null);
      await loadMemoriesData();
    } catch (e) {
      console.error("Failed to update memory:", e);
    } finally {
      setSavingEditMemory(false);
    }
  };

  const handleMoveMemory = async (memId: string, direction: "up" | "down") => {
    const currentIndex = visibleMemories.findIndex((m) => m.id === memId);
    if (currentIndex === -1) return;
    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= visibleMemories.length) return;

    // Swap in visible list
    const newList = [...visibleMemories];
    const [movedItem] = newList.splice(currentIndex, 1);
    newList.splice(targetIndex, 0, movedItem);

    // Optimistically update
    setMemories(newList);

    try {
      await reorderMemories(chatId, newList);
    } catch (err) {
      console.error("Failed to save reordered memories:", err);
    }
  };

  // -------------------------------------------------------------
  // NOTE CREATION & DELETION & CHECKLISTS
  // -------------------------------------------------------------
  const openNewNoteModal = () => {
    setEditingNote(null);
    setNoteTitle("");
    setNoteContent("");
    setNoteColor(NOTE_COLORS[0]);
    setNoteIsVault(false);
    setNotePinned(false);
    setNoteType("text");
    setChecklistItems([]);
    setNewChecklistText("");
    setNoteModalVisible(true);
  };

  const openEditNoteModal = (note: NoteItem) => {
    setEditingNote(note);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNoteColor(note.color || NOTE_COLORS[0]);
    setNoteIsVault(!!note.is_vault);
    setNotePinned(!!note.pinned);
    setNoteType(note.note_type || "text");
    setChecklistItems(note.checklist_items || []);
    setNewChecklistText("");
    setNoteModalVisible(true);
  };

  const handleAddChecklistItem = () => {
    if (!newChecklistText.trim()) return;
    const newItem: ChecklistItem = {
      id: `it_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      text: newChecklistText.trim(),
      done: false,
    };
    setChecklistItems(prev => [...prev, newItem]);
    setNewChecklistText("");
  };

  const handleRemoveChecklistItem = (id: string) => {
    setChecklistItems(prev => prev.filter(it => it.id !== id));
  };

  const handleToggleChecklistItem = async (noteId: string, itemId: string) => {
    // Optimistic local state update
    setNotes(prevNotes =>
      prevNotes.map(n => {
        if (n.id !== noteId || !n.checklist_items) return n;
        return {
          ...n,
          checklist_items: n.checklist_items.map(it =>
            it.id === itemId ? { ...it, done: !it.done } : it
          ),
        };
      })
    );
    await toggleChecklistItem(chatId, noteId, itemId);
  };

  const handleSaveNote = async () => {
    if (!noteTitle.trim()) return;
    const activeUid = currentUserId || user?.id || (await supabase.auth.getUser()).data.user?.id;
    if (!activeUid) return;
    setSavingNote(true);
    try {
      await saveNote(chatId, activeUid, {
        id: editingNote?.id,
        title: noteTitle.trim(),
        content: noteContent.trim(),
        color: noteColor,
        is_vault: noteIsVault,
        pinned: notePinned,
        note_type: noteType,
        checklist_items: checklistItems,
      });
      setNoteModalVisible(false);
      await loadNotesData();
    } catch (e) {
      console.error("Failed to save note:", e);
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const confirmDelete = window.confirm("Delete this note?");
      if (!confirmDelete) return;
    }
    await deleteNote(chatId, noteId);
    setNotes(prev => prev.filter(n => n.id !== noteId));
    setNoteModalVisible(false);
  };

  // Vault Security Actions
  const handleTriggerUnlockVault = async () => {
    if (vaultUnlocked) {
      lockVault();
      return;
    }
    if (isBiometricSupported && isBiometricEnabled) {
      const success = await unlockVaultWithBiometrics();
      if (success) return;
    }
    setVaultModalVisible(true);
  };

  const handlePanicLock = () => {
    lockVault();
    setActiveTab("media");
    setPeekingMemoryId(null);
  };

  // If navigated from Dynamic Island "Vault" button or downward swipe
  useEffect(() => {
    if (params.openVault === "true" && !vaultUnlocked && !isDecoyMode && isPinEnabled) {
      const timer = setTimeout(() => {
        handleTriggerUnlockVault();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [params.openVault, isPinEnabled, vaultUnlocked, isDecoyMode]);

  // Group ownership check
  const isOwner = useMemo(() => {
    if (!isGroup) return false;
    if (chatData?.created_by) return chatData.created_by === currentUserId;
    if (groupParticipants.length > 0) return groupParticipants[0].user_id === currentUserId;
    return true;
  }, [isGroup, chatData?.created_by, currentUserId, groupParticipants]);

  // Group Avatar Upload
  const handlePickGroupAvatar = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });
      if (!result.canceled && result.assets?.[0]?.base64) {
        setUploadingGroupAvatar(true);
        const asset = result.assets[0];
        const mimeType = asset.mimeType || "image/jpeg";
        const uploadedUrl = await uploadImageToR2(`groups/${chatId}/${Date.now()}`, asset.base64!, mimeType);

        const { error } = await supabase
          .from("chats")
          .update({ avatar_url: uploadedUrl })
          .eq("id", chatId);

        if (!error) {
          setChatData((prev: any) => ({ ...prev, avatar_url: uploadedUrl }));
        }
      }
    } catch (e) {
      console.error("Failed to pick/upload group avatar:", e);
    } finally {
      setUploadingGroupAvatar(false);
    }
  };

  // Group Name Save
  const handleSaveGroupName = async () => {
    if (!groupNameInput.trim()) return;
    try {
      const { error } = await supabase
        .from("chats")
        .update({ name: groupNameInput.trim() })
        .eq("id", chatId);
      if (!error) {
        setChatData((prev: any) => ({ ...prev, name: groupNameInput.trim() }));
        setIsEditingGroupName(false);
      }
    } catch (e) {
      console.error("Failed to update group name:", e);
    }
  };

  // Search users to add to group
  const handleSearchUsers = async (query: string) => {
    setMemberSearchQuery(query);
    if (!query.trim()) {
      setMemberSearchResults([]);
      return;
    }
    setSearchingMembers(true);
    try {
      const existingIds = groupParticipants.map((p) => p.user_id);
      const { data } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .ilike("username", `%${query.trim()}%`)
        .limit(15);

      if (data) {
        const filtered = data.filter((u: any) => !existingIds.includes(u.id));
        setMemberSearchResults(filtered);
      }
    } catch (e) {
      console.error("Failed to search members:", e);
    } finally {
      setSearchingMembers(false);
    }
  };

  // Add Member
  const handleAddMember = async (selectedUser: any) => {
    if (!chatId || !selectedUser) return;
    setAddingMemberId(selectedUser.id);
    try {
      const { error } = await supabase
        .from("chat_participants")
        .insert([{ chat_id: chatId, user_id: selectedUser.id }]);
      if (error) throw error;

      // System notification message
      const adderName = user?.user_metadata?.display_name || user?.user_metadata?.username || "Admin";
      const addedName = selectedUser.display_name || selectedUser.username || "User";
      await supabase.from("messages").insert([{
        chat_id: chatId,
        sender_id: currentUserId,
        content: `${adderName} added ${addedName} to the group.`,
        type: "text",
      }]);

      setGroupParticipants((prev) => [
        ...prev,
        {
          user_id: selectedUser.id,
          username: selectedUser.username,
          display_name: selectedUser.display_name || selectedUser.username,
          avatar_url: selectedUser.avatar_url || null,
          bio: null,
        },
      ]);
      setMemberSearchResults((prev) => prev.filter((u) => u.id !== selectedUser.id));
      setAddMemberModalVisible(false);
      setMemberSearchQuery("");
    } catch (e: any) {
      console.error("Failed to add member:", e);
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.alert(e.message || "Could not add member.");
      }
    } finally {
      setAddingMemberId(null);
    }
  };

  // Remove Member
  const handleRemoveMember = async (memberUserId: string, memberName: string) => {
    if (!chatId || !memberUserId) return;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const confirmKick = window.confirm(`Remove ${memberName} from this group?`);
      if (!confirmKick) return;
    }
    try {
      const { error } = await supabase
        .from("chat_participants")
        .delete()
        .eq("chat_id", chatId)
        .eq("user_id", memberUserId);
      if (error) throw error;

      await supabase.from("messages").insert([{
        chat_id: chatId,
        sender_id: currentUserId,
        content: `${memberName} was removed from the group.`,
        type: "text",
      }]);

      setGroupParticipants((prev) => prev.filter((p) => p.user_id !== memberUserId));
    } catch (e: any) {
      console.error("Failed to remove member:", e);
    }
  };

  // Leave Group
  const handleLeaveGroup = async () => {
    if (!chatId || !currentUserId) return;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const confirmLeave = window.confirm("Are you sure you want to leave this group?");
      if (!confirmLeave) return;
    }
    try {
      const { error } = await supabase
        .from("chat_participants")
        .delete()
        .eq("chat_id", chatId)
        .eq("user_id", currentUserId);
      if (error) throw error;

      const myName = user?.user_metadata?.display_name || user?.user_metadata?.username || "A member";
      await supabase.from("messages").insert([{
        chat_id: chatId,
        sender_id: currentUserId,
        content: `${myName} left the group.`,
        type: "text",
      }]);

      router.replace("/(tabs)");
    } catch (e: any) {
      console.error("Failed to leave group:", e);
    }
  };

  // Delete Group
  const handleDeleteGroup = async () => {
    if (!chatId) return;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const confirmDelete = window.confirm(
        "Are you SURE you want to delete this group permanently? All messages and media will be removed for everyone."
      );
      if (!confirmDelete) return;
    }
    try {
      await supabase.from("messages").delete().eq("chat_id", chatId);
      await supabase.from("chat_participants").delete().eq("chat_id", chatId);
      await supabase.from("chats").delete().eq("id", chatId);

      router.replace("/(tabs)");
    } catch (e: any) {
      console.error("Failed to delete group:", e);
    }
  };

  // Filtered Media
  const filteredMedia = useMemo(() => {
    if (mediaFilter === "all") return sharedMedia;
    if (mediaFilter === "images") return sharedMedia.filter(m => m.type === "image");
    if (mediaFilter === "videos") return sharedMedia.filter(m => m.type === "video");
    if (mediaFilter === "audio") return sharedMedia.filter(m => m.type === "audio");
    if (mediaFilter === "links") return sharedMedia.filter(m => m.type === "link");
    if (mediaFilter === "documents") return sharedMedia.filter(m => m.type === "document");
    return sharedMedia;
  }, [sharedMedia, mediaFilter]);

  // Filtered Notes (visible vs locked vault & Decoy Vanish Mode)
  const visibleNotes = useMemo(() => {
    if (isDecoyMode) return notes.filter(n => !n.is_vault);
    if (!vaultUnlocked) return notes.filter(n => !n.is_vault);
    return notes;
  }, [notes, isDecoyMode, vaultUnlocked]);

  const vaultCount = useMemo(() => {
    if (isDecoyMode) return 0;
    if (lockAllMemories) {
      return notes.filter(n => n.is_vault).length + memories.length;
    }
    return notes.filter(n => n.is_vault).length + memories.filter(m => m.is_vault).length;
  }, [notes, memories, isDecoyMode, lockAllMemories]);

  // Filtered Memories (Decoy Vanish Mode, Vault Lock & Filters)
  const visibleMemories = useMemo(() => {
    // If all memories are locked behind vault and vault is NOT unlocked:
    if (lockAllMemories && !vaultUnlocked) {
      return [];
    }

    let list = memories;
    // Decoy Mode: Completely vanishes all secret vault memories!
    if (isDecoyMode) {
      list = list.filter(m => !m.is_vault);
    }
    // If vault is locked, individual vault memories remain hidden:
    if (!vaultUnlocked) {
      list = list.filter(m => !m.is_vault);
    }

    if (memoryFilter === "photos") {
      list = list.filter(m => m.media_type === "image" || !!m.media_url);
    } else if (memoryFilter === "voice") {
      list = list.filter(m => m.media_type === "audio");
    } else if (memoryFilter === "places") {
      list = list.filter(m => !!m.location_name);
    } else if (memoryFilter === "vault") {
      list = list.filter(m => !!m.is_vault);
    }
    return list;
  }, [memories, isDecoyMode, memoryFilter, lockAllMemories, vaultUnlocked]);

  // "On This Day" Time Capsule Memories
  const onThisDayMemories = useMemo(() => {
    if (lockAllMemories && !vaultUnlocked) {
      return [];
    }

    const today = new Date();
    const todayMonth = today.getMonth();
    const todayDate = today.getDate();
    const thisYear = today.getFullYear();

    return memories.filter(m => {
      if (!m.memory_date) return false;
      if (isDecoyMode && m.is_vault) return false;
      if (!vaultUnlocked && m.is_vault) return false;
      const d = new Date(m.memory_date);
      return (
        d.getMonth() === todayMonth &&
        d.getDate() === todayDate &&
        d.getFullYear() !== thisYear
      );
    });
  }, [memories, isDecoyMode, lockAllMemories, vaultUnlocked]);

  // Grouped by Place for Places & Map View
  const placesMap = useMemo(() => {
    const map = new Map<string, MemoryItem[]>();
    visibleMemories.forEach(mem => {
      const place = mem.location_name?.trim() || "Unspecified Place";
      const existing = map.get(place) || [];
      existing.push(mem);
      map.set(place, existing);
    });
    return map;
  }, [visibleMemories]);

  // Sorted chronologically for Journey & Milestones Roadmap View
  const milestoneMemories = useMemo(() => {
    return [...visibleMemories].sort(
      (a, b) => new Date(a.memory_date).getTime() - new Date(b.memory_date).getTime()
    );
  }, [visibleMemories]);

  // -------------------------------------------------------------
  // MESSAGE COUNT OPTIMIZED CACHING (15s Session Timer)
  // -------------------------------------------------------------
  useEffect(() => {
    if (!chatId) return;

    let isMounted = true;
    const cacheKey = `@chat_msg_count_${chatId}`;
    const today = new Date().toISOString().slice(0, 10);

    AsyncStorage.getItem(cacheKey).then((raw) => {
      if (!isMounted) return;
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (typeof parsed?.count === "number") {
            setTotalMessagesCount(parsed.count);
          }
          if (parsed?.lastCheckDate === today) {
            return; // Already checked today: do not query DB!
          }
        } catch {}
      }

      // Check DB after 15 seconds to minimize usage
      const timer = setTimeout(async () => {
        if (!isMounted) return;
        try {
          const rawLatest = await AsyncStorage.getItem(cacheKey);
          let prevCount = 0;
          let lastCreatedAt: string | null = null;
          if (rawLatest) {
            try {
              const p = JSON.parse(rawLatest);
              prevCount = typeof p?.count === "number" ? p.count : 0;
              lastCreatedAt = p?.lastMsgCreatedAt || null;
            } catch {}
          }

          let finalCount = prevCount;
          if (lastCreatedAt && prevCount > 0) {
            const { count: deltaCount, error: deltaErr } = await supabase
              .from("messages")
              .select("id", { count: "exact", head: true })
              .eq("chat_id", chatId)
              .gt("created_at", lastCreatedAt);

            if (!deltaErr && typeof deltaCount === "number") {
              finalCount = prevCount + deltaCount;
            }
          } else {
            const { count: fullCount, error: fullErr } = await supabase
              .from("messages")
              .select("id", { count: "exact", head: true })
              .eq("chat_id", chatId);

            if (!fullErr && typeof fullCount === "number") {
              finalCount = fullCount;
            }
          }

          if (isMounted) {
            setTotalMessagesCount(finalCount);
          }
          await AsyncStorage.setItem(
            cacheKey,
            JSON.stringify({
              count: finalCount,
              lastCheckDate: today,
              lastMsgCreatedAt: new Date().toISOString(),
            })
          );
        } catch (e) {
          console.warn("[chat-info] message count background sync error:", e);
        }
      }, 15000);

      return () => clearTimeout(timer);
    });

    return () => {
      isMounted = false;
    };
  }, [chatId]);

  // -------------------------------------------------------------
  // ACCURATE GEODESIC DISTANCE CALCULATION
  // -------------------------------------------------------------
  useEffect(() => {
    let isMounted = true;
    async function updateDistance() {
      const partnerId = partnerUser?.id || targetUserIdParam;
      if (!partnerId) return;

      try {
        const myLoc = await getCurrentDeviceLocation();
        if (user?.id && myLoc) {
          syncLocationToCloud(user.id, myLoc);
        }

        const partnerLoc = await fetchPartnerLocationFromCloud(partnerId);

        if (myLoc && partnerLoc && typeof myLoc.lat === "number" && typeof partnerLoc.lat === "number") {
          const distKm = calculateDistanceKm(myLoc.lat, myLoc.lng, partnerLoc.lat, partnerLoc.lng);
          if (isMounted) {
            const formatted = formatCoupleDistance(distKm);
            setAccurateDistance(formatted || "Nearby");
          }
        } else {
          if (isMounted) {
            setAccurateDistance("Nearby");
          }
        }
      } catch (e) {
        if (isMounted) setAccurateDistance("Nearby");
      }
    }

    updateDistance();
    return () => {
      isMounted = false;
    };
  }, [partnerUser?.id, targetUserIdParam, user?.id]);

  // -------------------------------------------------------------
  // CALL BUTTON HANDLER (Audio & Video)
  // -------------------------------------------------------------
  const handleStartCall = useCallback(
    (callType: "audio" | "video") => {
      const partnerId = partnerUser?.id || targetUserIdParam;
      if (!partnerId || !user?.id) return;

      const pName =
        partnerNickname ||
        partnerUser?.display_name ||
        partnerUser?.username ||
        targetDisplayNameParam ||
        targetUsernameParam ||
        "Partner";

      const pAvatar =
        customAvatar ||
        partnerUser?.avatar_url ||
        targetAvatarParam ||
        undefined;

      const myName =
        (user.user_metadata as any)?.nickname ||
        user.user_metadata?.display_name ||
        user.user_metadata?.username ||
        user.email?.split("@")[0] ||
        "Me";

      initiateCall({
        chatId: chatId,
        callerId: user.id,
        callerName: myName,
        callerAvatar: user.user_metadata?.avatar_url,
        partnerId: partnerId,
        partnerName: pName,
        partnerAvatar: pAvatar,
        callType: callType,
      });
    },
    [
      partnerUser,
      targetUserIdParam,
      user,
      partnerNickname,
      targetDisplayNameParam,
      targetUsernameParam,
      customAvatar,
      targetAvatarParam,
      chatId,
    ]
  );

  // -------------------------------------------------------------
  // DOCUMENT UPLOAD HANDLER
  // -------------------------------------------------------------
  const handleUploadDocumentWeb = useCallback(async (e: any) => {
    const file = e.target?.files?.[0];
    if (!file || !chatId || !user?.id) return;
    setUploadingDoc(true);
    try {
      const safeName = file.name || "document.pdf";
      const prefix = `chat-docs/${chatId}-${Date.now()}-${safeName}`;
      const url = await uploadBlobToR2(prefix, file);

      const newDocMsg = {
        chat_id: chatId,
        sender_id: user.id,
        content: url,
        type: "document",
      };

      const { data: inserted, error: insErr } = await supabase
        .from("messages")
        .insert([newDocMsg])
        .select("id, content, type, created_at, sender_id");

      if (!insErr && inserted && inserted.length > 0) {
        setSharedMedia((prev) => [
          {
            id: inserted[0].id,
            content: url,
            type: "document",
            created_at: inserted[0].created_at,
            sender_id: user.id,
          },
          ...prev,
        ]);
      }
    } catch (err: any) {
      alert("Failed to upload document: " + (err.message || err));
    } finally {
      setUploadingDoc(false);
      if (docInputRef.current) docInputRef.current.value = "";
    }
  }, [chatId, user?.id]);

  // -------------------------------------------------------------
  // RENDER SECTIONS
  // -------------------------------------------------------------
  return (
    <RNAnimated.View
      style={[
        styles.screenContainer,
        {
          opacity: screenFadeAnim,
          transform: [{ translateX: screenSlideAnim }],
        },
      ]}
    >
      {/* Absolute Blurred Wallpaper Background */}
      {wallpaperUrl ? (
        <Image
          source={{ uri: wallpaperUrl }}
          style={StyleSheet.absoluteFill}
          blurRadius={Platform.OS === "web" ? 32 : 24}
          resizeMode="cover"
        />
      ) : null}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: isAmoled
              ? "rgba(0, 0, 0, 0.88)"
              : theme.isDark !== false
              ? "rgba(10, 13, 20, 0.82)"
              : "rgba(246, 248, 252, 0.85)",
            backdropFilter: "blur(36px) saturate(180%)",
            WebkitBackdropFilter: "blur(36px) saturate(180%)",
          } as any,
        ]}
      />

      {/* If group, render standard group top header */}
      {isGroup && (
        <View style={styles.topHeader}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleGoBack}
            activeOpacity={0.7}
          >
            <ArrowLeft size={18} color={isAmoled ? "#ffffff" : theme.text} />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>

          <View style={styles.topHeaderCenter}>
            <Text style={styles.topHeaderTitle} numberOfLines={1}>
              {chatData?.name || "Group Details"}
            </Text>
          </View>

          <View style={styles.topHeaderRight} />
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {!isGroup ? (
          <>
            {/* ========================================================= */}
            {/* HERO BANNER SECTION (Full Cover Image + Gradient Overlay)  */}
            {/* ========================================================= */}
            <View style={styles.oceanHeroContainer}>
              {/* Layer 1: Ambient Blurred Backdrop to eliminate any side gaps / pillarbox */}
              <Image
                source={{
                  uri:
                    customAvatar ||
                    partnerUser?.avatar_url ||
                    targetAvatarParam ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(
                      partnerNickname ||
                        partnerUser?.display_name ||
                        partnerUser?.username ||
                        targetDisplayNameParam ||
                        targetUsernameParam ||
                        "User"
                    )}&background=0d5c66&color=fff&size=512`,
                }}
                style={styles.heroBlurredBackdrop}
                resizeMode="cover"
                blurRadius={Platform.OS === "web" ? undefined : 20}
              />

              {/* Layer 2: Full Cover Partner Photo with Zoom */}
              <Image
                source={{
                  uri:
                    customAvatar ||
                    partnerUser?.avatar_url ||
                    targetAvatarParam ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(
                      partnerNickname ||
                        partnerUser?.display_name ||
                        partnerUser?.username ||
                        targetDisplayNameParam ||
                        targetUsernameParam ||
                        "User"
                    )}&background=0d5c66&color=fff&size=512`,
                }}
                style={styles.heroCoverImage}
                resizeMode="cover"
              />

              {/* Bottom to Top Fade Gradient Overlay */}
              <View style={styles.heroGradientOverlay} />

              {/* Top Liquid Glass Nav Bar */}
              <View style={styles.heroTopNavBar}>
                <TouchableOpacity
                  {...(glassOn ? alaGlassHostProps : {})}
                  style={[
                    styles.heroCircleGlassBtn,
                    glassOn && alaGlassHostStyle,
                    glassClearHost,
                  ]}
                  onPress={handleGoBack}
                  activeOpacity={0.75}
                  accessibilityLabel="Back"
                >
                  {glassOn && <AlaGlassLayer {...heroGlass} swell={true} pull={true} />}
                  <View style={{ zIndex: 2 }} pointerEvents="none">
                    <ArrowLeft size={19} color="#ffffff" />
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  {...(glassOn ? alaGlassHostProps : {})}
                  style={[
                    styles.heroCircleGlassBtn,
                    glassOn && alaGlassHostStyle,
                    glassClearHost,
                    vaultUnlocked && { backgroundColor: "rgba(244,63,94,0.35)", borderColor: "#f43f5e" },
                  ]}
                  onPress={vaultUnlocked ? handlePanicLock : handleTriggerUnlockVault}
                  activeOpacity={0.75}
                  accessibilityLabel="Lock / Vault"
                >
                  {glassOn && !vaultUnlocked && <AlaGlassLayer {...heroGlass} swell={true} pull={true} />}
                  <View style={{ zIndex: 2 }} pointerEvents="none">
                    {vaultUnlocked ? (
                      <ShieldAlert size={19} color="#f43f5e" />
                    ) : (
                      <Heart size={19} color="#ffffff" fill="rgba(255,255,255,0.2)" />
                    )}
                  </View>
                </TouchableOpacity>
              </View>

              {/* Bottom of Hero Card: Name on Left, Call Buttons on Right (sits over the gradient) */}
              <View style={styles.heroBottomRow}>
                <View style={styles.heroNameCol}>
                  {/* Nickname with sleek inline Secret PFP badge */}
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <Text style={styles.heroBigTitle} numberOfLines={1}>
                      {partnerNickname
                        ? partnerNickname
                        : (partnerUser?.display_name || partnerUser?.username || targetDisplayNameParam || targetUsernameParam || "Partner")}
                    </Text>
                    {customAvatar && (
                      <View style={styles.heroSecretBadge}>
                        <Lock size={10} color="#f472b6" style={{ marginRight: 4 }} />
                        <Text style={styles.heroSecretBadgeText}>Secret PFP</Text>
                      </View>
                    )}
                  </View>
                  {/* Real Name (or @handle if no nickname set) */}
                  <Text style={styles.heroSubtitle} numberOfLines={1}>
                    {partnerNickname
                      ? (partnerUser?.display_name || partnerUser?.username || targetDisplayNameParam || "Partner")
                      : `@${partnerUser?.username || targetUsernameParam || "user"}`}
                  </Text>
                </View>

                {/* 3 Sleek Liquid Glass Circular Action Buttons */}
                <View style={styles.heroCallActionRow}>
                  {/* 1. Chat */}
                  <TouchableOpacity
                    {...(glassOn ? alaGlassHostProps : {})}
                    style={[
                      styles.heroWhiteActionBtn,
                      glassOn && alaGlassHostStyle,
                      glassClearHost,
                    ]}
                    onPress={handleGoBack}
                    activeOpacity={0.8}
                    accessibilityLabel="Chat"
                  >
                    {glassOn && <AlaGlassLayer {...heroGlass} swell={true} pull={true} />}
                    <View style={{ zIndex: 2 }} pointerEvents="none">
                      <MessageSquare size={18} color="#ffffff" />
                    </View>
                  </TouchableOpacity>

                  {/* 2. Audio Call */}
                  <TouchableOpacity
                    {...(glassOn ? alaGlassHostProps : {})}
                    style={[
                      styles.heroWhiteActionBtn,
                      glassOn && alaGlassHostStyle,
                      glassClearHost,
                    ]}
                    onPress={() => handleStartCall("audio")}
                    activeOpacity={0.8}
                    accessibilityLabel="Audio Call"
                  >
                    {glassOn && <AlaGlassLayer {...heroGlass} swell={true} pull={true} />}
                    <View style={{ zIndex: 2 }} pointerEvents="none">
                      <Phone size={18} color="#ffffff" />
                    </View>
                  </TouchableOpacity>

                  {/* 3. Video Call */}
                  <TouchableOpacity
                    {...(glassOn ? alaGlassHostProps : {})}
                    style={[
                      styles.heroWhiteActionBtn,
                      glassOn && alaGlassHostStyle,
                      glassClearHost,
                    ]}
                    onPress={() => handleStartCall("video")}
                    activeOpacity={0.8}
                    accessibilityLabel="Video Call"
                  >
                    {glassOn && <AlaGlassLayer {...heroGlass} swell={true} pull={true} />}
                    <View style={{ zIndex: 2 }} pointerEvents="none">
                      <Video size={18} color="#ffffff" />
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* ========================================================= */}
            {/* 3 STATS BADGES CARD (Clean Minimal Divider Row)            */}
            {/* ========================================================= */}
            <View
              {...(glassOn ? alaGlassHostProps : {})}
              style={[
                styles.statsCardContainer,
                {
                  backgroundColor: isAmoled ? "#121214" : (theme.isDark !== false ? "rgba(255,255,255,0.03)" : "#ffffff"),
                  borderColor: isAmoled ? "#242428" : (theme.isDark !== false ? "rgba(255,255,255,0.08)" : "#e2e8f0"),
                },
                glassOn && alaGlassHostStyle,
                glassClearHost,
              ]}
            >
              {glassOn && <AlaGlassLayer {...infoGlass} />}
              {/* Stat 1: Messages */}
              <View style={[styles.statCol, { zIndex: 2 }]}>
                <View style={styles.statTextCol}>
                  <Text style={[styles.statValueText, { color: theme.text }]} numberOfLines={1}>
                    {totalMessagesCount > 0 ? totalMessagesCount.toLocaleString() : "—"}
                  </Text>
                  <Text style={[styles.statLabelText, { color: theme.textMuted }]} numberOfLines={1}>Messages</Text>
                </View>
              </View>

              <View style={[styles.statDivider, { zIndex: 2, backgroundColor: glassOn ? "rgba(255,255,255,0.14)" : (isAmoled ? "#242428" : (theme.isDark !== false ? "rgba(255,255,255,0.08)" : "#e2e8f0")) }]} />

              {/* Stat 2: Media Shared */}
              <View style={[styles.statCol, { zIndex: 2 }]}>
                <View style={styles.statTextCol}>
                  <Text style={[styles.statValueText, { color: theme.text }]} numberOfLines={1}>
                    {sharedMedia.length}
                  </Text>
                  <Text style={[styles.statLabelText, { color: theme.textMuted }]} numberOfLines={1}>Shared</Text>
                </View>
              </View>

              <View style={[styles.statDivider, { zIndex: 2, backgroundColor: glassOn ? "rgba(255,255,255,0.14)" : (isAmoled ? "#242428" : (theme.isDark !== false ? "rgba(255,255,255,0.08)" : "#e2e8f0")) }]} />

              {/* Stat 3: Distance */}
              <View style={[styles.statCol, { zIndex: 2 }]}>
                <View style={styles.statTextCol}>
                  <Text style={[styles.statValueText, { color: theme.text }]} numberOfLines={1}>
                    {accurateDistance
                      ? (accurateDistance.includes("Together")
                          ? "< 50 m"
                          : accurateDistance.replace(" away", "").trim())
                      : "Nearby"}
                  </Text>
                  <Text style={[styles.statLabelText, { color: theme.textMuted }]} numberOfLines={1}>Distance</Text>
                </View>
              </View>
            </View>

            {/* ========================================================= */}
            {/* 4 ACTION TABS (Row 1: Uniform Segmented Cards)            */}
            {/* ========================================================= */}
            <View style={styles.actionPillsContainer}>
              <TouchableOpacity
                {...(glassOn ? alaGlassHostProps : {})}
                style={[
                  styles.actionPillBtn,
                  activeTab === "media" && styles.actionPillBtnActive,
                  glassOn && alaGlassHostStyle,
                  glassClearHost,
                ]}
                onPress={() => setActiveTab("media")}
                activeOpacity={0.8}
              >
                {glassOn && <AlaGlassLayer {...(activeTab === "media" ? activePillGlass : infoGlass)} />}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5, zIndex: 2 }} pointerEvents="none">
                  <ImageIcon size={14} color={activeTab === "media" ? "#ffffff" : theme.textMuted} />
                  <Text style={[styles.actionPillText, activeTab === "media" && styles.actionPillTextActive]} numberOfLines={1}>
                    Media ({sharedMedia.length})
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                {...(glassOn ? alaGlassHostProps : {})}
                style={[
                  styles.actionPillBtn,
                  activeTab === "memories" && styles.actionPillBtnActive,
                  glassOn && alaGlassHostStyle,
                  glassClearHost,
                ]}
                onPress={() => {
                  if (lockAllMemories && !vaultUnlocked) {
                    handleTriggerUnlockVault();
                  }
                  setActiveTab("memories");
                }}
                activeOpacity={0.8}
              >
                {glassOn && <AlaGlassLayer {...(activeTab === "memories" ? activePillGlass : infoGlass)} />}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5, zIndex: 2 }} pointerEvents="none">
                  {lockAllMemories && !vaultUnlocked ? (
                    <Lock size={14} color={activeTab === "memories" ? "#ffffff" : "#a855f7"} />
                  ) : (
                    <Heart size={14} color={activeTab === "memories" ? "#ffffff" : theme.textMuted} />
                  )}
                  <Text style={[styles.actionPillText, activeTab === "memories" && styles.actionPillTextActive]} numberOfLines={1}>
                    Memories
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                {...(glassOn ? alaGlassHostProps : {})}
                style={[
                  styles.actionPillBtn,
                  activeTab === "notes" && styles.actionPillBtnActive,
                  glassOn && alaGlassHostStyle,
                  glassClearHost,
                ]}
                onPress={() => setActiveTab("notes")}
                activeOpacity={0.8}
              >
                {glassOn && <AlaGlassLayer {...(activeTab === "notes" ? activePillGlass : infoGlass)} />}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5, zIndex: 2 }} pointerEvents="none">
                  <FileText size={14} color={activeTab === "notes" ? "#ffffff" : theme.textMuted} />
                  <Text style={[styles.actionPillText, activeTab === "notes" && styles.actionPillTextActive]} numberOfLines={1}>
                    Notes ({notes.length})
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                {...(glassOn ? alaGlassHostProps : {})}
                style={[
                  styles.actionPillBtn,
                  activeTab === "vault" && styles.actionPillBtnActive,
                  glassOn && alaGlassHostStyle,
                  glassClearHost,
                ]}
                onPress={() => {
                  if (!vaultUnlocked) {
                    handleTriggerUnlockVault();
                  } else {
                    setActiveTab("vault");
                  }
                }}
                activeOpacity={0.8}
              >
                {glassOn && <AlaGlassLayer {...(activeTab === "vault" ? activePillGlass : infoGlass)} />}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 5, zIndex: 2 }} pointerEvents="none">
                  {vaultUnlocked ? <Unlock size={14} color="#ffffff" /> : <Lock size={14} color={theme.textMuted} />}
                  <Text style={[styles.actionPillText, activeTab === "vault" && styles.actionPillTextActive]} numberOfLines={1}>
                    {vaultUnlocked ? "Vault" : "Locked"}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          /* Sleek Group Card */
          <View style={styles.heroCard}>
            <TouchableOpacity
              style={styles.heroAvatarContainer}
              onPress={handlePickGroupAvatar}
              activeOpacity={0.85}
              disabled={uploadingGroupAvatar}
            >
              <Image
                source={{
                  uri:
                    chatData?.avatar_url ||
                    groupAvatarParam ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(
                      chatData?.name || groupNameParam || "Group"
                    )}&background=5865F2&color=fff`,
                }}
                style={styles.heroAvatar}
              />
              <View style={styles.avatarCameraBadge}>
                {uploadingGroupAvatar ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Camera size={14} color="#fff" />
                )}
              </View>
            </TouchableOpacity>

            {isEditingGroupName ? (
              <View style={styles.inlineEditNameRow}>
                <TextInput
                  style={styles.inlineEditInput}
                  value={groupNameInput}
                  onChangeText={setGroupNameInput}
                  placeholder="Group Name"
                  placeholderTextColor={theme.textMuted}
                  autoFocus
                />
                <TouchableOpacity style={styles.inlineEditConfirmBtn} onPress={handleSaveGroupName}>
                  <Check size={16} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.inlineEditCancelBtn} onPress={() => setIsEditingGroupName(false)}>
                  <X size={16} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.groupTitleRow}>
                <Text style={styles.heroDisplayName} numberOfLines={1}>
                  {chatData?.name || groupNameParam || "Group Chat"}
                </Text>
                <TouchableOpacity
                  style={styles.editNameBtn}
                  onPress={() => {
                    setGroupNameInput(chatData?.name || groupNameParam || "");
                    setIsEditingGroupName(true);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Edit3 size={15} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
            )}

            <Text style={styles.groupMemberCountSubtitle}>
              {groupParticipants.length} {groupParticipants.length === 1 ? "member" : "members"}
            </Text>
          </View>
        )}

        {/* Group Tabs Bar */}
        {isGroup && (
          <View style={styles.tabBar}>
            <TouchableOpacity
              style={[styles.tabButton, activeTab === "members" && styles.tabButtonActiveMedia]}
              onPress={() => setActiveTab("members")}
              activeOpacity={0.8}
            >
              <Users size={16} color={activeTab === "members" ? "#ffffff" : theme.textMuted} />
              <Text style={[styles.tabButtonText, activeTab === "members" && styles.tabButtonTextActive]}>
                Members
              </Text>
              <View style={[styles.tabBadge, activeTab === "members" && styles.tabBadgeActive]}>
                <Text style={[styles.tabBadgeText, activeTab === "members" && styles.tabBadgeTextActive]}>
                  {groupParticipants.length}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, activeTab === "media" && styles.tabButtonActiveNotes]}
              onPress={() => setActiveTab("media")}
              activeOpacity={0.8}
            >
              <ImageIcon size={16} color={activeTab === "media" ? "#ffffff" : theme.textMuted} />
              <Text style={[styles.tabButtonText, activeTab === "media" && styles.tabButtonTextActive]}>
                Media
              </Text>
              <View style={[styles.tabBadge, activeTab === "media" && styles.tabBadgeActive]}>
                <Text style={[styles.tabBadgeText, activeTab === "media" && styles.tabBadgeTextActive]}>
                  {sharedMedia.length}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, activeTab === "settings" && styles.tabButtonActiveNeutral]}
              onPress={() => setActiveTab("settings")}
              activeOpacity={0.8}
            >
              <Settings size={16} color={activeTab === "settings" ? "#ffffff" : theme.textMuted} />
              <Text style={[styles.tabButtonText, activeTab === "settings" && styles.tabButtonTextActive]}>
                Settings
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ========================================================= */}
        {/* GROUP TAB: MEMBERS                                        */}
        {/* ========================================================= */}
        {isGroup && activeTab === "members" && (
          <View style={styles.tabContentContainer}>
            <View style={styles.sectionActionBar}>
              <Text style={styles.sectionHeading}>
                Participants ({groupParticipants.length})
              </Text>
              <TouchableOpacity
                style={styles.addPrimaryBtn}
                onPress={() => {
                  setMemberSearchQuery("");
                  setMemberSearchResults([]);
                  setAddMemberModalVisible(true);
                }}
                activeOpacity={0.8}
              >
                <UserPlus size={16} color="#fff" style={{ marginRight: 6 }} />
                <Text style={styles.addPrimaryBtnText}>Add Member</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.memberListContainer}>
              {groupParticipants.map((member) => {
                const isMemberOwner = chatData?.created_by ? member.user_id === chatData.created_by : member.user_id === groupParticipants[0]?.user_id;
                const isMe = member.user_id === currentUserId;

                return (
                  <View key={member.user_id} style={styles.memberCard}>
                    <Image
                      source={{
                        uri:
                          member.avatar_url ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(
                            member.display_name || member.username || "User"
                          )}&background=5865F2&color=fff`,
                      }}
                      style={styles.memberAvatar}
                    />

                    <View style={styles.memberInfo}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={styles.memberName} numberOfLines={1}>
                          {member.display_name || member.username}
                          {isMe ? " (You)" : ""}
                        </Text>
                        {isMemberOwner ? (
                          <View style={styles.roleBadgeOwner}>
                            <Crown size={11} color="#fbbf24" style={{ marginRight: 3 }} />
                            <Text style={styles.roleBadgeOwnerText}>Owner</Text>
                          </View>
                        ) : (
                          <View style={styles.roleBadgeMember}>
                            <Text style={styles.roleBadgeMemberText}>Member</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.memberUsername}>@{member.username}</Text>
                    </View>

                    <View style={styles.memberActions}>
                      {!isMe && (
                        <TouchableOpacity
                          style={styles.memberActionBtn}
                          onPress={() => {
                            router.push({
                              pathname: "/chat",
                              params: {
                                targetUserId: member.user_id,
                                targetDisplayName: member.display_name || member.username,
                                targetUsername: member.username,
                                targetAvatar: member.avatar_url || "",
                              },
                            });
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <MessageSquare size={16} color={theme.accent || "#5865F2"} />
                        </TouchableOpacity>
                      )}

                      {!isMe && isOwner && (
                        <TouchableOpacity
                          style={[styles.memberActionBtn, styles.memberActionBtnDanger]}
                          onPress={() => handleRemoveMember(member.user_id, member.display_name || member.username)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <UserMinus size={16} color="#f43f5e" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* ========================================================= */}
        {/* TAB 1: SHARED MEDIA                                       */}
        {/* ========================================================= */}
        {activeTab === "media" && (
          <View style={styles.tabContentContainer}>
            {/* Hidden file input for web document uploading */}
            {Platform.OS === "web" && (
              <input
                ref={docInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.txt,.zip,.csv"
                style={{ display: "none" } as any}
                onChange={handleUploadDocumentWeb}
              />
            )}

            {/* Sub-filter chips */}
            <View style={styles.filterChipScrollWrapper}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipRow}>
                {(["all", "images", "videos", "audio", "links", "documents"] as MediaFilter[]).map((filter) => (
                  <TouchableOpacity
                    key={filter}
                    {...(glassOn ? alaGlassHostProps : {})}
                    style={[
                      styles.filterChip,
                      mediaFilter === filter && styles.filterChipActive,
                      glassOn && alaGlassHostStyle,
                      glassClearHost,
                    ]}
                    onPress={() => setMediaFilter(filter)}
                    activeOpacity={0.7}
                  >
                    {glassOn && <AlaGlassLayer {...(mediaFilter === filter ? activePillGlass : infoGlass)} />}
                    <Text
                      style={[
                        styles.filterChipText,
                        mediaFilter === filter && styles.filterChipTextActive,
                        glassOn && ({ zIndex: 2, position: "relative" } as any),
                      ]}
                    >
                      {filter === "all"
                        ? "All Media"
                        : filter === "images"
                        ? "Photos"
                        : filter === "videos"
                        ? "Videos"
                        : filter === "audio"
                        ? "Voice Notes"
                        : filter === "links"
                        ? "Links"
                        : "Documents"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Quick Upload Button when Documents filter is selected */}
            {mediaFilter === "documents" && (
              <TouchableOpacity
                style={styles.uploadDocBtn}
                onPress={() => {
                  if (docInputRef.current) docInputRef.current.click();
                }}
                activeOpacity={0.8}
                disabled={uploadingDoc}
              >
                {uploadingDoc ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Plus size={16} color="#fff" />
                )}
                <Text style={styles.uploadDocBtnText}>
                  {uploadingDoc ? "Uploading..." : "Upload Document / PDF"}
                </Text>
              </TouchableOpacity>
            )}

            {loadingMedia ? (
              <View style={styles.emptyState}>
                <ActivityIndicator size="large" color={theme.accent} />
              </View>
            ) : filteredMedia.length === 0 ? (
              <View style={styles.emptyState}>
                <ImageIcon size={48} color={theme.textMuted} />
                <Text style={styles.emptyStateTitle}>No items found</Text>
                <Text style={styles.emptyStateSub}>
                  {mediaFilter === "links"
                    ? "Shared links sent in chat appear here."
                    : mediaFilter === "documents"
                    ? "Shared documents and PDFs appear here."
                    : "Photos, videos, and voice notes appear here."}
                </Text>
              </View>
            ) : (
              <View style={mediaFilter === "links" || mediaFilter === "documents" ? styles.mediaListCol : styles.mediaGrid}>
                {filteredMedia.map((item) => {
                  if (item.type === "image") {
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={styles.mediaThumbCard}
                        onPress={() => setSelectedViewerImage(item.content)}
                        activeOpacity={0.85}
                      >
                        <MediaImageThumb
                          uri={item.content}
                          style={styles.mediaThumbImage}
                        />
                      </TouchableOpacity>
                    );
                  }

                  if (item.type === "video") {
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={styles.mediaVideoCard}
                        onPress={() => {
                          if (Platform.OS === "web" && typeof window !== "undefined") {
                            window.open(item.content, "_blank");
                          }
                        }}
                        activeOpacity={0.85}
                      >
                        <Video size={28} color="#fff" />
                        <Text style={styles.mediaVideoText} numberOfLines={1}>Video Clip</Text>
                        <Text style={styles.mediaDateText}>{new Date(item.created_at).toLocaleDateString()}</Text>
                      </TouchableOpacity>
                    );
                  }

                  if (item.type === "audio") {
                    return (
                      <View key={item.id} style={styles.mediaAudioCard}>
                        <AudioPlayerBubble audioUrl={item.content} isMe={item.sender_id === currentUserId} />
                        <View style={{ flex: 1, alignItems: "flex-end" }}>
                          <Text style={styles.mediaDateText}>{new Date(item.created_at).toLocaleDateString()}</Text>
                        </View>
                      </View>
                    );
                  }

                  if (item.type === "link") {
                    let domain = "Link";
                    try {
                      domain = new URL(item.content).hostname.replace(/^www\./, "");
                    } catch {}
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={styles.mediaLinkCard}
                        onPress={() => {
                          if (Platform.OS === "web" && typeof window !== "undefined") {
                            window.open(item.content, "_blank");
                          }
                        }}
                        activeOpacity={0.85}
                      >
                        <View style={styles.mediaLinkIconCircle}>
                          <LinkIcon size={18} color="#0d5c66" />
                        </View>
                        <View style={{ flex: 1, marginHorizontal: 10 }}>
                          <Text style={styles.mediaLinkDomain} numberOfLines={1}>
                            {domain}
                          </Text>
                          <Text style={styles.mediaLinkUrl} numberOfLines={1}>
                            {item.content}
                          </Text>
                        </View>
                        <ExternalLink size={15} color={theme.textMuted} />
                      </TouchableOpacity>
                    );
                  }

                  if (item.type === "document") {
                    const fileName = item.content.split("/").pop()?.split("?")[0] || "Document";
                    const isPdf = fileName.toLowerCase().endsWith(".pdf");
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={styles.mediaDocCard}
                        onPress={() => {
                          if (Platform.OS === "web" && typeof window !== "undefined") {
                            window.open(item.content, "_blank");
                          }
                        }}
                        activeOpacity={0.85}
                      >
                        <View style={[styles.mediaDocIconCircle, { backgroundColor: isPdf ? "rgba(239,68,68,0.15)" : "rgba(13,92,102,0.15)" }]}>
                          <FileText size={20} color={isPdf ? "#ef4444" : "#0d5c66"} />
                        </View>
                        <View style={{ flex: 1, marginHorizontal: 10 }}>
                          <Text style={styles.mediaDocName} numberOfLines={1}>
                            {decodeURIComponent(fileName)}
                          </Text>
                          <Text style={styles.mediaDocSub}>
                            {isPdf ? "PDF Document" : "Document"} • {new Date(item.created_at).toLocaleDateString()}
                          </Text>
                        </View>
                        <Download size={16} color={theme.textMuted} />
                      </TouchableOpacity>
                    );
                  }

                  return null;
                })}
              </View>
            )}
          </View>
        )}

        {/* ========================================================= */}
        {/* GROUP TAB: SETTINGS & DANGER ZONE                         */}
        {/* ========================================================= */}
        {isGroup && activeTab === "settings" && (
          <View style={styles.tabContentContainer}>
            {/* Customization Tile */}
            <View style={styles.settingsSectionCard}>
              <Text style={styles.settingsSectionTitle}>Appearance & Wallpaper</Text>
              <Text style={styles.settingsSectionSubtitle}>
                Customize background wallpapers and bubble contrast for this group.
              </Text>
              <TouchableOpacity
                style={styles.settingsActionRow}
                onPress={() => setSettingsModalVisible(true)}
                activeOpacity={0.8}
              >
                <View style={styles.settingsRowLeft}>
                  <View style={styles.settingsIconBox}>
                    <Settings size={18} color="#ffffff" />
                  </View>
                  <View>
                    <Text style={styles.settingsRowTitle}>Group Customization</Text>
                    <Text style={styles.settingsRowSub}>Wallpapers, blur & Amoled contrast</Text>
                  </View>
                </View>
                <ArrowLeft size={16} color={theme.textMuted} style={{ transform: [{ rotate: "180deg" }] }} />
              </TouchableOpacity>
            </View>

            {/* Info Card */}
            <View style={styles.settingsSectionCard}>
              <Text style={styles.settingsSectionTitle}>Group Details</Text>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Total Members</Text>
                <Text style={styles.infoValue}>{groupParticipants.length}</Text>
              </View>
              {chatData?.created_at && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Created On</Text>
                  <Text style={styles.infoValue}>
                    {new Date(chatData.created_at).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </Text>
                </View>
              )}
            </View>

            {/* Danger Zone */}
            <View style={[styles.settingsSectionCard, styles.dangerSectionCard]}>
              <Text style={[styles.settingsSectionTitle, { color: "#f43f5e" }]}>Danger Zone</Text>

              <TouchableOpacity
                style={styles.dangerRowBtn}
                onPress={handleLeaveGroup}
                activeOpacity={0.8}
              >
                <LogOut size={16} color="#f43f5e" style={{ marginRight: 8 }} />
                <Text style={styles.dangerRowBtnText}>Leave Group</Text>
              </TouchableOpacity>

              {isOwner && (
                <TouchableOpacity
                  style={[styles.dangerRowBtn, styles.dangerRowBtnSolid]}
                  onPress={handleDeleteGroup}
                  activeOpacity={0.8}
                >
                  <Trash2 size={16} color="#ffffff" style={{ marginRight: 8 }} />
                  <Text style={[styles.dangerRowBtnText, { color: "#ffffff" }]}>Delete Group Forever</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* ========================================================= */}
        {/* TAB 2: MEMORIES (1-ON-1 ONLY)                             */}
        {/* ========================================================= */}
        {!isGroup && activeTab === "memories" && (
          <View style={styles.tabContentContainer}>
            {lockAllMemories && !vaultUnlocked ? (
              /* LOCKED MEMORIES GATE: Requires PIN to reveal */
              <View style={styles.lockedVaultGateCard}>
                <View style={styles.lockedVaultGateIconCircle}>
                  <Lock size={36} color="#a855f7" />
                </View>
                <Text style={[styles.lockedVaultGateTitle, { color: theme.text }]}>Memories are Locked</Text>
                <Text style={styles.lockedVaultGateSub}>
                  All cherished moments, photos, and time capsules in this chat are secured inside the Secret Vault.
                </Text>
                <TouchableOpacity
                  style={styles.lockedVaultGateBtn}
                  onPress={handleTriggerUnlockVault}
                  activeOpacity={0.85}
                >
                  <KeyRound size={16} color="#ffffff" style={{ marginRight: 8 }} />
                  <Text style={styles.lockedVaultGateBtnText}>Unlock Memories with PIN</Text>
                </TouchableOpacity>

                <View style={{ marginTop: 20, flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Shield size={14} color={theme.textMuted} />
                  <Text style={{ fontSize: 12, color: theme.textMuted, fontFamily: "Josefin Sans" }}>
                    Account PIN Protection Active
                  </Text>
                </View>
              </View>
            ) : (
              <>
                {/* Security Setting: Vault-Lock All Memories */}
                <View
                  style={[
                    styles.memoriesSecuritySettingCard,
                    {
                      backgroundColor: isAmoled
                        ? "#15151c"
                        : theme.isDark !== false
                        ? "rgba(168, 85, 247, 0.08)"
                        : "rgba(168, 85, 247, 0.06)",
                      borderColor: lockAllMemories
                        ? "rgba(168, 85, 247, 0.35)"
                        : isAmoled
                        ? "#24242e"
                        : "rgba(0,0,0,0.06)",
                    },
                  ]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", flex: 1, marginRight: 12 }}>
                    <View
                      style={[
                        styles.memoriesSecurityIconCircle,
                        {
                          backgroundColor: lockAllMemories
                            ? "rgba(168, 85, 247, 0.2)"
                            : "rgba(150, 150, 150, 0.15)",
                        },
                      ]}
                    >
                      <Lock size={18} color={lockAllMemories ? "#a855f7" : theme.textMuted} />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={[styles.memoriesSecurityTitle, { color: theme.text }]}>
                          Lock All Memories in Vault
                        </Text>
                        {lockAllMemories && (
                          <View style={styles.memoriesProtectedBadge}>
                            <Text style={styles.memoriesProtectedBadgeText}>SECURED</Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.memoriesSecuritySub, { color: theme.textMuted }]}>
                        {lockAllMemories
                          ? "All memories require your account PIN to view"
                          : "Hide all cherished moments behind your Secret Vault PIN"}
                      </Text>
                    </View>
                  </View>

                  <AlaGlassSwitch
                    value={lockAllMemories}
                    onValueChange={handleToggleLockAllMemories}
                    activeColor="#a855f7"
                  />
                </View>

                {/* Romantic Anniversary Banner if set */}
                {anniversaryDate && (
                  <View style={styles.anniversaryBanner}>
                    <View style={styles.anniversaryIconCircle}>
                      <Heart size={26} color="#ec4899" fill="#ec4899" />
                    </View>
                    <View style={{ flex: 1, marginLeft: 14 }}>
                      <Text style={styles.anniversaryTitle}>
                        {daysTogether !== null ? `Day ${daysTogether} Together 💕` : "Special Anniversary"}
                      </Text>
                      <Text style={styles.anniversarySub}>
                        Celebrating your journey since {new Date(anniversaryDate).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}
                      </Text>
                    </View>
                  </View>
                )}

                {/* "On This Day" Time Capsule Hero Banner */}
                {onThisDayMemories.length > 0 && (
                  <View style={styles.timeCapsuleHeroCard}>
                    <View style={styles.timeCapsuleHeader}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Sparkles size={18} color="#ec4899" />
                        <Text style={styles.timeCapsuleHeaderTitle}>On This Day in Your Journey ✨</Text>
                      </View>
                      <Text style={styles.timeCapsuleHeaderSub}>Relive this exact day from past years</Text>
                    </View>

                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.timeCapsuleScroll}>
                      {onThisDayMemories.map((mem) => {
                        const yrDiff = new Date().getFullYear() - new Date(mem.memory_date).getFullYear();
                        return (
                          <TouchableOpacity
                            key={mem.id}
                            style={styles.timeCapsuleCard}
                            onPress={() => (mem.media_url ? setSelectedViewerImage(mem.media_url) : null)}
                            activeOpacity={0.85}
                          >
                            {mem.media_url ? (
                              <Image source={{ uri: mem.media_url }} style={styles.timeCapsuleImage} />
                            ) : (
                              <View style={styles.timeCapsuleImagePlaceholder}>
                                <Heart size={24} color="#ec4899" fill="#ec4899" />
                              </View>
                            )}
                            <View style={styles.timeCapsuleBadge}>
                              <Text style={styles.timeCapsuleBadgeText}>
                                {yrDiff <= 1 ? "1 Year Ago" : `${yrDiff} Years Ago`}
                              </Text>
                            </View>
                            <Text style={styles.timeCapsuleCardTitle} numberOfLines={1}>{mem.title}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}

                {/* Memories Control Bar */}
                <View style={styles.sectionActionBar}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={styles.sectionHeading}>Cherished Moments ({visibleMemories.length})</Text>
                  </View>

                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    {/* Quick Lock Button if Vault Unlocked & Lock All Memories is ON */}
                    {lockAllMemories && vaultUnlocked && (
                      <TouchableOpacity
                        style={styles.memoriesQuickLockBtn}
                        onPress={lockVault}
                        activeOpacity={0.8}
                      >
                        <Lock size={13} color="#f43f5e" />
                        <Text style={styles.memoriesQuickLockBtnText}>Lock Now</Text>
                      </TouchableOpacity>
                    )}

                    {/* Privacy Veil Toggle */}
                    <TouchableOpacity
                      style={[styles.veilToggleBtn, privacyVeil && styles.veilToggleBtnActive]}
                      onPress={togglePrivacyVeil}
                      activeOpacity={0.8}
                    >
                      {privacyVeil ? <EyeOff size={14} color="#f43f5e" /> : <Eye size={14} color={theme.textMuted} />}
                      <Text style={[styles.veilToggleBtnText, privacyVeil && { color: "#f43f5e" }]}>
                        {privacyVeil ? "Veil: ON" : "Privacy Veil"}
                      </Text>
                    </TouchableOpacity>

                    {/* Add Memory Button */}
                    <TouchableOpacity
                      style={styles.addPrimaryBtn}
                      onPress={() => setMemoryModalVisible(true)}
                      activeOpacity={0.8}
                    >
                      <Sparkles size={15} color="#fff" style={{ marginRight: 6 }} />
                      <Text style={styles.addPrimaryBtnText}>Add Memory</Text>
                    </TouchableOpacity>
                  </View>
                </View>

            {/* View Mode Switcher */}
            <View style={styles.viewModeSwitcher}>
              <TouchableOpacity
                style={[styles.viewModeBtn, memoryViewMode === "timeline" && styles.viewModeBtnActive]}
                onPress={() => setMemoryViewMode("timeline")}
                activeOpacity={0.8}
              >
                <Clock size={13} color={memoryViewMode === "timeline" ? "#ffffff" : theme.textMuted} />
                <Text style={[styles.viewModeBtnText, memoryViewMode === "timeline" && styles.viewModeBtnTextActive]}>
                  Timeline
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.viewModeBtn, memoryViewMode === "map" && styles.viewModeBtnActive]}
                onPress={() => setMemoryViewMode("map")}
                activeOpacity={0.8}
              >
                <MapPin size={13} color={memoryViewMode === "map" ? "#ffffff" : theme.textMuted} />
                <Text style={[styles.viewModeBtnText, memoryViewMode === "map" && styles.viewModeBtnTextActive]}>
                  Places & Map
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.viewModeBtn, memoryViewMode === "milestones" && styles.viewModeBtnActive]}
                onPress={() => setMemoryViewMode("milestones")}
                activeOpacity={0.8}
              >
                <Compass size={13} color={memoryViewMode === "milestones" ? "#ffffff" : theme.textMuted} />
                <Text style={[styles.viewModeBtnText, memoryViewMode === "milestones" && styles.viewModeBtnTextActive]}>
                  Roadmap
                </Text>
              </TouchableOpacity>
            </View>

            {/* Quick Filter Chips Bar */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipRow}>
              {(["all", "photos", "voice", "places", "vault"] as MemoryFilter[]).map((f) => {
                if (f === "vault" && isDecoyMode) return null;
                const label =
                  f === "all"
                    ? `All (${visibleMemories.length})`
                    : f === "photos"
                    ? "📸 Photos"
                    : f === "voice"
                    ? "🎙️ Voice"
                    : f === "places"
                    ? "📍 Places"
                    : "🔒 Vault";
                const active = memoryFilter === f;
                return (
                  <TouchableOpacity
                    key={f}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setMemoryFilter(f)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {loadingMemories ? (
              <View style={styles.emptyState}>
                <ActivityIndicator size="large" color="#ec4899" />
              </View>
            ) : visibleMemories.length === 0 ? (
              <View style={styles.emptyState}>
                <Heart size={48} color="rgba(236, 72, 153, 0.4)" />
                <Text style={styles.emptyStateTitle}>No memories found</Text>
                <Text style={styles.emptyStateSub}>
                  {memoryFilter !== "all"
                    ? "No moments match this filter. Tap 'All' or create a new memory!"
                    : "Tap 'Add Memory' or long-press photos in chat to save cherished moments."}
                </Text>
              </View>
            ) : memoryViewMode === "timeline" ? (
              /* VIEW 1: TIMELINE FEED WITH HOLD-TO-PEEK PRIVACY VEIL */
              <View style={styles.memoriesTimeline}>
                {visibleMemories.map((mem, memIndex) => {
                  const isPeeking = peekingMemoryId === mem.id;
                  const shouldBlur = privacyVeil && !isPeeking;

                  return (
                    <View key={mem.id} style={styles.memoryCard}>
                      {mem.media_url && mem.media_type === "audio" ? (
                        <View style={{ padding: 14, backgroundColor: "rgba(0,0,0,0.15)" }}>
                          <AudioPlayerBubble audioUrl={mem.media_url} isMe={false} />
                        </View>
                      ) : mem.media_url ? (
                        <TouchableOpacity
                          activeOpacity={0.9}
                          onPress={() => setSelectedViewerImage(mem.media_url!)}
                          onPressIn={() => setPeekingMemoryId(mem.id)}
                          onPressOut={() => setPeekingMemoryId(null)}
                          style={{ position: "relative" }}
                        >
                          <Image
                            source={{ uri: mem.media_url }}
                            style={styles.memoryCardImage}
                            blurRadius={shouldBlur ? (Platform.OS === "web" ? 28 : 22) : 0}
                          />
                          {shouldBlur && (
                            <View style={styles.holdToPeekVeil}>
                              <Eye size={18} color="#ffffff" />
                              <Text style={styles.holdToPeekText}>Press & hold to peek</Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      ) : null}

                      <View style={styles.memoryCardBody}>
                        {/* Tags Row */}
                        <View style={styles.memoryTagsRow}>
                          {mem.is_vault && (
                            <View style={styles.vaultTagPill}>
                              <Lock size={10} color="#a855f7" />
                              <Text style={styles.vaultTagPillText}>Secret Vault</Text>
                            </View>
                          )}
                          {mem.location_name ? (
                            <View style={styles.locationTagPill}>
                              <MapPin size={10} color="#38bdf8" />
                              <Text style={styles.locationTagPillText}>{mem.location_name}</Text>
                            </View>
                          ) : null}
                          {mem.milestone_tag ? (
                            <View style={styles.milestoneTagPill}>
                              <Sparkles size={10} color="#f59e0b" />
                              <Text style={styles.milestoneTagPillText}>{mem.milestone_tag}</Text>
                            </View>
                          ) : null}
                        </View>

                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text style={[styles.memoryCardTitle, { flex: 1, marginRight: 8 }]} numberOfLines={1}>{mem.title}</Text>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                            <TouchableOpacity
                              disabled={memIndex === 0}
                              onPress={() => handleMoveMemory(mem.id, "up")}
                              style={{ opacity: memIndex === 0 ? 0.25 : 0.85, padding: 2 }}
                              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                              accessibilityLabel="Move up"
                            >
                              <ChevronUp size={18} color={theme.text} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              disabled={memIndex === visibleMemories.length - 1}
                              onPress={() => handleMoveMemory(mem.id, "down")}
                              style={{ opacity: memIndex === visibleMemories.length - 1 ? 0.25 : 0.85, padding: 2 }}
                              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                              accessibilityLabel="Move down"
                            >
                              <ChevronDown size={18} color={theme.text} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleOpenEditMemory(mem)}
                              style={{ padding: 2 }}
                              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                              accessibilityLabel="Edit memory"
                            >
                              <Edit3 size={16} color="#0d6e7a" />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleDeleteMemory(mem.id)}
                              style={{ padding: 2 }}
                              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                              accessibilityLabel="Delete memory"
                            >
                              <Trash2 size={16} color="#f43f5e" />
                            </TouchableOpacity>
                          </View>
                        </View>

                        {mem.caption ? (
                          <Text
                            style={[
                              styles.memoryCardCaption,
                              shouldBlur && { opacity: 0.25 },
                            ]}
                          >
                            {mem.caption}
                          </Text>
                        ) : null}

                        <View style={styles.memoryCardFooter}>
                          <Calendar size={13} color={theme.textMuted} style={{ marginRight: 5 }} />
                          <Text style={styles.memoryCardDate}>
                            {new Date(mem.memory_date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : memoryViewMode === "map" ? (
              /* VIEW 2: PLACES & MAP VIEW */
              <View style={styles.placesContainer}>
                {Array.from(placesMap.entries()).map(([placeName, placeMemories]) => (
                  <View key={placeName} style={styles.placeCard}>
                    <View style={styles.placeCardHeader}>
                      <View style={styles.placeIconCircle}>
                        <MapPin size={18} color="#38bdf8" />
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.placeCardTitle}>{placeName}</Text>
                        <Text style={styles.placeCardSub}>
                          {placeMemories.length} {placeMemories.length === 1 ? "moment" : "moments"} recorded here
                        </Text>
                      </View>
                    </View>

                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.placeThumbnailsScroll}>
                      {placeMemories.map((m) => (
                        <TouchableOpacity
                          key={m.id}
                          style={styles.placeThumbBox}
                          onPress={() => (m.media_url ? setSelectedViewerImage(m.media_url) : null)}
                          activeOpacity={0.85}
                        >
                          {m.media_url ? (
                            <Image source={{ uri: m.media_url }} style={styles.placeThumbImg} />
                          ) : (
                            <View style={styles.placeThumbPlaceholder}>
                              <Heart size={18} color="#ec4899" />
                            </View>
                          )}
                          <Text style={styles.placeThumbTitle} numberOfLines={1}>{m.title}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                ))}
              </View>
            ) : (
              /* VIEW 3: JOURNEY ROADMAP & CONSTELLATION TIMELINE */
              <View style={styles.roadmapContainer}>
                <View style={styles.roadmapLine} />
                {milestoneMemories.map((mem, idx) => (
                  <View key={mem.id} style={styles.roadmapItemRow}>
                    {/* Node Dot */}
                    <View style={styles.roadmapNodeDot}>
                      <View style={styles.roadmapNodeInner} />
                    </View>

                    {/* Milestone Content Card */}
                    <View style={styles.roadmapContentCard}>
                      <View style={styles.roadmapHeader}>
                        <View style={styles.roadmapBadge}>
                          <Sparkles size={11} color="#ec4899" />
                          <Text style={styles.roadmapBadgeText}>
                            {mem.milestone_tag || `Moment #${idx + 1}`}
                          </Text>
                        </View>
                        <Text style={styles.roadmapDateText}>
                          {new Date(mem.memory_date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                        </Text>
                      </View>

                      {mem.media_url && (
                        <TouchableOpacity
                          onPress={() => setSelectedViewerImage(mem.media_url!)}
                          activeOpacity={0.9}
                        >
                          <Image source={{ uri: mem.media_url }} style={styles.roadmapImage} />
                        </TouchableOpacity>
                      )}

                      <Text style={styles.roadmapTitle}>{mem.title}</Text>
                      {mem.caption ? <Text style={styles.roadmapCaption}>{mem.caption}</Text> : null}
                      {mem.location_name ? (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 }}>
                          <MapPin size={11} color="#38bdf8" />
                          <Text style={styles.locationTagPillText}>{mem.location_name}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            )}
              </>
            )}
          </View>
        )}

        {/* ========================================================= */}
        {/* TAB 3: NOTES & VAULT (1-ON-1 ONLY)                        */}
        {/* ========================================================= */}
        {!isGroup && (activeTab === "notes" || activeTab === "vault") && (
          <View style={styles.tabContentContainer}>
            {/* Notes Control Bar */}
            <View style={styles.vaultActionBar}>
              {!isDecoyMode && (
                <TouchableOpacity
                  style={[styles.vaultToggleBtn, vaultUnlocked && styles.vaultToggleBtnActive]}
                  onPress={handleTriggerUnlockVault}
                  activeOpacity={0.8}
                >
                  {vaultUnlocked ? <Unlock size={16} color="#10b981" /> : <Lock size={16} color="#a855f7" />}
                  <Text style={[styles.vaultToggleBtnText, vaultUnlocked && { color: "#10b981" }]}>
                    {vaultUnlocked ? "Vault Unlocked (tap to lock)" : `Secret Vault (${vaultCount} locked)`}
                  </Text>
                  {isBiometricSupported && !vaultUnlocked && (
                    <Fingerprint size={14} color="#a855f7" style={{ marginLeft: 6 }} />
                  )}
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.addPrimaryBtn}
                onPress={openNewNoteModal}
                activeOpacity={0.8}
              >
                <Plus size={16} color="#fff" style={{ marginRight: 6 }} />
                <Text style={styles.addPrimaryBtnText}>New Note</Text>
              </TouchableOpacity>
            </View>

            {loadingNotes ? (
              <View style={styles.emptyState}>
                <ActivityIndicator size="large" color="#3b82f6" />
              </View>
            ) : visibleNotes.length === 0 ? (
              <View style={styles.emptyState}>
                <FileText size={48} color="rgba(59, 130, 246, 0.4)" />
                <Text style={styles.emptyStateTitle}>No notes here yet</Text>
                <Text style={styles.emptyStateSub}>
                  Keep shared to-do lists, bucket lists, and secret vault notes saved together.
                </Text>
              </View>
            ) : (
              <View style={styles.notesGrid}>
                {visibleNotes.map((note) => {
                  const isChecklist = note.note_type === "checklist" && Array.isArray(note.checklist_items);
                  const totalItems = isChecklist ? note.checklist_items!.length : 0;
                  const completedItems = isChecklist
                    ? note.checklist_items!.filter((it) => it.done).length
                    : 0;

                  return (
                    <View
                      key={note.id}
                      style={[styles.noteCard, { borderLeftColor: note.color || "#5865F2" }]}
                    >
                      <View style={styles.noteCardHeader}>
                        <View style={{ flexDirection: "row", alignItems: "center", flex: 1, gap: 6 }}>
                          {note.pinned && <Pin size={14} color="#f59e0b" fill="#f59e0b" />}
                          {note.is_vault && <Lock size={14} color="#a855f7" />}
                          {isChecklist && <ListTodo size={14} color="#10b981" />}
                          <Text style={styles.noteCardTitle} numberOfLines={1}>{note.title}</Text>
                        </View>
                        <TouchableOpacity onPress={() => openEditNoteModal(note)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                          <Edit3 size={15} color={theme.textMuted} />
                        </TouchableOpacity>
                      </View>

                      {/* Interactive Checklist Items on Note Card */}
                      {isChecklist ? (
                        <View style={styles.checklistCardContent}>
                          {note.checklist_items!.slice(0, 5).map((it) => (
                            <TouchableOpacity
                              key={it.id}
                              style={styles.checklistRow}
                              onPress={() => handleToggleChecklistItem(note.id, it.id)}
                              activeOpacity={0.7}
                            >
                              {it.done ? (
                                <CheckCircle2 size={16} color="#10b981" />
                              ) : (
                                <Circle size={16} color={theme.textMuted} />
                              )}
                              <Text
                                style={[
                                  styles.checklistItemText,
                                  it.done && styles.checklistItemTextDone,
                                ]}
                                numberOfLines={1}
                              >
                                {it.text}
                              </Text>
                            </TouchableOpacity>
                          ))}
                          {totalItems > 5 && (
                            <Text style={styles.checklistMoreText}>+{totalItems - 5} more items...</Text>
                          )}

                          {/* Progress Bar */}
                          {totalItems > 0 && (
                            <View style={styles.checklistProgressBox}>
                              <View style={styles.checklistProgressBar}>
                                <View
                                  style={[
                                    styles.checklistProgressFill,
                                    { width: `${(completedItems / totalItems) * 100}%` },
                                  ]}
                                />
                              </View>
                              <Text style={styles.checklistProgressText}>
                                {completedItems}/{totalItems} completed
                              </Text>
                            </View>
                          )}
                        </View>
                      ) : (
                        <Text style={styles.noteCardContent} numberOfLines={4}>
                          {note.content}
                        </Text>
                      )}

                      <Text style={styles.noteCardDate}>
                        Updated {new Date(note.updated_at).toLocaleDateString()}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* ========================================================= */}
      {/* MODAL: ADD MEMORY                                         */}
      {/* ========================================================= */}
      <Modal visible={memoryModalVisible} transparent animationType="slide" onRequestClose={() => setMemoryModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Save a Cherished Memory 💕</Text>
              <TouchableOpacity onPress={() => setMemoryModalVisible(false)}>
                <X size={20} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 18 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Memory Title</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. First Date, Beach Trip, Sweetest Message"
                placeholderTextColor={theme.textMuted}
                value={newMemoryTitle}
                onChangeText={setNewMemoryTitle}
              />

              <Text style={styles.inputLabel}>Date</Text>
              <TextInput
                style={styles.textInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={theme.textMuted}
                value={newMemoryDate}
                onChangeText={setNewMemoryDate}
              />

              <Text style={styles.inputLabel}>📍 Place / Location Tag (Optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Sunset Pier, Central Park, Favorite Cafe"
                placeholderTextColor={theme.textMuted}
                value={newMemoryLocation}
                onChangeText={setNewMemoryLocation}
              />

              <Text style={styles.inputLabel}>🌟 Milestone Tag (Optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. First Date, Road Trip, Anniversary, Special Night"
                placeholderTextColor={theme.textMuted}
                value={newMemoryMilestone}
                onChangeText={setNewMemoryMilestone}
              />

              {/* Quick Milestone Chips */}
              <View style={styles.quickMilestonesRow}>
                {["First Met", "First Date", "First Trip", "Anniversary", "Special Night"].map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[
                      styles.quickMilestoneChip,
                      newMemoryMilestone === m && styles.quickMilestoneChipActive,
                    ]}
                    onPress={() => setNewMemoryMilestone(m)}
                  >
                    <Text
                      style={[
                        styles.quickMilestoneChipText,
                        newMemoryMilestone === m && styles.quickMilestoneChipTextActive,
                      ]}
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Caption / Memory Story</Text>
              <TextInput
                style={[styles.textInput, { height: 80, textAlignVertical: "top" }]}
                placeholder="What made this moment so special?"
                placeholderTextColor={theme.textMuted}
                multiline
                value={newMemoryCaption}
                onChangeText={setNewMemoryCaption}
              />

              <Text style={styles.inputLabel}>Attach Photo</Text>
              {newMemoryImage ? (
                <View style={styles.attachedImagePreviewBox}>
                  <Image source={{ uri: newMemoryImage }} style={styles.attachedImagePreview} />
                  <TouchableOpacity style={styles.removeImageBtn} onPress={() => setNewMemoryImage(null)}>
                    <Trash2 size={16} color="#fff" />
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={styles.uploadImageBtn} onPress={handlePickMemoryImage}>
                  <Camera size={20} color={theme.accent} />
                  <Text style={styles.uploadImageBtnText}>Choose a Photo from Gallery</Text>
                </TouchableOpacity>
              )}

              {/* Secret Vault Toggle for Memory */}
              <TouchableOpacity
                style={[
                  styles.togglePill,
                  newMemoryIsVault && { borderColor: "#a855f7", backgroundColor: "rgba(168, 85, 247, 0.15)" },
                  { marginTop: 14 },
                ]}
                onPress={() => setNewMemoryIsVault((prev) => !prev)}
              >
                <Lock size={15} color={newMemoryIsVault ? "#a855f7" : theme.textMuted} />
                <Text style={[styles.togglePillText, newMemoryIsVault && { color: "#a855f7" }]}>
                  Keep in Secret Vault (Requires PIN/Biometrics)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveModalBtn, savingMemory && { opacity: 0.6 }]}
                onPress={handleSaveMemory}
                disabled={savingMemory}
              >
                {savingMemory ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveModalBtnText}>Save Memory</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ========================================================= */}
      {/* MODAL: EDIT MEMORY                                        */}
      {/* ========================================================= */}
      <Modal visible={editMemoryModalVisible} transparent animationType="slide" onRequestClose={() => setEditMemoryModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Memory ✏️</Text>
              <TouchableOpacity onPress={() => setEditMemoryModalVisible(false)}>
                <X size={20} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 18 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Memory Title</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. First Date, Beach Trip, Sweetest Message"
                placeholderTextColor={theme.textMuted}
                value={editMemoryTitle}
                onChangeText={setEditMemoryTitle}
              />

              <Text style={styles.inputLabel}>Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={theme.textMuted}
                value={editMemoryDate}
                onChangeText={setEditMemoryDate}
              />

              <Text style={styles.inputLabel}>📍 Place / Location Tag (Optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Sunset Pier, Central Park, Favorite Cafe"
                placeholderTextColor={theme.textMuted}
                value={editMemoryLocation}
                onChangeText={setEditMemoryLocation}
              />

              <Text style={styles.inputLabel}>🌟 Milestone Tag (Optional)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. First Date, Road Trip, Anniversary, Special Night"
                placeholderTextColor={theme.textMuted}
                value={editMemoryMilestone}
                onChangeText={setEditMemoryMilestone}
              />

              {/* Quick Milestone Chips */}
              <View style={styles.quickMilestonesRow}>
                {["First Met", "First Date", "First Trip", "Anniversary", "Special Night"].map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[
                      styles.quickMilestoneChip,
                      editMemoryMilestone === m && styles.quickMilestoneChipActive,
                    ]}
                    onPress={() => setEditMemoryMilestone(m)}
                  >
                    <Text
                      style={[
                        styles.quickMilestoneChipText,
                        editMemoryMilestone === m && styles.quickMilestoneChipTextActive,
                      ]}
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Caption / Memory Story</Text>
              <TextInput
                style={[styles.textInput, { height: 80, textAlignVertical: "top" }]}
                placeholder="What made this moment so special?"
                placeholderTextColor={theme.textMuted}
                multiline
                value={editMemoryCaption}
                onChangeText={setEditMemoryCaption}
              />

              {/* Secret Vault Toggle for Memory */}
              <TouchableOpacity
                style={[
                  styles.togglePill,
                  editMemoryIsVault && { borderColor: "#a855f7", backgroundColor: "rgba(168, 85, 247, 0.15)" },
                  { marginTop: 14 },
                ]}
                onPress={() => setEditMemoryIsVault((prev) => !prev)}
              >
                <Lock size={15} color={editMemoryIsVault ? "#a855f7" : theme.textMuted} />
                <Text style={[styles.togglePillText, editMemoryIsVault && { color: "#a855f7" }]}>
                  Keep in Secret Vault (Requires PIN/Biometrics)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveModalBtn, savingEditMemory && { opacity: 0.6 }]}
                onPress={handleSaveEditedMemory}
                disabled={savingEditMemory}
              >
                {savingEditMemory ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveModalBtnText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ========================================================= */}
      {/* MODAL: ADD / EDIT NOTE & CHECKLIST                        */}
      {/* ========================================================= */}
      <Modal visible={noteModalVisible} transparent animationType="slide" onRequestClose={() => setNoteModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingNote ? "Edit Note" : "Create Note"}</Text>
              <TouchableOpacity onPress={() => setNoteModalVisible(false)}>
                <X size={20} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ padding: 18 }} showsVerticalScrollIndicator={false}>
              {/* Note Type Selector */}
              <View style={styles.noteTypeSwitcher}>
                <TouchableOpacity
                  style={[styles.noteTypeBtn, noteType === "text" && styles.noteTypeBtnActive]}
                  onPress={() => setNoteType("text")}
                >
                  <FileText size={14} color={noteType === "text" ? "#fff" : theme.textMuted} />
                  <Text style={[styles.noteTypeBtnText, noteType === "text" && styles.noteTypeBtnTextActive]}>
                    Standard Note
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.noteTypeBtn, noteType === "checklist" && styles.noteTypeBtnActive]}
                  onPress={() => setNoteType("checklist")}
                >
                  <ListTodo size={14} color={noteType === "checklist" ? "#fff" : theme.textMuted} />
                  <Text style={[styles.noteTypeBtnText, noteType === "checklist" && styles.noteTypeBtnTextActive]}>
                    Checklist / Bucket List
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>Title</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Note or list title..."
                placeholderTextColor={theme.textMuted}
                value={noteTitle}
                onChangeText={setNoteTitle}
              />

              {noteType === "checklist" ? (
                <View style={{ marginBottom: 14 }}>
                  <Text style={styles.inputLabel}>Checklist Items</Text>
                  <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
                    <TextInput
                      style={[styles.textInput, { flex: 1, marginBottom: 0 }]}
                      placeholder="Add an item (e.g. Visit Paris, Buy gifts)..."
                      placeholderTextColor={theme.textMuted}
                      value={newChecklistText}
                      onChangeText={setNewChecklistText}
                      onSubmitEditing={handleAddChecklistItem}
                    />
                    <TouchableOpacity style={styles.addChecklistBtn} onPress={handleAddChecklistItem}>
                      <Plus size={18} color="#fff" />
                    </TouchableOpacity>
                  </View>

                  {checklistItems.map((it) => (
                    <View key={it.id} style={styles.checklistModalItemRow}>
                      <Circle size={15} color={theme.textMuted} />
                      <Text style={styles.checklistModalItemText} numberOfLines={1}>{it.text}</Text>
                      <TouchableOpacity onPress={() => handleRemoveChecklistItem(it.id)}>
                        <X size={16} color="#f43f5e" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : (
                <>
                  <Text style={styles.inputLabel}>Content</Text>
                  <TextInput
                    style={[styles.textInput, { height: 120, textAlignVertical: "top" }]}
                    placeholder="Write your note, thoughts, or shared secrets..."
                    placeholderTextColor={theme.textMuted}
                    multiline
                    value={noteContent}
                    onChangeText={setNoteContent}
                  />
                </>
              )}

              {/* Color Selector */}
              <Text style={styles.inputLabel}>Accent Color</Text>
              <View style={styles.colorRow}>
                {NOTE_COLORS.map(c => (
                  <TouchableOpacity
                    key={c}
                    style={[styles.colorCircle, { backgroundColor: c }, noteColor === c && styles.colorCircleSelected]}
                    onPress={() => setNoteColor(c)}
                  >
                    {noteColor === c && <Check size={14} color="#fff" />}
                  </TouchableOpacity>
                ))}
              </View>

              {/* Toggles */}
              <View style={styles.toggleRow}>
                <TouchableOpacity
                  style={[styles.togglePill, notePinned && styles.togglePillActive]}
                  onPress={() => setNotePinned(prev => !prev)}
                >
                  <Pin size={15} color={notePinned ? "#f59e0b" : theme.textMuted} />
                  <Text style={[styles.togglePillText, notePinned && { color: "#f59e0b" }]}>Pin to Top</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.togglePill, noteIsVault && { borderColor: "#a855f7", backgroundColor: "rgba(168, 85, 247, 0.15)" }]}
                  onPress={() => setNoteIsVault(prev => !prev)}
                >
                  <Lock size={15} color={noteIsVault ? "#a855f7" : theme.textMuted} />
                  <Text style={[styles.togglePillText, noteIsVault && { color: "#a855f7" }]}>Secret Vault Note</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.saveModalBtn, savingNote && { opacity: 0.6 }]}
                onPress={handleSaveNote}
                disabled={savingNote}
              >
                {savingNote ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.saveModalBtnText}>Save Note</Text>}
              </TouchableOpacity>

              {editingNote && (
                <TouchableOpacity
                  style={styles.deleteModalBtn}
                  onPress={() => handleDeleteNote(editingNote.id)}
                >
                  <Trash2 size={16} color="#f43f5e" style={{ marginRight: 6 }} />
                  <Text style={styles.deleteModalBtnText}>Delete Note</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ========================================================= */}
      {/* MODAL: VAULT FINGERPRINT & PIN UNLOCK                     */}
      {/* ========================================================= */}
      <VaultUnlockModal
        visible={vaultModalVisible}
        onClose={() => setVaultModalVisible(false)}
        onSuccess={() => setVaultUnlocked(true)}
      />

      {/* ========================================================= */}
      {/* MODAL: ADD GROUP MEMBER                                   */}
      {/* ========================================================= */}
      <Modal
        visible={addMemberModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAddMemberModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Members to Group</Text>
              <TouchableOpacity onPress={() => setAddMemberModalVisible(false)}>
                <X size={20} color={theme.text} />
              </TouchableOpacity>
            </View>

            <View style={{ padding: 18 }}>
              <View style={styles.searchBox}>
                <Search size={16} color={theme.textMuted} style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search by username..."
                  placeholderTextColor={theme.textMuted}
                  value={memberSearchQuery}
                  onChangeText={handleSearchUsers}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {searchingMembers && <ActivityIndicator size="small" color={theme.accent} />}
              </View>

              <ScrollView style={{ maxHeight: 300, marginTop: 12 }} showsVerticalScrollIndicator={false}>
                {memberSearchResults.length === 0 ? (
                  <View style={{ paddingVertical: 24, alignItems: "center" }}>
                    <Text style={{ color: theme.textMuted, fontSize: 13, fontFamily: "Josefin Sans", textAlign: "center" }}>
                      {memberSearchQuery.trim() ? "No users found" : "Type a username above to search for people to add."}
                    </Text>
                  </View>
                ) : (
                  memberSearchResults.map((u) => (
                    <View key={u.id} style={styles.searchUserRow}>
                      <Image
                        source={{
                          uri:
                            u.avatar_url ||
                            `https://ui-avatars.com/api/?name=${encodeURIComponent(
                              u.display_name || u.username
                            )}&background=5865F2&color=fff`,
                        }}
                        style={styles.searchUserAvatar}
                      />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.searchUserName} numberOfLines={1}>
                          {u.display_name || u.username}
                        </Text>
                        <Text style={styles.searchUserHandle}>@{u.username}</Text>
                      </View>
                      <TouchableOpacity
                        style={styles.addUserBtn}
                        onPress={() => handleAddMember(u)}
                        disabled={addingMemberId === u.id}
                        activeOpacity={0.8}
                      >
                        {addingMemberId === u.id ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <>
                            <UserPlus size={14} color="#fff" style={{ marginRight: 4 }} />
                            <Text style={styles.addUserBtnText}>Add</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          </View>
        </View>
      </Modal>

      {/* Group Settings & Customization Modal */}
      {isGroup && (
        <ChatSettingsModal
          visible={settingsModalVisible}
          onClose={() => setSettingsModalVisible(false)}
          chatId={chatId}
          userId={currentUserId}
          isGroup={true}
          onSettingsSaved={(newSettings: any) => {
            if (newSettings?.wallpaper_url) setWallpaperUrl(newSettings.wallpaper_url);
          }}
        />
      )}

      {/* Fullscreen Image Lightbox */}
      <ZoomableImageViewer
        visible={!!selectedViewerImage}
        imageUrl={selectedViewerImage}
        onClose={() => setSelectedViewerImage(null)}
      />
    </RNAnimated.View>
  );
}

// -------------------------------------------------------------
// STYLESHEET
// -------------------------------------------------------------
function createStyles(theme: any, isDesktop: boolean, isAmoled: boolean) {
  const isDark = theme.isDark ?? (theme.id !== "light" && theme.id !== "pink");
  const cardBg = isAmoled
    ? "rgba(14, 14, 18, 0.72)"
    : isDark
    ? "rgba(22, 26, 36, 0.65)"
    : "rgba(255, 255, 255, 0.72)";

  const borderCol = isAmoled
    ? "rgba(255, 255, 255, 0.10)"
    : isDark
    ? "rgba(255, 255, 255, 0.12)"
    : "rgba(0, 0, 0, 0.08)";

  return StyleSheet.create({
    screenContainer: {
      flex: 1,
      backgroundColor: isAmoled ? "#000000" : theme.background,
    },

    // -------------------------------------------------------------
    // OCEAN HERO BANNER & PARTNER PROFILE (Doctor UI Match)
    // -------------------------------------------------------------
    oceanHeroContainer: {
      width: "100%",
      maxWidth: isDesktop ? 680 : "100%",
      height: isDesktop ? 340 : 370,
      backgroundColor: "#000000",
      borderBottomLeftRadius: 24,
      borderBottomRightRadius: 24,
      paddingTop: Platform.OS === "web" ? 18 : 50,
      paddingBottom: 20,
      paddingHorizontal: 18,
      overflow: "hidden",
      position: "relative",
      justifyContent: "space-between",
    },
    heroBlurredBackdrop: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: "100%",
      height: "100%",
      opacity: 0.25,
      ...(Platform.OS === "web"
        ? ({
            filter: "blur(20px)",
            objectFit: "cover",
          } as any)
        : {}),
    },
    heroCoverImage: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: "100%",
      height: "100%",
      ...(Platform.OS === "web"
        ? ({
            objectFit: "cover",
            objectPosition: "center top",
          } as any)
        : {}),
    },
    heroGradientOverlay: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      height: 180,
      ...(Platform.OS === "web"
        ? ({
            background: "linear-gradient(to top, rgba(0, 0, 0, 0.88) 0%, rgba(0, 0, 0, 0.42) 45%, transparent 100%)",
          } as any)
        : {
            backgroundColor: "transparent",
          }),
    },
    heroTopNavBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      zIndex: 5,
    },
    heroCircleGlassBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "rgba(255, 255, 255, 0.12)",
      borderWidth: 1,
      borderColor: "rgba(255, 255, 255, 0.2)",
      alignItems: "center",
      justifyContent: "center",
      ...(Platform.OS === "web"
        ? ({
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            cursor: "pointer",
          } as any)
        : {}),
    },
    heroTopCenterPill: {
      width: 64,
      height: 6,
      borderRadius: 3,
      backgroundColor: "rgba(255, 255, 255, 0.25)",
    },
    heroSecretBadge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "rgba(244, 63, 94, 0.22)",
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: "rgba(244, 63, 94, 0.45)",
      zIndex: 5,
    },
    heroSecretBadgeText: {
      color: "#fbcfe8",
      fontSize: 10,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
      letterSpacing: 0.3,
    },
    heroBottomRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
      zIndex: 5,
      paddingHorizontal: 2,
    },
    heroNameCol: {
      flex: 1,
      paddingRight: 14,
    },
    heroBigTitle: {
      color: "#ffffff",
      fontSize: 24,
      fontWeight: "800",
      letterSpacing: -0.3,
      fontFamily: "Josefin Sans",
    },
    heroSubtitle: {
      color: "rgba(255, 255, 255, 0.85)",
      fontSize: 14,
      fontWeight: "500",
      marginTop: 3,
      fontFamily: "Josefin Sans",
    },
    heroCallActionRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    heroWhiteActionBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: "rgba(255, 255, 255, 0.16)",
      borderWidth: 1,
      borderColor: "rgba(255, 255, 255, 0.24)",
      alignItems: "center",
      justifyContent: "center",
      ...(Platform.OS === "web"
        ? ({
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
            cursor: "pointer",
          } as any)
        : {}),
    },

    // -------------------------------------------------------------
    // STATS BADGES CARD (Full Width Horizontal Row: Icon + Value/Label)
    // -------------------------------------------------------------
    statsCardContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      width: isDesktop ? 680 : "92%",
      marginTop: 14,
      marginBottom: 6,
      paddingVertical: 12,
      paddingHorizontal: 10,
      borderRadius: 16,
      borderWidth: 1,
      zIndex: 10,
    },
    statCol: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
    },
    statIconCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    statTextCol: {
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
    },
    statValueText: {
      fontSize: 14,
      fontWeight: "800",
      fontFamily: "Josefin Sans",
      ...(Platform.OS === "web" ? ({ whiteSpace: "nowrap" } as any) : {}),
    },
    statLabelText: {
      fontSize: 11,
      fontWeight: "600",
      fontFamily: "Josefin Sans",
      ...(Platform.OS === "web" ? ({ whiteSpace: "nowrap" } as any) : {}),
    },
    statDivider: {
      width: 1,
      height: 28,
    },

    // -------------------------------------------------------------
    // ACTION PILLS CONTAINER (Row 1: Uniform Segmented Cards)
    // -------------------------------------------------------------
    actionPillsContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      width: isDesktop ? 680 : "92%",
      marginTop: 8,
      marginBottom: 6,
      gap: 8,
    },
    actionPillBtn: {
      flex: 1,
      height: 40,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      borderRadius: 14,
      backgroundColor: isAmoled ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
      borderWidth: 1,
      borderColor: borderCol,
      paddingHorizontal: 4,
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
    },
    actionPillBtnActive: {
      backgroundColor: theme.accent || "#5865F2",
      borderColor: theme.accent || "#5865F2",
    },
    actionPillBtnActiveVault: {
      backgroundColor: theme.accent || "#5865F2",
      borderColor: theme.accent || "#5865F2",
    },
    actionPillText: {
      fontSize: 12,
      fontWeight: "600",
      color: theme.textMuted,
      fontFamily: "Josefin Sans",
      ...(Platform.OS === "web" ? ({ whiteSpace: "nowrap" } as any) : {}),
    },
    actionPillTextActive: {
      color: "#ffffff",
      fontWeight: "700",
    },
    filterChipScrollWrapper: {
      marginVertical: 10,
    },
    uploadDocBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 14,
      backgroundColor: "#0d5c66",
      marginBottom: 12,
      alignSelf: "flex-start",
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
    },
    uploadDocBtnText: {
      color: "#ffffff",
      fontSize: 13,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    mediaListCol: {
      flexDirection: "column",
      gap: 8,
      width: "100%",
    },
    mediaDocCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      borderRadius: 14,
      backgroundColor: isAmoled ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
      borderWidth: 1,
      borderColor: borderCol,
      width: "100%",
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
    },
    mediaDocIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    mediaDocName: {
      fontSize: 13,
      fontWeight: "700",
      color: isAmoled ? "#ffffff" : theme.text,
      fontFamily: "Josefin Sans",
    },
    mediaDocSub: {
      fontSize: 11,
      color: theme.textMuted,
      marginTop: 2,
      fontFamily: "Josefin Sans",
    },
    mediaLinkCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      borderRadius: 14,
      backgroundColor: isAmoled ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)",
      borderWidth: 1,
      borderColor: borderCol,
      width: "100%",
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
    },
    mediaLinkIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: "rgba(13,92,102,0.15)",
      alignItems: "center",
      justifyContent: "center",
    },
    mediaLinkDomain: {
      fontSize: 13,
      fontWeight: "700",
      color: "#0284c7",
      fontFamily: "Josefin Sans",
    },
    mediaLinkUrl: {
      fontSize: 11,
      color: theme.textMuted,
      marginTop: 2,
      fontFamily: "Josefin Sans",
    },
    topHeader: {
      paddingTop: Platform.OS === "ios" ? 54 : Platform.OS === "android" ? 44 : 20,
      paddingBottom: 14,
      paddingHorizontal: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderBottomColor: borderCol,
      backgroundColor: isAmoled
        ? "rgba(0, 0, 0, 0.75)"
        : isDark
        ? "rgba(16, 20, 28, 0.75)"
        : "rgba(255, 255, 255, 0.8)",
      backdropFilter: "blur(20px)",
      WebkitBackdropFilter: "blur(20px)",
      zIndex: 10,
    } as any,
    backButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderRadius: 14,
      backgroundColor: isAmoled ? "rgba(255,255,255,0.08)" : "rgba(255, 255, 255, 0.12)",
      borderWidth: 1,
      borderColor: borderCol,
    },
    backButtonText: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 13,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    topHeaderCenter: {
      flex: 1,
      alignItems: "center",
      marginHorizontal: 12,
    },
    topHeaderTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 16,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    scrollContent: {
      paddingBottom: 60,
      alignItems: "center",
    },
    heroCard: {
      width: isDesktop ? 680 : "92%",
      marginTop: 20,
      padding: 22,
      borderRadius: 24,
      backgroundColor: cardBg,
      borderWidth: 1,
      borderColor: borderCol,
      alignItems: "center",
      backdropFilter: "blur(28px)",
      WebkitBackdropFilter: "blur(28px)",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.25,
      shadowRadius: 16,
    } as any,
    heroAvatarContainer: {
      position: "relative",
      marginBottom: 12,
    },
    heroAvatar: {
      width: 96,
      height: 96,
      borderRadius: 48,
      borderWidth: 3,
      borderColor: theme.accent || "#5865F2",
    },
    secretAvatarBadge: {
      position: "absolute",
      bottom: -4,
      alignSelf: "center",
      backgroundColor: theme.accent || "#5865F2",
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 12,
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1.5,
      borderColor: "#ffffff",
    },
    secretAvatarBadgeText: {
      color: "#ffffff",
      fontSize: 10,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    heroDisplayName: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 22,
      fontWeight: "800",
      textAlign: "center",
      marginTop: 4,
      fontFamily: "Josefin Sans",
    },
    handleBadge: {
      marginTop: 4,
      backgroundColor: "rgba(88, 101, 242, 0.12)",
      paddingHorizontal: 10,
      paddingVertical: 2,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: "rgba(88, 101, 242, 0.25)",
    },
    heroHandle: {
      color: theme.accent || "#5865F2",
      fontSize: 13,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    heroBio: {
      color: theme.textMuted,
      fontSize: 13,
      textAlign: "center",
      marginTop: 8,
      paddingHorizontal: 20,
      lineHeight: 19,
      fontStyle: "italic",
      fontFamily: "Josefin Sans",
    },
    anniversaryPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 12,
      backgroundColor: "rgba(236, 72, 153, 0.12)",
      borderColor: "rgba(236, 72, 153, 0.3)",
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 16,
    },
    anniversaryPillText: {
      color: "#ec4899",
      fontSize: 12,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    tabBar: {
      flexDirection: "row",
      width: isDesktop ? 680 : "92%",
      backgroundColor: cardBg,
      borderRadius: 18,
      padding: 5,
      marginTop: 16,
      borderWidth: 1,
      borderColor: borderCol,
      gap: 6,
      backdropFilter: "blur(24px)",
      WebkitBackdropFilter: "blur(24px)",
    } as any,
    tabButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 10,
      borderRadius: 13,
      gap: 6,
    },
    tabButtonActiveMedia: {
      backgroundColor: theme.accent || "#5865F2",
      shadowColor: theme.accent || "#5865F2",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
    },
    tabButtonActiveMemories: {
      backgroundColor: "#ec4899",
      shadowColor: "#ec4899",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
    },
    tabButtonActiveNotes: {
      backgroundColor: "#3b82f6",
      shadowColor: "#3b82f6",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
    },
    tabButtonText: {
      color: theme.textMuted,
      fontSize: 13,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    tabButtonTextActive: {
      color: "#ffffff",
      fontWeight: "800",
      fontFamily: "Josefin Sans",
    },
    tabBadge: {
      backgroundColor: "rgba(255, 255, 255, 0.08)",
      paddingHorizontal: 7,
      paddingVertical: 1,
      borderRadius: 10,
    },
    tabBadgeActive: {
      backgroundColor: "rgba(255, 255, 255, 0.28)",
    },
    tabBadgeText: {
      color: theme.textMuted,
      fontSize: 11,
      fontWeight: "800",
      fontFamily: "Josefin Sans",
    },
    tabBadgeTextActive: {
      color: "#ffffff",
      fontFamily: "Josefin Sans",
    },
    tabContentContainer: {
      width: isDesktop ? 680 : "92%",
      marginTop: 18,
    },
    filterChipRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 16,
    },
    filterChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: cardBg,
      borderWidth: 1,
      borderColor: borderCol,
      backdropFilter: "blur(16px)",
      WebkitBackdropFilter: "blur(16px)",
    } as any,
    filterChipActive: {
      backgroundColor: theme.accent || "#5865F2",
      borderColor: theme.accent || "#5865F2",
    },
    filterChipText: {
      color: isAmoled ? "#a1a1aa" : theme.textMuted,
      fontSize: 13,
      fontWeight: "600",
      fontFamily: "Josefin Sans",
    },
    filterChipTextActive: {
      color: "#ffffff",
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    mediaGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      width: "100%",
      ...(Platform.OS === "web"
        ? ({
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 8,
          } as any)
        : {}),
    },
    mediaThumbCard: {
      width: Platform.OS === "web" ? "100%" : (isDesktop ? "31.8%" : "31%"),
      aspectRatio: 1,
      borderRadius: 12,
      overflow: "hidden",
      backgroundColor: isAmoled ? "#161618" : "#2a2b2f",
      borderWidth: 1,
      borderColor: borderCol,
    },
    mediaThumbImage: {
      width: "100%",
      height: "100%",
      resizeMode: "cover",
      ...(Platform.OS === "web" ? ({ objectFit: "cover" } as any) : {}),
    },
    mediaVideoCard: {
      width: Platform.OS === "web" ? "100%" : (isDesktop ? "31.8%" : "31%"),
      aspectRatio: 1,
      borderRadius: 12,
      backgroundColor: "#18181b",
      alignItems: "center",
      justifyContent: "center",
      padding: 10,
      borderWidth: 1,
      borderColor: borderCol,
    },
    mediaVideoText: {
      color: "#fff",
      fontSize: 12,
      fontWeight: "600",
      marginTop: 6,
      fontFamily: "Josefin Sans",
    },
    mediaAudioCard: {
      width: "100%",
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: cardBg,
      padding: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: borderCol,
      backdropFilter: "blur(16px)",
      WebkitBackdropFilter: "blur(16px)",
    } as any,
    audioPlayBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.accent || "#5865F2",
      alignItems: "center",
      justifyContent: "center",
    },
    mediaAudioTitle: {
      color: isAmoled ? "#fff" : theme.text,
      fontSize: 14,
      fontWeight: "600",
      fontFamily: "Josefin Sans",
    },
    mediaDateText: {
      color: theme.textMuted,
      fontSize: 11,
      marginTop: 2,
      fontFamily: "Josefin Sans",
    },
    emptyState: {
      paddingVertical: 50,
      alignItems: "center",
      justifyContent: "center",
    },
    emptyStateTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 16,
      fontWeight: "700",
      marginTop: 12,
      fontFamily: "Josefin Sans",
    },
    emptyStateSub: {
      color: theme.textMuted,
      fontSize: 13,
      textAlign: "center",
      marginTop: 6,
      maxWidth: 320,
      lineHeight: 18,
      fontFamily: "Josefin Sans",
    },
    anniversaryBanner: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: isAmoled ? "rgba(236, 72, 153, 0.12)" : "rgba(236, 72, 153, 0.08)",
      borderWidth: 1,
      borderColor: "rgba(236, 72, 153, 0.3)",
      borderRadius: 20,
      padding: 16,
      marginBottom: 20,
      backdropFilter: "blur(16px)",
      WebkitBackdropFilter: "blur(16px)",
    } as any,
    anniversaryIconCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: "rgba(236, 72, 153, 0.2)",
      alignItems: "center",
      justifyContent: "center",
    },
    anniversaryTitle: {
      color: "#ec4899",
      fontSize: 16,
      fontWeight: "800",
      fontFamily: "Josefin Sans",
    },
    anniversarySub: {
      color: theme.textMuted,
      fontSize: 13,
      marginTop: 2,
      fontFamily: "Josefin Sans",
    },
    sectionActionBar: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    sectionHeading: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 16,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    addPrimaryBtn: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.accent || "#5865F2",
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 12,
    },
    addPrimaryBtnText: {
      color: "#ffffff",
      fontSize: 13,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    memoriesTimeline: {
      gap: 16,
    },
    memoryCard: {
      backgroundColor: cardBg,
      borderRadius: 20,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: borderCol,
      backdropFilter: "blur(20px)",
      WebkitBackdropFilter: "blur(20px)",
    } as any,
    memoryCardImage: {
      width: "100%",
      height: 220,
      resizeMode: "cover",
    },
    memoryCardBody: {
      padding: 16,
    },
    memoryCardTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 16,
      fontWeight: "700",
      flex: 1,
      marginRight: 10,
      fontFamily: "Josefin Sans",
    },
    memoryCardCaption: {
      color: isAmoled ? "#e2e8f0" : theme.text,
      fontSize: 14,
      marginTop: 8,
      lineHeight: 20,
      fontFamily: "Josefin Sans",
    },
    memoryCardFooter: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 12,
    },
    memoryCardDate: {
      color: theme.textMuted,
      fontSize: 12,
      fontFamily: "Josefin Sans",
    },
    vaultActionBar: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    vaultToggleBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: cardBg,
      borderWidth: 1,
      borderColor: borderCol,
      backdropFilter: "blur(16px)",
      WebkitBackdropFilter: "blur(16px)",
    } as any,
    vaultToggleBtnActive: {
      borderColor: "rgba(16, 185, 129, 0.4)",
      backgroundColor: "rgba(16, 185, 129, 0.1)",
    },
    vaultToggleBtnText: {
      color: "#fbbf24",
      fontSize: 13,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    notesGrid: {
      flexDirection: isDesktop ? "row" : "column",
      flexWrap: "wrap",
      gap: 12,
    },
    noteCard: {
      width: isDesktop ? "48.8%" : "100%",
      backgroundColor: cardBg,
      borderRadius: 16,
      padding: 16,
      borderLeftWidth: 5,
      borderWidth: 1,
      borderColor: borderCol,
      backdropFilter: "blur(20px)",
      WebkitBackdropFilter: "blur(20px)",
    } as any,
    noteCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 8,
    },
    noteCardTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 15,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    noteCardContent: {
      color: theme.textMuted,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Josefin Sans",
    },
    noteCardDate: {
      color: theme.textMuted,
      fontSize: 11,
      marginTop: 12,
      fontFamily: "Josefin Sans",
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.75)",
      alignItems: "center",
      justifyContent: "center",
      padding: 16,
      backdropFilter: "blur(12px)",
      WebkitBackdropFilter: "blur(12px)",
    } as any,
    modalCard: {
      width: isDesktop ? 520 : "100%",
      maxHeight: "85%",
      backgroundColor: isAmoled ? "#121214" : theme.card,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: borderCol,
      overflow: "hidden",
      backdropFilter: "blur(28px)",
      WebkitBackdropFilter: "blur(28px)",
    } as any,
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: borderCol,
    },
    modalTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 17,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    inputLabel: {
      color: theme.textMuted,
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      marginTop: 12,
      marginBottom: 6,
      fontFamily: "Josefin Sans",
    },
    textInput: {
      backgroundColor: cardBg,
      borderWidth: 1,
      borderColor: borderCol,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 10,
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 14,
      fontFamily: "Josefin Sans",
    },
    attachedImagePreviewBox: {
      position: "relative",
      width: "100%",
      height: 180,
      borderRadius: 14,
      overflow: "hidden",
      marginTop: 4,
    },
    attachedImagePreview: {
      width: "100%",
      height: "100%",
      resizeMode: "cover",
    },
    removeImageBtn: {
      position: "absolute",
      top: 10,
      right: 10,
      backgroundColor: "rgba(244, 63, 94, 0.9)",
      padding: 8,
      borderRadius: 10,
    },
    uploadImageBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      paddingVertical: 18,
      borderRadius: 14,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: theme.accent || "#5865F2",
      backgroundColor: "rgba(88, 101, 242, 0.05)",
      marginTop: 4,
    },
    uploadImageBtnText: {
      color: theme.accent || "#5865F2",
      fontSize: 14,
      fontWeight: "600",
      fontFamily: "Josefin Sans",
    },
    colorRow: {
      flexDirection: "row",
      gap: 10,
      marginTop: 6,
    },
    colorCircle: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    colorCircleSelected: {
      borderWidth: 2,
      borderColor: "#ffffff",
    },
    toggleRow: {
      flexDirection: "row",
      gap: 12,
      marginTop: 16,
    },
    togglePill: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: borderCol,
      backgroundColor: cardBg,
    },
    togglePillActive: {
      borderColor: "#f59e0b",
      backgroundColor: "rgba(245, 158, 11, 0.1)",
    },
    togglePillText: {
      color: theme.textMuted,
      fontSize: 13,
      fontWeight: "600",
      fontFamily: "Josefin Sans",
    },
    saveModalBtn: {
      backgroundColor: theme.accent || "#5865F2",
      paddingVertical: 14,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 22,
    },
    saveModalBtnText: {
      color: "#ffffff",
      fontSize: 15,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    deleteModalBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 14,
      borderRadius: 16,
      marginTop: 10,
    },
    deleteModalBtnText: {
      color: "#f43f5e",
      fontSize: 14,
      fontWeight: "600",
      fontFamily: "Josefin Sans",
    },
    avatarCameraBadge: {
      position: "absolute",
      bottom: 0,
      right: 0,
      backgroundColor: theme.accent || "#5865F2",
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: isAmoled ? "#000000" : "#ffffff",
    },
    groupTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 4,
    },
    editNameBtn: {
      padding: 6,
      borderRadius: 8,
      backgroundColor: "rgba(255, 255, 255, 0.08)",
    },
    inlineEditNameRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 4,
      maxWidth: 320,
    },
    inlineEditInput: {
      flex: 1,
      backgroundColor: cardBg,
      borderWidth: 1,
      borderColor: theme.accent || "#5865F2",
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 6,
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 16,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    inlineEditConfirmBtn: {
      backgroundColor: "#10b981",
      padding: 8,
      borderRadius: 10,
    },
    inlineEditCancelBtn: {
      backgroundColor: "rgba(244, 63, 94, 0.8)",
      padding: 8,
      borderRadius: 10,
    },
    groupMemberCountSubtitle: {
      color: theme.textMuted,
      fontSize: 13,
      fontWeight: "600",
      marginTop: 4,
      fontFamily: "Josefin Sans",
    },
    tabButtonActiveNeutral: {
      backgroundColor: isAmoled ? "#27272a" : (isDark ? "#2a2d3d" : "#e2e8f0"),
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
    },
    memberListContainer: {
      gap: 10,
    },
    memberCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: cardBg,
      padding: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: borderCol,
      backdropFilter: "blur(18px)",
      WebkitBackdropFilter: "blur(18px)",
    } as any,
    memberAvatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
    },
    memberInfo: {
      flex: 1,
      marginLeft: 12,
    },
    memberName: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 14,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    memberUsername: {
      color: theme.textMuted,
      fontSize: 12,
      marginTop: 2,
      fontFamily: "Josefin Sans",
    },
    roleBadgeOwner: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "rgba(251, 191, 36, 0.16)",
      borderColor: "rgba(251, 191, 36, 0.35)",
      borderWidth: 1,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 10,
    },
    roleBadgeOwnerText: {
      color: "#fbbf24",
      fontSize: 10,
      fontWeight: "800",
      fontFamily: "Josefin Sans",
    },
    roleBadgeMember: {
      backgroundColor: "rgba(255, 255, 255, 0.08)",
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 10,
    },
    roleBadgeMemberText: {
      color: theme.textMuted,
      fontSize: 10,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    memberActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    memberActionBtn: {
      padding: 8,
      borderRadius: 10,
      backgroundColor: "rgba(255, 255, 255, 0.08)",
    },
    memberActionBtnDanger: {
      backgroundColor: "rgba(244, 63, 94, 0.12)",
    },
    settingsSectionCard: {
      backgroundColor: cardBg,
      borderRadius: 18,
      padding: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: borderCol,
      backdropFilter: "blur(20px)",
      WebkitBackdropFilter: "blur(20px)",
    } as any,
    settingsSectionTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 15,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
      marginBottom: 4,
    },
    settingsSectionSubtitle: {
      color: theme.textMuted,
      fontSize: 12,
      fontFamily: "Josefin Sans",
      marginBottom: 14,
    },
    settingsActionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: isAmoled ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.03)",
      padding: 12,
      borderRadius: 14,
    },
    settingsRowLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    settingsIconBox: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: theme.accent || "#5865F2",
      alignItems: "center",
      justifyContent: "center",
    },
    settingsRowTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 14,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    settingsRowSub: {
      color: theme.textMuted,
      fontSize: 11,
      fontFamily: "Josefin Sans",
      marginTop: 2,
    },
    infoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: borderCol,
    },
    infoLabel: {
      color: theme.textMuted,
      fontSize: 13,
      fontFamily: "Josefin Sans",
    },
    infoValue: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 13,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    dangerSectionCard: {
      borderColor: "rgba(244, 63, 94, 0.25)",
      backgroundColor: isAmoled ? "rgba(244, 63, 94, 0.06)" : "rgba(244, 63, 94, 0.04)",
    },
    dangerRowBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: "rgba(244, 63, 94, 0.4)",
      marginTop: 10,
      backgroundColor: "transparent",
    },
    dangerRowBtnSolid: {
      backgroundColor: "#f43f5e",
      borderColor: "#f43f5e",
    },
    dangerRowBtnText: {
      color: "#f43f5e",
      fontSize: 13,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    searchBox: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: cardBg,
      borderWidth: 1,
      borderColor: borderCol,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    searchInput: {
      flex: 1,
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 14,
      fontFamily: "Josefin Sans",
    },
    searchUserRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: borderCol,
    },
    searchUserAvatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
    },
    searchUserName: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 13,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    searchUserHandle: {
      color: theme.textMuted,
      fontSize: 11,
      fontFamily: "Josefin Sans",
    },
    addUserBtn: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.accent || "#5865F2",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 10,
    },
    addUserBtnText: {
      color: "#ffffff",
      fontSize: 12,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },

    // -------------------------------------------------------------
    // TOP HEADER PANIC & VAULT BUTTON
    // -------------------------------------------------------------
    topHeaderRight: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      minWidth: 68,
    },
    panicHeaderBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 12,
      backgroundColor: isAmoled ? "rgba(168, 85, 247, 0.12)" : "rgba(168, 85, 247, 0.08)",
      borderWidth: 1,
      borderColor: "rgba(168, 85, 247, 0.25)",
    },
    panicHeaderBtnUnlocked: {
      backgroundColor: isAmoled ? "rgba(244, 63, 94, 0.15)" : "rgba(244, 63, 94, 0.1)",
      borderColor: "rgba(244, 63, 94, 0.35)",
    },
    panicHeaderBtnText: {
      fontSize: 12,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },

    // -------------------------------------------------------------
    // ON THIS DAY TIME CAPSULE
    // -------------------------------------------------------------
    timeCapsuleHeroCard: {
      backgroundColor: isAmoled ? "rgba(236, 72, 153, 0.08)" : "rgba(236, 72, 153, 0.05)",
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: "rgba(236, 72, 153, 0.25)",
      marginBottom: 18,
    },
    timeCapsuleHeader: {
      marginBottom: 12,
    },
    timeCapsuleHeaderTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 15,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    timeCapsuleHeaderSub: {
      color: theme.textMuted,
      fontSize: 12,
      fontFamily: "Josefin Sans",
      marginTop: 2,
    },
    timeCapsuleScroll: {
      gap: 12,
    },
    timeCapsuleCard: {
      width: 140,
      backgroundColor: cardBg,
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: borderCol,
    },
    timeCapsuleImage: {
      width: 140,
      height: 100,
      resizeMode: "cover",
    },
    timeCapsuleImagePlaceholder: {
      width: 140,
      height: 100,
      backgroundColor: "rgba(236, 72, 153, 0.12)",
      alignItems: "center",
      justifyContent: "center",
    },
    timeCapsuleBadge: {
      position: "absolute",
      top: 6,
      left: 6,
      backgroundColor: "rgba(0, 0, 0, 0.65)",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    timeCapsuleBadgeText: {
      color: "#ec4899",
      fontSize: 10,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    timeCapsuleCardTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 12,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
      padding: 8,
    },

    // -------------------------------------------------------------
    // PRIVACY VEIL & VIEW SWITCHER
    // -------------------------------------------------------------
    veilToggleBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: cardBg,
      borderWidth: 1,
      borderColor: borderCol,
    },
    veilToggleBtnActive: {
      backgroundColor: "rgba(244, 63, 94, 0.15)",
      borderColor: "rgba(244, 63, 94, 0.4)",
    },
    veilToggleBtnText: {
      color: theme.textMuted,
      fontSize: 12,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    viewModeSwitcher: {
      flexDirection: "row",
      backgroundColor: isAmoled ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.04)",
      padding: 4,
      borderRadius: 14,
      marginBottom: 12,
      gap: 4,
    },
    viewModeBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 7,
      borderRadius: 10,
    },
    viewModeBtnActive: {
      backgroundColor: theme.accent || "#5865F2",
    },
    viewModeBtnText: {
      color: theme.textMuted,
      fontSize: 12,
      fontWeight: "600",
      fontFamily: "Josefin Sans",
    },
    viewModeBtnTextActive: {
      color: "#ffffff",
      fontWeight: "700",
    },

    // -------------------------------------------------------------
    // HOLD-TO-PEEK & TAGS
    // -------------------------------------------------------------
    holdToPeekVeil: {
      ...StyleSheet.absoluteFill,
      backgroundColor: "rgba(0, 0, 0, 0.45)",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
    },
    holdToPeekText: {
      color: "#ffffff",
      fontSize: 12,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    memoryTagsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
      marginBottom: 6,
    },
    vaultTagPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "rgba(168, 85, 247, 0.15)",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "rgba(168, 85, 247, 0.3)",
    },
    vaultTagPillText: {
      color: "#a855f7",
      fontSize: 10,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    locationTagPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "rgba(56, 189, 248, 0.15)",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "rgba(56, 189, 248, 0.3)",
    },
    locationTagPillText: {
      color: "#38bdf8",
      fontSize: 10,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    milestoneTagPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      backgroundColor: "rgba(245, 158, 11, 0.15)",
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "rgba(245, 158, 11, 0.3)",
    },
    milestoneTagPillText: {
      color: "#f59e0b",
      fontSize: 10,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },

    // -------------------------------------------------------------
    // PLACES & MAP VIEW
    // -------------------------------------------------------------
    placesContainer: {
      gap: 14,
    },
    placeCard: {
      backgroundColor: cardBg,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: borderCol,
    },
    placeCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 12,
    },
    placeIconCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: "rgba(56, 189, 248, 0.15)",
      alignItems: "center",
      justifyContent: "center",
    },
    placeCardTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 15,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    placeCardSub: {
      color: theme.textMuted,
      fontSize: 12,
      fontFamily: "Josefin Sans",
    },
    placeThumbnailsScroll: {
      gap: 10,
    },
    placeThumbBox: {
      width: 100,
      borderRadius: 12,
      overflow: "hidden",
      backgroundColor: isAmoled ? "#18181f" : "rgba(0,0,0,0.04)",
      borderWidth: 1,
      borderColor: borderCol,
    },
    placeThumbImg: {
      width: 100,
      height: 80,
      resizeMode: "cover",
    },
    placeThumbPlaceholder: {
      width: 100,
      height: 80,
      alignItems: "center",
      justifyContent: "center",
    },
    placeThumbTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 11,
      fontFamily: "Josefin Sans",
      padding: 5,
    },

    // -------------------------------------------------------------
    // ROADMAP & MILESTONES VIEW
    // -------------------------------------------------------------
    roadmapContainer: {
      position: "relative",
      paddingLeft: 22,
      gap: 18,
    },
    roadmapLine: {
      position: "absolute",
      top: 14,
      bottom: 14,
      left: 7,
      width: 2,
      backgroundColor: isAmoled ? "rgba(236, 72, 153, 0.4)" : "rgba(236, 72, 153, 0.3)",
      borderRadius: 1,
    },
    roadmapItemRow: {
      position: "relative",
      flexDirection: "row",
      alignItems: "flex-start",
    },
    roadmapNodeDot: {
      position: "absolute",
      left: -22,
      top: 14,
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: isAmoled ? "#000000" : theme.background,
      borderWidth: 2,
      borderColor: "#ec4899",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 2,
    },
    roadmapNodeInner: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: "#ec4899",
    },
    roadmapContentCard: {
      flex: 1,
      backgroundColor: cardBg,
      borderRadius: 18,
      padding: 14,
      borderWidth: 1,
      borderColor: borderCol,
      marginLeft: 6,
    },
    roadmapHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    roadmapBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: "rgba(236, 72, 153, 0.15)",
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
    },
    roadmapBadgeText: {
      color: "#ec4899",
      fontSize: 11,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    roadmapDateText: {
      color: theme.textMuted,
      fontSize: 11,
      fontFamily: "Josefin Sans",
    },
    roadmapImage: {
      width: "100%",
      height: 140,
      borderRadius: 12,
      marginBottom: 8,
      resizeMode: "cover",
    },
    roadmapTitle: {
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 14,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
      marginBottom: 4,
    },
    roadmapCaption: {
      color: theme.textMuted,
      fontSize: 12,
      lineHeight: 16,
      fontFamily: "Josefin Sans",
    },

    // -------------------------------------------------------------
    // QUICK MILESTONE CHIPS (MODAL)
    // -------------------------------------------------------------
    quickMilestonesRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
      marginTop: 6,
      marginBottom: 6,
    },
    quickMilestoneChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
      backgroundColor: isAmoled ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.04)",
      borderWidth: 1,
      borderColor: borderCol,
    },
    quickMilestoneChipActive: {
      backgroundColor: "rgba(245, 158, 11, 0.2)",
      borderColor: "#f59e0b",
    },
    quickMilestoneChipText: {
      color: theme.textMuted,
      fontSize: 11,
      fontWeight: "600",
      fontFamily: "Josefin Sans",
    },
    quickMilestoneChipTextActive: {
      color: "#f59e0b",
      fontWeight: "700",
    },

    // -------------------------------------------------------------
    // NOTE TYPE SWITCHER & CHECKLISTS
    // -------------------------------------------------------------
    noteTypeSwitcher: {
      flexDirection: "row",
      backgroundColor: isAmoled ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.04)",
      padding: 4,
      borderRadius: 14,
      marginBottom: 12,
      gap: 4,
    },
    noteTypeBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 8,
      borderRadius: 10,
    },
    noteTypeBtnActive: {
      backgroundColor: theme.accent || "#5865F2",
    },
    noteTypeBtnText: {
      color: theme.textMuted,
      fontSize: 12,
      fontWeight: "600",
      fontFamily: "Josefin Sans",
    },
    noteTypeBtnTextActive: {
      color: "#ffffff",
      fontWeight: "700",
    },
    addChecklistBtn: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: theme.accent || "#5865F2",
      alignItems: "center",
      justifyContent: "center",
    },
    checklistModalItemRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 10,
      backgroundColor: isAmoled ? "rgba(255, 255, 255, 0.04)" : "rgba(0, 0, 0, 0.02)",
      marginBottom: 6,
    },
    checklistModalItemText: {
      flex: 1,
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 13,
      fontFamily: "Josefin Sans",
    },
    checklistCardContent: {
      marginVertical: 4,
      gap: 6,
    },
    checklistRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 4,
    },
    checklistItemText: {
      flex: 1,
      color: isAmoled ? "#ffffff" : theme.text,
      fontSize: 13,
      fontFamily: "Josefin Sans",
    },
    checklistItemTextDone: {
      textDecorationLine: "line-through",
      color: theme.textMuted,
      opacity: 0.6,
    },
    checklistMoreText: {
      color: theme.textMuted,
      fontSize: 11,
      fontFamily: "Josefin Sans",
      fontStyle: "italic",
      marginTop: 2,
    },
    checklistProgressBox: {
      marginTop: 8,
      gap: 4,
    },
    checklistProgressBar: {
      height: 4,
      borderRadius: 2,
      backgroundColor: isAmoled ? "rgba(255, 255, 255, 0.1)" : "rgba(0, 0, 0, 0.08)",
      overflow: "hidden",
    },
    checklistProgressFill: {
      height: "100%",
      backgroundColor: "#10b981",
      borderRadius: 2,
    },
    checklistProgressText: {
      color: theme.textMuted,
      fontSize: 10,
      fontWeight: "600",
      fontFamily: "Josefin Sans",
    },

    // Locked Memories Gate & Security Setting
    lockedVaultGateCard: {
      padding: 36,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: isAmoled ? "#121216" : cardBg,
      borderWidth: 1,
      borderColor: "rgba(168, 85, 247, 0.25)",
      marginVertical: 18,
    },
    lockedVaultGateIconCircle: {
      width: 76,
      height: 76,
      borderRadius: 38,
      backgroundColor: "rgba(168, 85, 247, 0.15)",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
      borderWidth: 1,
      borderColor: "rgba(168, 85, 247, 0.3)",
    },
    lockedVaultGateTitle: {
      fontSize: 20,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
      marginBottom: 8,
      textAlign: "center",
    },
    lockedVaultGateSub: {
      fontSize: 13,
      fontFamily: "Josefin Sans",
      textAlign: "center",
      color: theme.textMuted,
      lineHeight: 20,
      maxWidth: 320,
      marginBottom: 24,
    },
    lockedVaultGateBtn: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#a855f7",
      paddingHorizontal: 22,
      paddingVertical: 13,
      borderRadius: 14,
      shadowColor: "#a855f7",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
      elevation: 4,
    },
    lockedVaultGateBtnText: {
      color: "#ffffff",
      fontSize: 14,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    memoriesSecuritySettingCard: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 14,
      borderRadius: 18,
      borderWidth: 1,
      marginBottom: 16,
    },
    memoriesSecurityIconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
    },
    memoriesSecurityTitle: {
      fontSize: 14,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
    memoriesSecuritySub: {
      fontSize: 12,
      fontFamily: "Josefin Sans",
      marginTop: 2,
    },
    memoriesProtectedBadge: {
      backgroundColor: "rgba(168, 85, 247, 0.2)",
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: "rgba(168, 85, 247, 0.4)",
    },
    memoriesProtectedBadgeText: {
      fontSize: 9,
      fontWeight: "800",
      color: "#a855f7",
      letterSpacing: 0.5,
    },
    memoriesQuickLockBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: "rgba(244, 63, 94, 0.12)",
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: "rgba(244, 63, 94, 0.3)",
    },
    memoriesQuickLockBtnText: {
      color: "#f43f5e",
      fontSize: 12,
      fontWeight: "700",
      fontFamily: "Josefin Sans",
    },
  });
}
