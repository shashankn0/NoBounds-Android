import { Ionicons } from '@expo/vector-icons';
import type { Href } from 'expo-router';
import { Tabs, TabList, TabTrigger, TabSlot, defaultTabsSlotRender, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

type IconName = keyof typeof Ionicons.glyphMap;

const TABS: { name: string; href: Href; label: string; icon: IconName }[] = [
  { name: 'home', href: '/', label: 'Home', icon: 'home' },
  { name: 'prompt', href: '/prompt', label: 'Chat', icon: 'chatbubbles' },
  { name: 'photos', href: '/photos', label: 'Bound', icon: 'camera' },
  { name: 'play', href: '/play', label: 'Play', icon: 'game-controller' },
  { name: 'timeline', href: '/timeline', label: 'Timeline', icon: 'time' },
];

export default function AppTabs() {
  return (
    <Tabs>
      {/* tabs stay mounted after first visit, so freeze blurred screens to stop
          background pet timers and camera work from starving the active tab */}
      <TabSlot
        style={{ flex: 1 }}
        renderFn={(descriptor, options) =>
          defaultTabsSlotRender({ ...descriptor, options: { ...descriptor.options, freezeOnBlur: true } }, options)
        }
      />
      <TabList asChild>
        <CustomTabList>
          {TABS.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <TabButton icon={tab.icon} label={tab.label} />
            </TabTrigger>
          ))}
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

function TabButton({
  isFocused,
  icon,
  label,
  ...props
}: TabTriggerSlotProps & { icon: IconName; label: string }) {
  const theme = useTheme();
  const itemColor = isFocused ? theme.tabBarItemSelected : theme.tabBarItemUnselected;

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      style={styles.tabButton}>
      <View style={[styles.badge, { backgroundColor: isFocused ? theme.surface : 'transparent' }]}>
        <Ionicons name={icon} size={24} color={itemColor} />
        <ThemedText
          type="small"
          style={[styles.label, { color: itemColor }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}>
          {label}
        </ThemedText>
      </View>
    </Pressable>
  );
}

function CustomTabList(props: { children?: React.ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    // +8 clears the system nav bar; scroll screens reserve BottomTabInset
    // (constants/theme.ts) above the safe-area inset
    <View style={[styles.tabListContainer, { paddingBottom: (insets.bottom || 12) + 8 }]}>
      <View style={[styles.innerContainer, { backgroundColor: theme.tabBarBackground, borderColor: theme.border }]}>
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    bottom: 0,
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 6,
    alignItems: 'center',
  },
  innerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 2,
    paddingHorizontal: 4,
    width: '100%',
    maxWidth: 420,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  tabButton: { flex: 1 },
  badge: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
    paddingHorizontal: 4,
    borderRadius: 18,
    // android can drop borderRadius if backgroundColor is added after mount,
    // so keep backgroundColor always set (surface or transparent)
    overflow: 'hidden',
  },
  label: { fontSize: 10, lineHeight: 12, fontWeight: '600' },
});
