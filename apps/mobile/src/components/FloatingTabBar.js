import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Compass, Activity, ClipboardList, Building2, User } from 'lucide-react-native';
import { COLORS, RADII } from '../theme';
import { useApp } from '../context/AppContext';
import { useResponsive } from '../utils/responsive';

const ICONS = {
  Explore: Compass,
  Activity: Activity,
  Posts: ClipboardList,
  Business: Building2,
  Profile: User,
};

function TabButton({ routeName, label, focused, badgeCount, isCompact, onPress }) {
  const Icon = ICONS[routeName] || Compass;
  const scale = useRef(new Animated.Value(focused ? 1 : 0.94)).current;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: focused ? 1.06 : 0.96,
      useNativeDriver: Platform.OS !== 'web',
      tension: 140,
      friction: 11,
    }).start();
  }, [focused, scale]);

  return (
    <Pressable
      onPress={onPress}
      style={styles.tabBtn}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
    >
      {focused && <View style={styles.spotlightBeam} />}
      <Animated.View
        style={[
          styles.iconWrap,
          isCompact && styles.iconWrapCompact,
          focused && styles.iconWrapActive,
          { transform: [{ scale }] },
        ]}
      >
        <Icon size={isCompact ? 16 : 18} color={focused ? COLORS.white : 'rgba(232, 242, 232, 0.72)'} />
        {badgeCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badgeCount > 9 ? '9+' : badgeCount}</Text>
          </View>
        )}
      </Animated.View>
      <Text
        style={[styles.label, isCompact && styles.labelCompact, focused && styles.labelActive]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function FloatingTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const { triggerHaptic, unreadCount } = useApp();
  const { isCompact } = useResponsive();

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
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 0,
    alignItems: 'center',
  },
  outerCompact: {
    left: 8,
    right: 8,
  },
  pillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    maxWidth: 500,
    backgroundColor: 'rgba(25, 55, 43, 0.97)',
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(139, 196, 93, 0.28)',
    shadowColor: '#0e241b',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 14,
  },
  pillBarCompact: {
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
    position: 'relative',
  },
  spotlightBeam: {
    position: 'absolute',
    top: -6,
    width: 24,
    height: 3,
    borderRadius: 99,
    backgroundColor: '#9ee067',
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  iconWrapCompact: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  iconWrapActive: {
    backgroundColor: 'rgba(110, 163, 69, 0.34)',
    borderWidth: 1,
    borderColor: 'rgba(158, 224, 103, 0.5)',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -5,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.redDot,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: COLORS.brandDark,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '800',
  },
  label: {
    marginTop: 2,
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(232, 242, 232, 0.72)',
  },
  labelCompact: {
    fontSize: 9.5,
  },
  labelActive: {
    color: COLORS.white,
    fontWeight: '800',
  },
});
