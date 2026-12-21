import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, CheckCircle2 } from 'lucide-react-native';
import { AppProvider, useApp } from './src/context/AppContext';
import { RADII } from './src/theme';
import FloatingTabBar from './src/components/FloatingTabBar';
import PublicProfileModal from './src/components/PublicProfileModal';
import ThemeModal from './src/components/ThemeModal';
import ExploreScreen from './src/screens/ExploreScreen';
import ActivityScreen from './src/screens/ActivityScreen';
import PostsScreen from './src/screens/PostsScreen';
import BusinessScreen from './src/screens/BusinessScreen';
import ProfileScreen from './src/screens/ProfileScreen';

const Tab = createBottomTabNavigator();

function ToastBanner() {
  const { toast, theme } = useApp();
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  const isErr = toast.tone === 'error';
  return (
    <View pointerEvents="none" style={[styles.toastWrap, { bottom: Math.max(insets.bottom, 10) + 74 }]}>
      <View
        style={[
          styles.toast,
          { backgroundColor: isErr ? '#9f1239' : theme.dockBg, borderColor: theme.brand },
        ]}
      >
        {isErr ? (
          <AlertCircle size={16} color="#ffffff" />
        ) : (
          <CheckCircle2 size={16} color={theme.greenDot} />
        )}
        <Text style={styles.toastText}>{toast.message}</Text>
      </View>
    </View>
  );
}

function RootShell() {
  const { theme } = useApp();
  const isDark = theme.colorScheme === 'dark';

  const navTheme = useMemo(
    () => ({
      dark: isDark,
      colors: {
        primary: theme.brand,
        background: theme.cream,
        card: theme.topbarBg,
        text: theme.ink,
        border: theme.border,
        notification: theme.redDot,
      },
      fonts: {
        regular: { fontFamily: 'System', fontWeight: '400' },
        medium: { fontFamily: 'System', fontWeight: '500' },
        bold: { fontFamily: 'System', fontWeight: '700' },
        heavy: { fontFamily: 'System', fontWeight: '800' },
      },
    }),
    [isDark, theme]
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.cream }]} edges={['top']}>
      <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={theme.topbarBg} />
      <NavigationContainer theme={navTheme}>
        <Tab.Navigator
          tabBar={(props) => <FloatingTabBar {...props} />}
          screenOptions={{ headerShown: false }}
        >
          <Tab.Screen name="Explore" component={ExploreScreen} options={{ tabBarLabel: 'Explore' }} />
          <Tab.Screen name="Activity" component={ActivityScreen} options={{ tabBarLabel: 'Activity' }} />
          <Tab.Screen name="Posts" component={PostsScreen} options={{ tabBarLabel: 'My Posts' }} />
          <Tab.Screen name="Business" component={BusinessScreen} options={{ tabBarLabel: 'Business' }} />
          <Tab.Screen name="Profile" component={ProfileScreen} options={{ tabBarLabel: 'Profile' }} />
        </Tab.Navigator>
      </NavigationContainer>
      <PublicProfileModal />
      <ThemeModal />
      <ToastBanner />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootShell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  toastWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    alignItems: 'center',
    zIndex: 999,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 520,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 12,
  },
  toastText: {
    flex: 1,
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
});
