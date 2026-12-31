import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ReunionPopover } from '@/components/reunion-popover';
import { ThemedText } from '@/components/themed-text';
import { useSession } from '@/contexts/session-context';
import { useTheme } from '@/hooks/use-theme';
import { fetchUnreadNotificationCount } from '@/lib/notifications';

type ScreenHeaderProps = {
  showPairing?: boolean;
};

export function ScreenHeader({ showPairing = false }: ScreenHeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { couple, featuredAvatarUrl } = useSession();
  const [hasUnread, setHasUnread] = useState(false);
  const [showReunionPopover, setShowReunionPopover] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchUnreadNotificationCount()
        .then((count) => setHasUnread(count > 0))
        .catch(() => {});
    }, [])
  );

  return (
    <View style={[styles.row, { paddingTop: insets.top + 4 }]}>
      <Pressable
        onPress={() => router.push('/notifications')}
        accessibilityRole="button"
        accessibilityLabel="Notifications"
        hitSlop={8}
        style={[styles.iconButton, hasUnread && { backgroundColor: theme.accentMuted + '59' }]}>
        <Ionicons name="notifications" size={17} color={hasUnread ? theme.accent : theme.textPrimary} />
      </Pressable>

      {showPairing && couple ? (
        <>
          <Pressable onPress={() => setShowReunionPopover(true)} style={[styles.centerLabel, styles.pairingRow]} hitSlop={{ top: 8, bottom: 8 }}>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              Paired with: {couple.partnerName?.trim() || 'partner'}
            </ThemedText>
            <Ionicons name="chevron-down" size={11} color={theme.textSecondary + 'CC'} style={styles.chevron} />
          </Pressable>
          <ReunionPopover
            visible={showReunionPopover}
            onClose={() => setShowReunionPopover(false)}
            coupleId={couple.id}
            partnerName={couple.partnerName?.trim() || 'partner'}
          />
        </>
      ) : (
        <View style={styles.centerLabel} />
      )}

      <Pressable
        onPress={() => router.push('/profile')}
        accessibilityRole="button"
        accessibilityLabel="Profile"
        hitSlop={8}
        style={[styles.avatarButton, { backgroundColor: theme.accentMuted }]}>
        {featuredAvatarUrl ? (
          <Image source={{ uri: featuredAvatarUrl }} style={styles.avatarImage} resizeMethod="resize" />
        ) : (
          <Ionicons name="person" size={17} color={theme.textOnAccent} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  iconButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: 32, height: 32 },
  // leaves room for the icons' own touch areas
  centerLabel: { flex: 1, alignItems: 'center', marginHorizontal: 8 },
  pairingRow: { flexDirection: 'row', justifyContent: 'center' },
  chevron: { marginLeft: 4 },
});
