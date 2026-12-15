import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, CheckCircle2 } from 'lucide-react-native';
import { AppProvider, useApp } from './src/context/AppContext';
import { COLORS, RADII } from './src/theme';
import FloatingTabBar from './src/components/FloatingTabBar';
import ExploreScreen from './src/screens/ExploreScreen';
import ActivityScreen from './src/screens/ActivityScreen';
import PostsScreen from './src/screens/PostsScreen';
import BusinessScreen from './src/screens/BusinessScreen';
import ProfileScreen from './src/screens/ProfileScreen';

const Tab = createBottomTabNavigator();

function ToastBanner() {
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  if (!toast) return null;
  const isErr = toast.tone === 'error';
  return (
    <View pointerEvents="none" style={[styles.toastWrap, { top: insets.top + 62 }]}>
      <View style={[styles.toast, isErr && styles.toastErr]}>
        {isErr ? (
          <AlertCircle size={16} color={COLORS.white} />
        ) : (
          <CheckCircle2 size={16} color="#9ee067" />
        )}
        <Text style={styles.toastText}>{toast.message}</Text>
      </View>
    </View>
  );
}

function RootShell() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" backgroundColor={COLORS.cream} />
      <NavigationContainer>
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
    backgroundColor: COLORS.cream,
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
    backgroundColor: COLORS.brandDark,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: 'rgba(158, 224, 103, 0.35)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 12,
  },
  toastErr: {
    backgroundColor: '#9f1239',
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  toastText: {
    flex: 1,
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
});
