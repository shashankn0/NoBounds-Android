import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

// gray bars in the shape of a card while its data loads
export function NBSkeletonCard() {
  const backgroundColor = useTheme().separator;

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading" style={styles.card}>
      <View style={[styles.title, { backgroundColor }]} />
      <View style={[styles.line, { backgroundColor }]} />
      <View style={[styles.line, { backgroundColor }]} />
      <View style={[styles.line, styles.lastLine, { backgroundColor }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, minHeight: 112 },
  title: { width: '42%', height: 18, borderRadius: 6 },
  line: { height: 10, borderRadius: 5 },
  lastLine: { width: '72%' },
});
