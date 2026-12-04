import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import * as BackgroundFetch from "expo-background-fetch";
import * as TaskManager from "expo-task-manager";
import { supabase } from "./supabase";
import { addMessageToLocalCache, updateChatInCachedList } from "./chatCache";

export const BG_SYNC_TASK = "ALATEXT_BACKGROUND_SYNC_TASK";
const BG_USER_KEY = "@alatext_bg_user_id";
const BG_LAST_TS_KEY = "@alatext_bg_last_sync_ts";

if (Platform.OS !== "web") {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  } catch (e) {
    console.warn("[nativeBackgroundSync] setNotificationHandler error:", e);
  }
}

function formatPreviewText(type: string, content: string): string {
  if (type === "image") return "Photo";
  if (type === "video") return "Video";
  if (type === "audio" || type === "voice") return "Voice message";
  if (type === "sticker") return "Sticker";
  if (type === "document" || type === "file") return "Document";
  return content || "New message";
}

export async function triggerLocalMessageNotification(params: {
  chatId: string;
  senderName: string;
  body: string;
  type?: string;
}) {
  if (Platform.OS === "web") return;
  try {
    const preview = formatPreviewText(params.type || "text", params.body);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: params.senderName || "AlaThing",
        body: preview,
        sound: "default",
        data: { chat_id: params.chatId, url: `/chat?id=${params.chatId}` },
      },
      trigger: null,
    });
  } catch (e) {
    console.warn("[nativeBackgroundSync] scheduleNotificationAsync error:", e);
  }
}

export async function syncMissedMessagesInBackground(userId?: string): Promise<number> {
  try {
    const uid = userId || (await AsyncStorage.getItem(BG_USER_KEY));
    if (!uid) return 0;

    const lastTsStr = await AsyncStorage.getItem(BG_LAST_TS_KEY);
    const lastTs = lastTsStr ? Number(lastTsStr) : Date.now() - 10 * 60 * 1000;
    const sinceIso = new Date(Math.max(0, lastTs)).toISOString();

    const { data: participations, error: partErr } = await supabase
      .from("chat_participants")
      .select("chat_id")
      .eq("user_id", uid);

    if (partErr || !participations || participations.length === 0) return 0;

    const chatIds = participations.map((p: any) => p.chat_id).filter(Boolean);
    if (chatIds.length === 0) return 0;

    const { data: newMsgs, error: msgErr } = await supabase
      .from("messages")
      .select("id, chat_id, content, type, created_at, sender_id, profiles(username)")
      .in("chat_id", chatIds)
      .neq("sender_id", uid)
      .gt("created_at", sinceIso)
      .order("created_at", { ascending: true })
      .limit(20);

    if (msgErr || !newMsgs || newMsgs.length === 0) return 0;

    let newestTs = lastTs;
    let count = 0;

    for (const m of newMsgs) {
      if (m.type === "wallpaper_deck" || m.type === "chat_avatar" || m.type === "alert" || m.type === "deleted") {
        continue;
      }
      const ts = new Date(m.created_at).getTime();
      if (ts > newestTs) newestTs = ts;

      const senderName = (m.profiles as any)?.username || "New message";
      const preview = formatPreviewText(m.type || "text", m.content || "");

      addMessageToLocalCache(m.chat_id, {
        id: m.id,
        text: m.content,
        content: m.content,
        type: m.type || "text",
        sender: senderName,
        sender_id: m.sender_id,
        isMe: false,
        created_at: m.created_at,
        created_at_ts: ts,
        time: new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });

      updateChatInCachedList(uid, m.chat_id, preview, ts, true);

      await triggerLocalMessageNotification({
        chatId: m.chat_id,
        senderName,
        body: m.content || "",
        type: m.type || "text",
      });
      count++;
    }

    await AsyncStorage.setItem(BG_LAST_TS_KEY, String(newestTs));
    return count;
  } catch (e) {
    console.warn("[nativeBackgroundSync] syncMissedMessagesInBackground error:", e);
    return 0;
  }
}

if (Platform.OS !== "web") {
  try {
    if (!TaskManager.isTaskDefined(BG_SYNC_TASK)) {
      TaskManager.defineTask(BG_SYNC_TASK, async () => {
        try {
          const synced = await syncMissedMessagesInBackground();
          return synced > 0
            ? BackgroundFetch.BackgroundFetchResult.NewData
            : BackgroundFetch.BackgroundFetchResult.NoData;
        } catch (e) {
          return BackgroundFetch.BackgroundFetchResult.Failed;
        }
      });
    }
  } catch (e) {
    console.warn("[nativeBackgroundSync] defineTask error:", e);
  }
}

export async function registerNativeNotificationsAndBackgroundSync(userId: string) {
  if (Platform.OS === "web" || !userId) return;

  try {
    await AsyncStorage.setItem(BG_USER_KEY, userId);
    const existingTs = await AsyncStorage.getItem(BG_LAST_TS_KEY);
    if (!existingTs) {
      await AsyncStorage.setItem(BG_LAST_TS_KEY, String(Date.now()));
    }

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("messages", {
        name: "Messages",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#5865F2",
        sound: "default",
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.log("[nativeBackgroundSync] Notification permission not granted");
    }

    try {
      const isRegistered = await TaskManager.isTaskRegisteredAsync(BG_SYNC_TASK);
      if (!isRegistered) {
        await BackgroundFetch.registerTaskAsync(BG_SYNC_TASK, {
          minimumInterval: 60 * 15, // 15 minutes (Android WorkManager minimum)
          stopOnTerminate: false,
          startOnBoot: true,
        });
      }
    } catch (bgErr) {
      console.warn("[nativeBackgroundSync] BackgroundFetch register error:", bgErr);
    }
  } catch (e) {
    console.warn("[nativeBackgroundSync] register error:", e);
  }
}
