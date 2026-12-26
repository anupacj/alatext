import { Tabs, useRouter } from 'expo-router';
import { MessageCircle, User, MessageSquare, Phone, CircleDot, Plus } from 'lucide-react-native';
import { Platform, View, StyleSheet, TouchableOpacity, Text, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../context/ThemeContext';
import { TabsLoadingProvider, useTabsLoading } from '../../context/TabsLoadingContext';
import { AlaGlassLayer, alaGlassHostProps, alaGlassHostStyle } from '../../components/AlaLiquidGlass';
import AlaGlassTabBar from '../../components/AlaGlassTabBar';

function CustomTabBar({ state, descriptors, navigation }: any) {
  const { theme } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 768;
  const currentRoute = state.routes[state.index]?.name;

  // Never show tab bar on desktop
  if (isDesktop) {
    return null;
  }

  // On index screen (both mobile web & native mobile), index manages its own integrated 4-tab bar
  if (currentRoute === 'index') {
    return null;
  }

  // On other screens like profile, render the unified modern floating Apple Liquid Glass 4-tab bar
  return (
    <View style={webNavStyles.floatingNavContainer} pointerEvents="box-none">
      <AlaGlassTabBar
        width={288}
        isDark={theme.isDark !== false}
        accentColor={theme.accent || "#38bdf8"}
        activeId="profile"
        onSelect={(tabId) => {
          if (tabId === "profile") return;
          router.replace({ pathname: "/", params: { tab: tabId } });
        }}
        items={[
          { id: "chats", label: "Chats", icon: (c) => <MessageSquare size={19} color={c} /> },
          { id: "calls", label: "Call", icon: (c) => <Phone size={19} color={c} /> },
          { id: "updates", label: "Updates", icon: (c) => <CircleDot size={19} color={c} /> },
          { id: "profile", label: "Profile", icon: (c) => <User size={19} color={c} /> },
        ]}
      />

      {/* Floating + Button */}
      <TouchableOpacity
        style={[webNavStyles.floatingPlusBtn, { backgroundColor: theme.accent || "#f97316" }]}
        onPress={() => router.replace({ pathname: "/", params: { newChat: "true" } })}
        activeOpacity={0.85}
      >
        <Plus size={24} color="#fff" strokeWidth={2.5} />
      </TouchableOpacity>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <TabsLoadingProvider>
      <Tabs
        tabBar={(props) => <CustomTabBar {...props} />}
        screenOptions={{
          headerShown: false,
        }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="profile" />
      </Tabs>
    </TabsLoadingProvider>
  );
}

const webNavStyles = StyleSheet.create({
  floatingNavContainer: {
    position: "absolute",
    bottom: 19,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    zIndex: 9999,
  },
  navPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    width: 280,
    ...(Platform.OS === "web"
      ? ({
          backdropFilter: "blur(24px) saturate(190%)",
          WebkitBackdropFilter: "blur(24px) saturate(190%)",
          boxShadow: "0 10px 30px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.18)",
        } as any)
      : {}),
  },
  navItemBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
    gap: 2,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : {}),
  },
  navItemBtnActive: {
    transform: [{ scale: 1.05 }],
  },
  navItemText: {
    fontSize: 10,
    fontWeight: "600",
    fontFamily: "Josefin Sans",
  },
  floatingPlusBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    ...(Platform.OS === "web"
      ? ({
          cursor: "pointer",
          boxShadow: "0 4px 16px rgba(0,0,0,0.4)",
        } as any)
      : {}),
  },
});

const styles = StyleSheet.create({
  floatingWrapper: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 28 : 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  pillContainer: {
    flexDirection: 'row',
    width: 200,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  tabBtn: {
    flex: 1,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
