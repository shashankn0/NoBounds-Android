import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { NBPrimaryButton } from '@/components/nb-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const theme = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<TextInput>(null);
  // state updates too late to stop a second quick tap
  const submittingRef = useRef(false);

  async function onSubmit() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setError(null);
    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) setError(signInError.message);
    } catch {
      // supabase throws when it can't save the session on the phone
      setError('Could not sign in. Please try again.');
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <View style={styles.field}>
        <ThemedText type="small" style={styles.fieldLabel}>Email</ThemedText>
        <TextInput
          accessibilityLabel="Email"
          placeholder="Email"
          placeholderTextColor={theme.textSecondary}
          autoComplete="email"
          autoCapitalize="none"
          keyboardType="email-address"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          value={email}
          onChangeText={setEmail}
          style={[styles.input, { color: theme.textPrimary, borderColor: theme.border }]}
        />
      </View>
      <View style={styles.field}>
        <ThemedText type="small" style={styles.fieldLabel}>Password</ThemedText>
        <TextInput
          ref={passwordRef}
          accessibilityLabel="Password"
          placeholder="Password"
          placeholderTextColor={theme.textSecondary}
          autoComplete="current-password"
          secureTextEntry
          returnKeyType="done"
          onSubmitEditing={onSubmit}
          value={password}
          onChangeText={setPassword}
          style={[styles.input, { color: theme.textPrimary, borderColor: theme.border }]}
        />
      </View>
      {error ? (
        <ThemedText type="small" themeColor="destructive">
          {error}
        </ThemedText>
      ) : null}
      <NBPrimaryButton title={loading ? 'Signing in…' : 'Sign in'} onPress={onSubmit} disabled={loading} />
      <Pressable onPress={() => router.push('/(auth)/sign-up')}>
        <ThemedText type="link" themeColor="accent" style={styles.link}>
          Need an account? Sign up
        </ThemedText>
      </Pressable>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.four, gap: Spacing.three, justifyContent: 'center' },
  field: { gap: Spacing.one },
  fieldLabel: { fontWeight: '600' },
  input: { borderRadius: 12, borderWidth: 1, paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, fontSize: 16 },
  link: { textAlign: 'center', marginTop: Spacing.two },
});
