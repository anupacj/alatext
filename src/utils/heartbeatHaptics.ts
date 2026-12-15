import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

/**
 * Triggers a realistic 3-cycle "lub-dub" human heartbeat haptic (~75 BPM / 800ms per beat)
 * Web uses crisp LRA micro-pulses (22ms lub -> 110ms gap -> 15ms dub -> 650ms rest)
 * Native uses discrete Taptic/LRA impacts (Medium lub -> 110ms -> Light dub)
 */
export async function triggerHeartbeatHaptic(): Promise<void> {
  // Web vibration API (micro-pulses avoid continuous ERM-style buzzing)
  if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.vibrate) {
    try {
      navigator.vibrate([
        22, 110, 15, // Cycle 1
        650,
        22, 110, 15, // Cycle 2
        650,
        22, 110, 15, // Cycle 3
      ]);
    } catch {}
  }

  // Native iOS / Android haptic engine
  try {
    const playOneCycle = async () => {
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setTimeout(async () => {
          try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          } catch {}
        }, 110);
      } catch {}
    };

    // Cycle 1
    playOneCycle();
    // Cycle 2
    setTimeout(playOneCycle, 800);
    // Cycle 3
    setTimeout(playOneCycle, 1600);
  } catch {}
}
