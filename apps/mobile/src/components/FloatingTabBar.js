import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Activity, Building2, ClipboardList, Compass, User } from 'lucide-react-native';
import { RADII } from '../theme';
import { useApp } from '../context/AppContext';
import { useResponsive } from '../utils/responsive';

const ICONS = {
  Explore: Compass,
  Activity: Activity,
  Posts: ClipboardList,
  Business: Building2,
  Profile: User,
};

function TabButton({ routeName, label, focused, badgeCount, isCompact, theme, styles, onPress }) {
  const Icon = ICONS[routeName] || Compass;

  return (
    <Pressable
      onPress={onPress}
      style={styles.tabBtn}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
    >
      <View
        style={[
          styles.iconWrap,
          isCompact && styles.iconWrapCompact,
          focused && styles.iconWrapActive,
        ]}
      >
        <Icon size={isCompact ? 17 : 19} color={focused ? '#ffffff' : 'rgba(235, 238, 252, 0.68)'} />
        {badgeCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badgeCount > 9 ? '9+' : badgeCount}</Text>
          </View>
        )}
      </View>
      <Text
        style={[styles.label, isCompact && styles.labelCompact, focused && styles.labelActive]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
      {focused && <View style={styles.activeDot} />}
    </Pressable>
  );
}

export default function FloatingTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const { triggerHaptic, unreadCount, theme } = useApp();
  const { isCompact } = useResponsive();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outer,
        isCompact && styles.outerCompact,
        { paddingBottom: Math.max(insets.bottom, 10) },
      ]}
    >
      <View style={[styles.pillBar, isCompact && styles.pillBarCompact]}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label = options.tabBarLabel ?? options.title ?? route.name;
          const focused = state.index === index;

          const onPress = () => {
            triggerHaptic('light');
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TabButton
              key={route.key}
              routeName={route.name}
              label={label}
              focused={focused}
              badgeCount={route.name === 'Activity' ? unreadCount : 0}
              isCompact={isCompact}
              theme={theme}
              styles={styles}
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
}

function makeStyles(t) {
  return StyleSheet.create({
    outer: {
      position: 'absolute',
      left: 14,
      right: 14,
      bottom: 0,
      alignItems: 'center',
    },
    outerCompact: {
      left: 10,
      right: 10,
    },
    pillBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      width: '100%',
      maxWidth: 480,
      backgroundColor: t.dockBg,
      borderRadius: 28,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.14)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.36,
      shadowRadius: 22,
      elevation: 18,
    },
    pillBarCompact: {
      paddingHorizontal: 6,
      paddingVertical: 7,
    },
    tabBtn: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 2,
      position: 'relative',
    },
    iconWrap: {
      width: 38,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    iconWrapCompact: {
      width: 34,
      height: 30,
      borderRadius: 15,
    },
    iconWrapActive: {
      backgroundColor: t.brand,
    },
    badge: {
      position: 'absolute',
      top: -3,
      right: -3,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: t.redDot,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 3,
      borderWidth: 1.5,
      borderColor: t.dockBg,
    },
    badgeText: {
      color: '#ffffff',
      fontSize: 9,
      fontWeight: '800',
    },
    label: {
      marginTop: 3,
      fontSize: 10,
      fontWeight: '600',
      color: 'rgba(235, 238, 252, 0.68)',
    },
    labelCompact: {
      fontSize: 9.5,
    },
    labelActive: {
      color: '#ffffff',
      fontWeight: '800',
    },
    activeDot: {
      marginTop: 2,
      width: 14,
      height: 2.5,
      borderRadius: 99,
      backgroundColor: t.accent,
    },
  });
}
