import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

type NBInlineErrorProps = {
  message: string;
  onRetry?: () => void;
};

export function NBInlineError({ message, onRetry }: NBInlineErrorProps) {
  const theme = useTheme();

  return (
    <View
      style={[styles.container, { backgroundColor: theme.background, borderColor: theme.destructive + '55' }]}>
      <Ionicons name="alert-circle" size={18} color={theme.destructive} />
      <ThemedText accessibilityLiveRegion="polite" type="small" themeColor="destructive" style={styles.message}>
        {message}
      </ThemedText>
      {onRetry ? (
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          accessibilityLabel="Retry"
          style={[styles.retry, { borderColor: theme.accent }]}>
          <ThemedText type="smallBold" themeColor="accent">Retry</ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  message: { flex: 1 },
  retry: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderLeftWidth: 1,
  },
});
