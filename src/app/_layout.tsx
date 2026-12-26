import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import '../lib/nativeBackgroundSync';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';

import { AlaPinProvider } from '../context/AlaPinContext';
import { DissolveProvider } from 'dissolve-ui';
import { AlaGlassProvider } from '../components/AlaLiquidGlass';
import AlaPinLockScreen from '../components/AlaPinLockScreen';
import AlaContextMenu from '../components/AlaContextMenu';
import GlobalCallManager from '../components/GlobalCallManager';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { theme } = useTheme();
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const chatId = response?.notification?.request?.content?.data?.chat_id as string | undefined;
      if (chatId) {
        router.push({ pathname: '/chat', params: { id: chatId } });
      }
    });
    return () => sub.remove();
  }, [router]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.body.style.backgroundColor = theme.background;
      const root = document.getElementById('root');
      if (root) root.style.backgroundColor = theme.background;
    }
  }, [theme.background]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="chat"
        options={{
          headerShown: false,
          animation: 'slide_from_right',
          fullScreenGestureEnabled: true,
          contentStyle: { backgroundColor: "#000000" },
        }}
      />
      <Stack.Screen
        name="chat-info"
        options={{
          headerShown: false,
          animation: 'slide_from_right',
          fullScreenGestureEnabled: true,
        }}
      />
      <Stack.Screen name="auth" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen
        name="anv"
        options={{
          headerShown: false,
          animation: 'fade',
          fullScreenGestureEnabled: true,
        }}
      />
    </Stack>
  );
}

export default function Layout() {
  const [fontsLoaded] = useFonts({
    'Josefin Sans': require('../../assets/fonts/JosefinSans.ttf'),
    'JosefinSans': require('../../assets/fonts/JosefinSans.ttf'),
    'JosefinSans-Regular': require('../../assets/fonts/JosefinSans.ttf'),
    'JosefinSans-Bold': require('../../assets/fonts/JosefinSans-Bold.ttf'),
    'JosefinSans-SemiBold': require('../../assets/fonts/JosefinSans-SemiBold.ttf'),
    'JosefinSans-Light': require('../../assets/fonts/JosefinSans-Light.ttf'),
    'JosefinSans-Medium': require('../../assets/fonts/JosefinSans-Medium.ttf'),
    'Cinzel': require('../../assets/fonts/Cinzel.ttf'),
    'Playfair Display': require('../../assets/fonts/PlayfairDisplay.ttf'),
    'Caveat': require('../../assets/fonts/Caveat.ttf'),
    'Dancing Script': require('../../assets/fonts/DancingScript.ttf'),
    'Pacifico': require('../../assets/fonts/Pacifico.ttf'),
    'Shadows Into Light': require('../../assets/fonts/ShadowsIntoLight.ttf'),
    'Indie Flower': require('../../assets/fonts/IndieFlower.ttf'),
    'Permanent Marker': require('../../assets/fonts/PermanentMarker.ttf'),
    'Satisfy': require('../../assets/fonts/Satisfy.ttf'),
    'Great Vibes': require('../../assets/fonts/GreatVibes.ttf'),
    'Sacramento': require('../../assets/fonts/Sacramento.ttf'),
    'Press Start 2P': require('../../assets/fonts/PressStart2P.ttf'),
    'VT323': require('../../assets/fonts/VT323.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded || Platform.OS === 'web') {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      // 1. Google Fonts Preconnect & Stylesheet
      const preconnect1 = document.createElement("link");
      preconnect1.rel = "preconnect";
      preconnect1.href = "https://fonts.googleapis.com";
      document.head.appendChild(preconnect1);

      const preconnect2 = document.createElement("link");
      preconnect2.rel = "preconnect";
      preconnect2.href = "https://fonts.gstatic.com";
      preconnect2.crossOrigin = "anonymous";
      document.head.appendChild(preconnect2);

      const link = document.createElement("link");
      link.href = "https://fonts.googleapis.com/css2?family=BenchNine&family=Caveat&family=Changa+One&family=Cinzel&family=Elsie&family=Handjet&family=Josefin+Sans:wght@300;400;600;700&family=Lobster+Two&family=Montserrat&family=Outfit&family=Playwrite+BR&family=Playwrite+DE+LA&family=Raleway&family=Rum+Raisin&family=Concert+One&family=Nothing+You+Could+Do&family=Chewy&family=La+Belle+Aurore&family=Balsamiq+Sans&family=Sacramento&family=Great+Vibes&family=Dancing+Script&family=Parisienne&family=Alex+Brush&family=Comfortaa&family=Sniglet&family=DynaPuff&family=Patrick+Hand&family=Cormorant+Garamond&family=DM+Serif+Display&family=Space+Grotesk&family=Silkscreen&display=swap";
      link.rel = "stylesheet";
      document.head.appendChild(link);

      // Global Web Viewport Fix for Fullscreen & Mobile
      const globalStyle = document.createElement("style");
      globalStyle.innerHTML = `
        html, body {
          height: 100% !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: hidden !important;
          background-color: #000000 !important;
          font-family: 'Josefin Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          -webkit-tap-highlight-color: transparent;
        }
        #root {
          height: 100% !important;
          width: 100% !important;
          display: flex !important;
          flex-direction: column !important;
          overflow: hidden !important;
          position: absolute !important;
          top: 0 !important;
          left: 0 !important;
          right: 0 !important;
          bottom: 0 !important;
          background-color: #000000 !important;
        }
        #root > div {
          height: 100% !important;
          width: 100% !important;
          display: flex !important;
          flex: 1 1 0% !important;
          flex-direction: column !important;
        }
        input, button, textarea, select {
          font-family: inherit;
        }
        :fullscreen, :-webkit-full-screen, :-moz-full-screen, :-ms-fullscreen {
          height: 100% !important;
          width: 100% !important;
          background-color: #000000 !important;
        }
        :fullscreen body, :-webkit-full-screen body {
          height: 100% !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: hidden !important;
          background-color: #000000 !important;
        }
        :fullscreen #root, :-webkit-full-screen #root {
          height: 100% !important;
          width: 100% !important;
          display: flex !important;
          flex-direction: column !important;
          background-color: #000000 !important;
        }
        :fullscreen #root > div, :-webkit-full-screen #root > div {
          height: 100% !important;
          width: 100% !important;
          display: flex !important;
          flex: 1 1 0% !important;
          flex-direction: column !important;
        }
        ::backdrop {
          background-color: #000000 !important;
        }
      `;
      document.head.appendChild(globalStyle);

      // 2. PWA Manifest Link & Apple Touch Icon
      const manifestLink = document.createElement("link");
      manifestLink.rel = "manifest";
      manifestLink.href = "/manifest.json";
      document.head.appendChild(manifestLink);

      const appleIconLink = document.createElement("link");
      appleIconLink.rel = "apple-touch-icon";
      appleIconLink.href = "/icon.png";
      document.head.appendChild(appleIconLink);

      // 3. Apple & Mobile Standalone Meta Tags (Hides Browser Address Bar)
      const setMeta = (name: string, content: string) => {
        let meta = document.querySelector(`meta[name='${name}']`) as HTMLMetaElement;
        if (!meta) {
          meta = document.createElement('meta');
          meta.name = name;
          document.head.appendChild(meta);
        }
        meta.content = content;
      };

      setMeta("mobile-web-app-capable", "yes");
      setMeta("apple-mobile-web-app-capable", "yes");
      setMeta("apple-mobile-web-app-status-bar-style", "black-translucent");
      setMeta("apple-mobile-web-app-title", "AlaText");
      setMeta("theme-color", "#1e1f22");

      // 4. Register PWA Service Worker with auto-update check
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').then((reg) => {
          reg.update().catch(() => {});
          reg.onupdatefound = () => {
            const installing = reg.installing;
            if (installing) {
              installing.onstatechange = () => {
                if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                  window.location.reload();
                }
              };
            }
          };
        }).catch(() => {});
      }
    }
  }, []);

  return (
    <AuthProvider>
      <ThemeProvider>
        <AlaPinProvider>
          <DissolveProvider>
            <AlaGlassProvider surface="hybrid">
              <StatusBar hidden={true} />
              <RootNavigator />
              <AlaPinLockScreen />
              <AlaContextMenu />
              <GlobalCallManager />
            </AlaGlassProvider>
          </DissolveProvider>
        </AlaPinProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}
