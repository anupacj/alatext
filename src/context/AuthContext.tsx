import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { supabase } from '../lib/supabase';
import { Session } from '@supabase/supabase-js';
import { useRouter, useSegments } from 'expo-router';
import { readCurrentDeviceBattery, syncBatteryToCloud } from '../utils/batterySync';

type AuthContextType = {
  session: Session | null;
  user: any | null;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextType>({ session: null, user: null, signOut: () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initialized, setInitialized] = useState(false);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const checkBan = async (uid: string) => {
      const { data } = await supabase.from('profiles').select('is_banned').eq('id', uid).single();
      if (data?.is_banned) {
        if (typeof alert !== "undefined") {
          alert("Your account has been suspended by an administrator.");
        }
        supabase.auth.signOut();
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setInitialized(true);
      if (session?.user) {
        supabase.from('profiles').update({ updated_at: new Date().toISOString() }).eq('id', session.user.id).then();
        checkBan(session.user.id);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session?.user) {
        checkBan(session.user.id);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    
    let lastHeartbeatMs = 0;
    const isForeground = () => {
      if (AppState.currentState && AppState.currentState !== 'active') return false;
      if (Platform.OS === 'web' && typeof document !== 'undefined' && document.visibilityState !== 'visible') return false;
      return true;
    };
    const sendHeartbeat = (force = false) => {
      if (!force && !isForeground()) return;
      const now = Date.now();
      if (!force && now - lastHeartbeatMs < 5000) return;
      lastHeartbeatMs = now;
      supabase.from('profiles').update({ updated_at: new Date(now).toISOString() }).eq('id', session.user.id).then();
    };

    // Immediate heartbeat on session start + every 25s while foregrounded
    sendHeartbeat(true);
    const heartbeat = setInterval(() => sendHeartbeat(false), 25 * 1000);
    const onForegroundHeartbeat = () => {
      if (isForeground()) sendHeartbeat(false);
    };
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') sendHeartbeat(false);
    });
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('focus', onForegroundHeartbeat);
      window.addEventListener('online', onForegroundHeartbeat);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onForegroundHeartbeat);
      }
    }

    // Sync device battery to cloud so partner can read it even when on different screens
    let batteryActive = true;
    let batteryMgr: any = null;
    const syncMyBat = async (force = false) => {
      if (!batteryActive) return;
      const bat = await readCurrentDeviceBattery();
      if (bat && batteryActive) {
        syncBatteryToCloud(session.user.id, bat, force);
      }
    };
    const onBatChange = () => {
      if (!batteryActive || !batteryMgr) return;
      syncBatteryToCloud(
        session.user.id,
        { level: Math.round(batteryMgr.level * 100), charging: Boolean(batteryMgr.charging) },
        true
      );
    };
    if (typeof navigator !== 'undefined' && 'getBattery' in navigator) {
      (navigator as any)
        .getBattery()
        .then((b: any) => {
          if (!batteryActive || !b) return;
          batteryMgr = b;
          syncBatteryToCloud(
            session.user.id,
            { level: Math.round(b.level * 100), charging: Boolean(b.charging) }
          );
          b.addEventListener?.('levelchange', onBatChange);
          b.addEventListener?.('chargingchange', onBatChange);
        })
        .catch(() => {});
    } else {
      syncMyBat();
    }
    const batInterval = setInterval(() => syncMyBat(false), 60 * 1000);

    const syncChannel = supabase.channel("app_settings_sync");
    syncChannel
      .on("broadcast", { event: "settings_updated" }, (payload: any) => {
        if (payload.payload?.userId === session.user.id && payload.payload?.isBanned) {
          if (typeof alert !== "undefined") {
            alert("Your account has been suspended by an administrator.");
          }
          supabase.auth.signOut();
        }
      })
      .subscribe();

    const profChannel = supabase.channel(`auth_prof_sync_${session.user.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${session.user.id}` }, (payload: any) => {
        if (payload.new?.is_banned) {
          if (typeof alert !== "undefined") {
            alert("Your account has been suspended by an administrator.");
          }
          supabase.auth.signOut();
        }
      })
      .subscribe();

    return () => {
      batteryActive = false;
      clearInterval(heartbeat);
      clearInterval(batInterval);
      appStateSub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('focus', onForegroundHeartbeat);
        window.removeEventListener('online', onForegroundHeartbeat);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onForegroundHeartbeat);
        }
      }
      batteryMgr?.removeEventListener?.('levelchange', onBatChange);
      batteryMgr?.removeEventListener?.('chargingchange', onBatChange);
      try { supabase.removeChannel(syncChannel); } catch (e) {}
      try { supabase.removeChannel(profChannel); } catch (e) {}
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!initialized) return;

    // Check if the path/url is in the (auth) group or standalone anniversary page
    const inAuthGroup = segments[0] === 'auth';
    const isExempt = inAuthGroup || (segments[0] as string) === 'anv';

    if (!session && !isExempt) {
      // Redirect to the login page.
      router.replace('/auth');
    } else if (session && inAuthGroup) {
      // Redirect away from the login page.
      router.replace('/');
    }
  }, [session, initialized, segments]);

  const signOut = () => {
    supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, user: session?.user || null, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
