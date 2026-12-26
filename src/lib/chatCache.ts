import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

// In-memory synchronous caches for instant 0ms access
const messageCache = new Map<string, any[]>();
let chatsListCache: any[] | null = null;
const settingsCache = new Map<string, any>();

function getWebStorage(key: string): string | null {
  if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return null;
}

function setWebStorage(key: string, value: string): void {
  if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(key, value);
    } catch {}
  }
}

/**
 * Returns cached messages synchronously if available (0ms delay on initial useState)
 */
export function getInitialCachedMessages(chatId: string): any[] {
  if (!chatId) return [];
  if (messageCache.has(chatId)) {
    return messageCache.get(chatId)!;
  }
  const raw = getWebStorage(`chat_${chatId}_messages`);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        messageCache.set(chatId, parsed);
        return parsed;
      }
    } catch {}
  }
  return [];
}

/**
 * Returns cached chats list synchronously if available
 */
export function getInitialCachedChats(userId?: string): any[] {
  if (chatsListCache && chatsListCache.length > 0) {
    return chatsListCache;
  }
  if (!userId) return [];
  const raw = getWebStorage(`user_${userId}_chats`);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        chatsListCache = parsed;
        return parsed;
      }
    } catch {}
  }
  return [];
}

/**
 * Asynchronously hydrates in-memory cache from AsyncStorage (cross-platform)
 */
export async function prewarmChatCache(chatId: string): Promise<any[]> {
  if (!chatId) return [];
  try {
    const raw = await AsyncStorage.getItem(`chat_${chatId}_messages`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        messageCache.set(chatId, parsed);
        setWebStorage(`chat_${chatId}_messages`, raw);
        return parsed;
      }
    }
  } catch (e) {
    console.error("prewarmChatCache error:", e);
  }
  return messageCache.get(chatId) || [];
}

/**
 * Saves messages into in-memory cache, web localStorage, and AsyncStorage
 */
export function saveCachedMessages(chatId: string, messages: any[]): void {
  if (!chatId || !Array.isArray(messages)) return;
  messageCache.set(chatId, messages);
  const subset = messages.slice(0, 50);
  try {
    const json = JSON.stringify(subset);
    setWebStorage(`chat_${chatId}_messages`, json);
    AsyncStorage.setItem(`chat_${chatId}_messages`, json).catch(() => {});
  } catch (e) {
    console.error("saveCachedMessages error:", e);
  }
}

/**
 * Appends or prepends a single message into the local cache in the background
 */
export function addMessageToLocalCache(chatId: string, newMsg: any): void {
  if (!chatId || !newMsg) return;
  const current = messageCache.get(chatId) || getInitialCachedMessages(chatId);
  const exists = current.some((m) => m.id === newMsg.id || (m.client_id && m.client_id === newMsg.client_id));
  if (!exists) {
    const updated = [newMsg, ...current];
    saveCachedMessages(chatId, updated);
  }
}

/**
 * Pre-warms chats list cache from AsyncStorage
 */
export async function prewarmChatsListCache(userId: string): Promise<any[]> {
  if (!userId) return chatsListCache || [];
  try {
    const raw = await AsyncStorage.getItem(`user_${userId}_chats`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        chatsListCache = parsed;
        setWebStorage(`user_${userId}_chats`, raw);
        return parsed;
      }
    }
  } catch (e) {
    console.error("prewarmChatsListCache error:", e);
  }
  return chatsListCache || [];
}

/**
 * Saves chats list into in-memory cache and persistence
 */
export function saveCachedChats(userId: string, chats: any[]): void {
  if (!userId || !Array.isArray(chats)) return;
  chatsListCache = chats;
  try {
    const json = JSON.stringify(chats);
    setWebStorage(`user_${userId}_chats`, json);
    AsyncStorage.setItem(`user_${userId}_chats`, json).catch(() => {});
  } catch (e) {
    console.error("saveCachedChats error:", e);
  }
}

/**
 * Updates a single chat entry's preview, timestamp, and unread count in the cached chats list
 */
export function updateChatInCachedList(
  userId: string,
  chatId: string,
  lastMsgText: string,
  timestamp: number,
  bumpUnread = false,
  isMe?: boolean
): any[] {
  if (!userId || !chatId) return chatsListCache || [];
  const list = chatsListCache || getInitialCachedChats(userId);
  const index = list.findIndex((c) => c.id === chatId);
  const nextIsMe = isMe !== undefined ? isMe : !bumpUnread;
  let updatedList: any[];

  if (index >= 0) {
    const existing = list[index];
    const ts = timestamp || Date.now();
    const timeStr = new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const nextUnread = bumpUnread ? ((existing.unread ?? existing.unreadCount ?? 0) + 1) : (existing.unread ?? existing.unreadCount ?? 0);
    const updatedChat = {
      ...existing,
      lastMessage: lastMsgText || existing.lastMessage,
      time: timeStr,
      timestamp: ts,
      unread: nextUnread,
      unreadCount: nextUnread,
      isMe: nextIsMe,
      isRead: nextIsMe ? false : existing.isRead,
    };
    // Move to top
    updatedList = [updatedChat, ...list.slice(0, index), ...list.slice(index + 1)];
  } else {
    updatedList = list;
  }

  saveCachedChats(userId, updatedList);
  return updatedList;
}

/**
 * Clears unread count for a single chat in the cached chats list and AsyncStorage
 */
export async function clearChatUnreadInCache(userId: string, chatId: string): Promise<void> {
  if (!userId || !chatId) return;
  const cacheKey = `user_${userId}_chats`;
  try {
    let list = chatsListCache || getInitialCachedChats(userId);
    if (!list || list.length === 0) {
      const raw = await AsyncStorage.getItem(cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) list = parsed;
      }
    }
    if (!Array.isArray(list) || list.length === 0) return;
    const updated = list.map((c) =>
      c.id === chatId ? { ...c, unread: 0, unreadCount: 0 } : c
    );
    chatsListCache = updated;
    const json = JSON.stringify(updated);
    setWebStorage(cacheKey, json);
    await AsyncStorage.setItem(cacheKey, json);
  } catch (e) {
    console.error("clearChatUnreadInCache error:", e);
  }
}

/**
 * Reads any background push messages persisted by the Service Worker in IndexedDB,
 * merges them into local message/chat caches for offline availability, and clears IDB.
 */
export async function syncPendingPushMessagesFromIDB(userId?: string): Promise<number> {
  if (Platform.OS !== "web" || typeof window === "undefined" || typeof indexedDB === "undefined") {
    return 0;
  }

  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("alatext_bg_db", 1);
      req.onupgradeneeded = (event: any) => {
        const database = event.target.result as IDBDatabase;
        if (!database.objectStoreNames.contains("pending_push_messages")) {
          database.createObjectStore("pending_push_messages", { keyPath: "id" });
        }
      };
      req.onsuccess = (event: any) => resolve(event.target.result);
      req.onerror = (event: any) => reject(event.target.error);
    });

    const records = await new Promise<any[]>((resolve, reject) => {
      const tx = db.transaction("pending_push_messages", "readonly");
      const store = tx.objectStore("pending_push_messages");
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => resolve(getAllReq.result || []);
      getAllReq.onerror = () => reject(getAllReq.error);
    });

    if (records.length === 0) {
      db.close();
      return 0;
    }

    records.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

    for (const rec of records) {
      if (!rec || !rec.chat_id) continue;
      const ts = rec.timestamp || (rec.created_at ? new Date(rec.created_at).getTime() : Date.now());
      const msgObj = {
        id: rec.id,
        sender: rec.sender_name || "Partner",
        sender_id: rec.sender_id || "",
        text: rec.content || "",
        content: rec.content || "",
        type: rec.type || "text",
        created_at: rec.created_at || new Date(ts).toISOString(),
        created_at_ts: ts,
        time: new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        avatar: null,
        isMe: userId ? rec.sender_id === userId : false,
      };
      addMessageToLocalCache(rec.chat_id, msgObj);

      if (userId) {
        const preview =
          rec.type === "image"
            ? "📷 Photo"
            : rec.type === "video"
            ? "🎥 Video"
            : rec.type === "audio" || rec.type === "voice"
            ? "🎤 Voice message"
            : rec.type === "sticker"
            ? "🎭 Sticker"
            : rec.content || "New message";
        updateChatInCachedList(userId, rec.chat_id, preview, ts, !msgObj.isMe);
      }
    }

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("pending_push_messages", "readwrite");
      const store = tx.objectStore("pending_push_messages");
      store.clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    db.close();
    return records.length;
  } catch (e) {
    console.warn("syncPendingPushMessagesFromIDB error:", e);
    return 0;
  }
}
