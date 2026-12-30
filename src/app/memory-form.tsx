import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FormHeader } from '@/components/form-header';
import { NBCard } from '@/components/nb-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useSession } from '@/contexts/session-context';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage, supabase } from '@/lib/supabase';
import { uploadPrivate } from '@/lib/storage';

const MAX_PHOTOS = 10;

async function uploadPhoto(memoryId: string, photo: ImagePicker.ImagePickerAsset, sortOrder: number) {
  const mimeType = photo.mimeType ?? 'image/jpeg';
  const extension = mimeType.split('/')[1] ?? 'jpg';
  const path = `${memoryId}/${Date.now()}-${sortOrder}.${extension}`;
  await uploadPrivate('memory-photos', path, photo.uri, mimeType);
  return path;
}

async function savePhotoRow(memoryId: string, path: string, sortOrder: number, isRetry: boolean) {
  // a failed insert may still have been saved, with only its answer lost
  if (isRetry) {
    const { data, error } = await supabase.from('timeline_memory_photos').select('id').eq('storage_path', path);
    if (error) throw error;
    if (data.length > 0) return;
  }
  const { error } = await supabase
    .from('timeline_memory_photos')
    .insert({ memory_id: memoryId, storage_path: path, sort_order: sortOrder });
  if (error) throw error;
}

export default function MemoryFormScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { session, couple, resolveCoupleId } = useSession();
  // keep full asset so mimeType survives until upload
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // set once the memory exists, so a photo retry does not save it twice
  const [savedId, setSavedId] = useState<string | null>(null);
  const uploadedPaths = useRef(new Map<string, string>());
  const savedUris = useRef(new Set<string>());
  const isLocked = saving || !!savedId;
  // the pairing this draft was started under, updated once the user has been warned
  const [draftCoupleId, setDraftCoupleId] = useState(couple?.id ?? null);

  async function onChoosePhotos() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS,
    });
    if (!result.canceled) {
      setPhotos(result.assets.slice(0, MAX_PHOTOS));
    }
  }

  async function onSave() {
    if (!session || title.trim().length === 0) return;
    setSaving(true);
    setError(null);

    let memoryId = savedId;
    if (!memoryId) {
      memoryId = await saveMemory(session.user.id);
      if (!memoryId) return;
    }

    for (let i = 0; i < photos.length; i++) {
      const photo = photos[i];
      if (savedUris.current.has(photo.uri)) continue;
      try {
        const uploadedPath = uploadedPaths.current.get(photo.uri);
        const path = uploadedPath ?? (await uploadPhoto(memoryId, photo, i));
        uploadedPaths.current.set(photo.uri, path);
        await savePhotoRow(memoryId, path, i, !!uploadedPath);
        savedUris.current.add(photo.uri);
      } catch (err) {
        setSaving(false);
        setError(`Memory saved, but a photo failed: ${errorMessage(err, 'try again')}`);
        return;
      }
    }

    setSaving(false);
    router.back();
  }

  // returns null after showing why nothing was saved
  async function saveMemory(userId: string): Promise<string | null> {
    let coupleId: string | null;
    try {
      coupleId = await resolveCoupleId();
    } catch (err) {
      setSaving(false);
      setError(errorMessage(err, 'Could not check your pairing'));
      return null;
    }
    // never share a draft that was started as private without asking
    if (coupleId && coupleId !== draftCoupleId) {
      setDraftCoupleId(coupleId);
      setSaving(false);
      setError('You are paired now, so this will be shared. Check it, then save again.');
      return null;
    }

    // couple_id is nullable so solo users can save before pairing
    const { data: inserted, error: insertError } = await supabase
      .from('timeline_memories')
      .insert({
        couple_id: coupleId,
        owner_user_id: userId,
        title: title.trim(),
        body: notes.trim().length > 0 ? notes.trim() : null,
      })
      .select('id')
      .single();

    if (insertError || !inserted) {
      setSaving(false);
      setError(insertError?.message ?? 'Could not save memory');
      return null;
    }
    setSavedId(inserted.id);
    return inserted.id;
  }

  return (
    <ThemedView style={{ flex: 1 }}>
      <FormHeader
        title="New memory"
        leftIcon="chevron-back"
        onLeftPress={() => router.back()}
        rightLabel={saving ? 'Saving…' : 'Save'}
        onRightPress={onSave}
        rightDisabled={title.trim().length === 0 || saving}
      />
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 20 }]}>
        <ThemedText type="title">Photos</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Add photos to your memory
        </ThemedText>

        {photos.length === 0 ? (
          <View style={[styles.dropZone, { borderColor: theme.border }]}>
            <Ionicons name="images" size={32} color={theme.textSecondary} />
            <ThemedText type="small" themeColor="textSecondary" style={styles.dropZoneText}>
              Your photos will appear here
            </ThemedText>
          </View>
        ) : (
          <View style={styles.previewGrid}>
            {photos.map((asset) => (
              <Image key={asset.uri} source={{ uri: asset.uri }} style={styles.previewThumb} />
            ))}
          </View>
        )}

        <Pressable
          onPress={onChoosePhotos}
          disabled={isLocked}
          style={[styles.chooseButton, { backgroundColor: theme.accentMuted + '33' }, isLocked && { opacity: 0.5 }]}>
          <Ionicons name="images" size={18} color={theme.accent} />
          <ThemedText type="smallBold" themeColor="accent">
            Choose photos
          </ThemedText>
        </Pressable>
        <ThemedText type="small" themeColor="textSecondary">
          {photos.length}/{MAX_PHOTOS} photos
        </ThemedText>

        <NBCard>
          <ThemedText type="small" themeColor="textSecondary">
            Title
          </ThemedText>
          <TextInput
            placeholder="Give this memory a title"
            placeholderTextColor={theme.textSecondary}
            value={title}
            onChangeText={setTitle}
            editable={!isLocked}
            style={[styles.input, { color: theme.textPrimary }]}
          />

          <ThemedText type="small" themeColor="textSecondary" style={styles.fieldSpacing}>
            Notes (optional)
          </ThemedText>
          <TextInput
            placeholder="What stood out this week?"
            placeholderTextColor={theme.textSecondary}
            value={notes}
            onChangeText={setNotes}
            editable={!isLocked}
            multiline
            style={[styles.input, styles.multilineInput, { color: theme.textPrimary }]}
          />

          <ThemedText type="small" themeColor="textSecondary" style={styles.fieldSpacing}>
            Date
          </ThemedText>
          <View style={[styles.datePill, { backgroundColor: theme.backgroundSecondary }]}>
            <ThemedText type="default">
              {new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
            </ThemedText>
          </View>
        </NBCard>

        {!couple ? (
          <ThemedText type="small" themeColor="textSecondary">
            Saved to your private archive until you connect.
          </ThemedText>
        ) : null}

        {error ? (
          <ThemedText type="small" themeColor="destructive">
            {error}
          </ThemedText>
        ) : null}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12 },
  dropZone: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 16,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dropZoneText: {},
  previewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  previewThumb: { width: 80, height: 80, borderRadius: 12 },
  chooseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 999,
  },
  input: { fontSize: 16, marginTop: 4 },
  multilineInput: { minHeight: 70, textAlignVertical: 'top' },
  fieldSpacing: { marginTop: 16 },
  datePill: { borderRadius: 999, paddingVertical: 10, paddingHorizontal: 16, alignSelf: 'flex-start', marginTop: 4 },
});
