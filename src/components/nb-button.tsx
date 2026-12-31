import { Pressable, StyleSheet, type GestureResponderEvent } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

type NBButtonProps = {
  title: string;
  onPress?: (event: GestureResponderEvent) => void;
  disabled?: boolean;
  compact?: boolean;
};

export function NBPrimaryButton({ title, onPress, disabled }: NBButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: theme.accent, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
      ]}>
      <ThemedText type="smallBold" style={[styles.label, { color: theme.textOnAccent }]}>
        {title}
      </ThemedText>
    </Pressable>
  );
}

export function NBSecondaryButton({ title, onPress, disabled, compact }: NBButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        compact && styles.baseCompact,
        {
          backgroundColor: theme.surface,
          borderWidth: 1.5,
          borderColor: theme.accent,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}>
      <ThemedText type="smallBold" style={[styles.label, styles.secondaryLabel]}>
        {title}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  baseCompact: { paddingVertical: 8 },
  label: { fontSize: 16, lineHeight: 21 },
  secondaryLabel: { fontWeight: '500' },
});
