import AsyncStorage from "@react-native-async-storage/async-storage";
import { NativeModules } from "react-native";
import { supabase } from "../lib/supabase";

export interface SyncedBatteryInfo {
  level: number;
  charging: boolean;
  timestamp: number;
}

const BATTERY_MAX_AGE_MS = 12 * 60 * 60 * 1000; // 12 hours max cache validity
const BATTERY_CLOUD_THROTTLE_MS = 60 * 1000; // avoid redundant cloud writes
const ALERT_COOLDOWN_MS = 20 * 60 * 1000; // 20 min before re-alerting at same/higher bracket

interface AlertRecord {
  threshold: number;
  at: number;
}

const lastCloudSyncMap: Record<string, { level: number; charging: boolean; at: number }> = {};
const alertMemoryCache: Record<string, AlertRecord> = {};

/**
 * Reads the current device battery via NativeModules.AlaBattery or Web Battery API.
 */
export async function readCurrentDeviceBattery(): Promise<{ level: number; charging: boolean } | null> {
  try {
    if (NativeModules.AlaBattery?.getBatteryLevel) {
      const lvl = await NativeModules.AlaBattery.getBatteryLevel();
      let charging = false;
      if (NativeModules.AlaBattery?.isCharging) {
        try {
          charging = Boolean(await NativeModules.AlaBattery.isCharging());
        } catch {}
      }
      if (typeof lvl === "number" && lvl >= 0) {
        return { level: Math.max(0, Math.min(100, Math.round(lvl))), charging };
      }
    }
    if (typeof navigator !== "undefined" && "getBattery" in navigator) {
      const b = await (navigator as any).getBattery();
      if (b && typeof b.level === "number") {
        return {
          level: Math.max(0, Math.min(100, Math.round(b.level * 100))),
          charging: Boolean(b.charging),
        };
      }
    }
  } catch {}
  return null;
}

/**
 * Syncs current user's battery percentage & charging status to Supabase app_settings
 * so their partner can read it even when not in the chat screen simultaneously.
 */
export async function syncBatteryToCloud(
  userId: string,
  info: { level: number; charging?: boolean },
  force = false
): Promise<void> {
  if (!userId || typeof info?.level !== "number" || info.level < 0 || info.level > 100) return;
  const level = Math.round(info.level);
  const charging = Boolean(info.charging);
  const now = Date.now();
  const prev = lastCloudSyncMap[userId];
  if (
    !force &&
    prev &&
    prev.level === level &&
    prev.charging === charging &&
    now - prev.at < BATTERY_CLOUD_THROTTLE_MS
  ) {
    return;
  }
  lastCloudSyncMap[userId] = { level, charging, at: now };

  try {
    await supabase.from("app_settings").upsert({
      key: `battery_user_${userId}`,
      value: {
        user_id: userId,
        level,
        charging,
        timestamp: now,
      },
      updated_at: new Date().toISOString(),
    });
  } catch {}
}

/**
 * Fetches partner's last known battery level from Supabase app_settings.
 */
export async function fetchPartnerBatteryFromCloud(partnerId: string): Promise<SyncedBatteryInfo | null> {
  if (!partnerId) return null;
  try {
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", `battery_user_${partnerId}`)
      .maybeSingle();

    if (error || !data?.value) return null;
    const val = data.value;
    if (typeof val.level !== "number") return null;
    const ts = typeof val.timestamp === "number" ? val.timestamp : 0;
    if (ts > 0 && Date.now() - ts > BATTERY_MAX_AGE_MS) return null;
    return {
      level: Math.max(0, Math.min(100, Math.round(val.level))),
      charging: Boolean(val.charging),
      timestamp: ts || Date.now(),
    };
  } catch {
    return null;
  }
}

export async function getStoredPartnerBattery(chatId: string): Promise<SyncedBatteryInfo | null> {
  if (!chatId) return null;
  try {
    const raw = await AsyncStorage.getItem(`@couple_partner_battery_${chatId}`);
    if (!raw) return null;
    const parsed: SyncedBatteryInfo = JSON.parse(raw);
    if (!parsed || typeof parsed.level !== "number") return null;
    if (parsed.timestamp && Date.now() - parsed.timestamp > BATTERY_MAX_AGE_MS) {
      await AsyncStorage.removeItem(`@couple_partner_battery_${chatId}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function saveStoredPartnerBattery(chatId: string, info: SyncedBatteryInfo): Promise<void> {
  if (!chatId || typeof info?.level !== "number") return;
  try {
    await AsyncStorage.setItem(`@couple_partner_battery_${chatId}`, JSON.stringify(info));
  } catch {}
}

async function getAlertRecord(alertKey: string): Promise<AlertRecord | null> {
  if (alertMemoryCache[alertKey]) return alertMemoryCache[alertKey];
  try {
    const raw = await AsyncStorage.getItem(`@ala_battery_alert_v2_${alertKey}`);
    if (!raw) return null;
    const parsed: AlertRecord = JSON.parse(raw);
    if (parsed && typeof parsed.threshold === "number" && typeof parsed.at === "number") {
      alertMemoryCache[alertKey] = parsed;
      return parsed;
    }
  } catch {}
  return null;
}

async function saveAlertRecord(alertKey: string, record: AlertRecord): Promise<void> {
  alertMemoryCache[alertKey] = record;
  try {
    await AsyncStorage.setItem(`@ala_battery_alert_v2_${alertKey}`, JSON.stringify(record));
  } catch {}
}

/**
 * Evaluates low/critical battery thresholds (`[5, 10, 20]`) with persistent cooldown & hysteresis,
 * preventing repeated alerts when navigating back and returning to the chat.
 * Returns the severity ("low" | "critical") if an alert should display right now, else null.
 */
export async function consumeBatteryAlertIfDue(
  alertKey: string,
  levelRaw: number,
  charging?: boolean
): Promise<"low" | "critical" | null> {
  const level = Math.max(0, Math.min(100, Math.round(levelRaw)));
  const existing = await getAlertRecord(alertKey);
  const now = Date.now();

  // If plugged in / charging and recovered above 25%, reset stored alert gate
  if (charging) {
    if (level > 25 && existing && existing.threshold < 100) {
      await saveAlertRecord(alertKey, { threshold: 100, at: now });
    }
    return null;
  }

  // Recovered cleanly past hysteresis buffer (+5%) while unplugged
  let activeThreshold = existing?.threshold ?? 100;
  if (existing && level > existing.threshold + 5) {
    activeThreshold = level > 25 ? 100 : level > 15 ? 20 : level > 10 ? 10 : existing.threshold;
    if (activeThreshold !== existing.threshold) {
      await saveAlertRecord(alertKey, { threshold: activeThreshold, at: existing.at });
    }
  }

  const crossed = [5, 10, 20].find((t) => level <= t);
  if (crossed === undefined) return null;

  const sameOrHigherCooldownActive =
    existing &&
    crossed >= activeThreshold &&
    now - existing.at < ALERT_COOLDOWN_MS;

  if (sameOrHigherCooldownActive) {
    return null;
  }

  // Record synchronously + persist immediately so re-mounts cannot double-fire
  await saveAlertRecord(alertKey, { threshold: crossed, at: now });
  return crossed <= 10 ? "critical" : "low";
}
