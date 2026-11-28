import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ArrowUp, Camera, Image as ImageIcon, type LucideIcon } from 'lucide-react-native';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { MediaThumb } from '@/components/media-thumb';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Media } from '@/lib/types';

const MAX_MEDIA = 4;
const MAX_VIDEO_SECONDS = 30;

type Props = {
  disabled?: boolean;
  onSend: (text: string, media: Media[]) => void;
};

export function Composer({ disabled, onSend }: Props) {
  const theme = useTheme();
  const [text, setText] = useState('');
  const [media, setMedia] = useState<Media[]>([]);

  const canSend = !disabled && (text.trim().length > 0 || media.length > 0);
  const roomLeft = MAX_MEDIA - media.length;

  async function pick(source: 'camera' | 'library') {
    if (roomLeft <= 0) return;
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Camera not allowed', 'Allow camera access in your settings to take a photo.');
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images', 'videos'],
      quality: 0.7,
      videoMaxDuration: MAX_VIDEO_SECONDS,
      allowsMultipleSelection: source === 'library',
      selectionLimit: roomLeft,
      // The rear camera faces the device being photographed. In a phone
      // browser this opens the camera directly; on a computer it opens a file picker.
      cameraType: ImagePicker.CameraType.back,
    };
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled) return;

    const picked: Media[] = result.assets.map((a) => ({
      uri: a.uri,
      kind: a.type === 'video' ? 'video' : 'image',
      mimeType: a.mimeType,
      durationMs: a.duration,
    }));
    setMedia((m) => [...m, ...picked].slice(0, MAX_MEDIA));
  }

  function send() {
    if (!canSend) return;
    onSend(text.trim(), media);
    setText('');
    setMedia([]);
  }

  return (
    <View style={[styles.wrap, { borderTopColor: theme.border, backgroundColor: theme.background }]}>
      {media.length > 0 && (
        <ScrollView horizontal contentContainerStyle={styles.pending}>
          {media.map((m, i) => (
            <MediaThumb
              key={m.uri}
              media={m}
              size={60}
              onRemove={() => setMedia((all) => all.filter((_, j) => j !== i))}
            />
          ))}
        </ScrollView>
      )}

      <View style={styles.row}>
        <IconButton
          icon={Camera}
          label="Take a photo or video"
          onPress={() => pick('camera')}
          disabled={disabled || roomLeft <= 0}
        />
        <IconButton
          icon={ImageIcon}
          label="Add from your photos"
          onPress={() => pick('library')}
          disabled={disabled || roomLeft <= 0}
        />

        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Describe the problem"
          placeholderTextColor={theme.textSecondary}
          multiline
          editable={!disabled}
          style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          disabled={!canSend}
          onPress={send}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.tint, opacity: canSend ? (pressed ? 0.7 : 1) : 0.4 },
          ]}>
          <ArrowUp size={IconSize} strokeWidth={IconStroke} color={theme.onTint} />
        </Pressable>
      </View>
    </View>
  );
}

type IconButtonProps = { icon: LucideIcon; label: string; onPress: () => void; disabled?: boolean };

function IconButton({ icon: Icon, label, onPress, disabled }: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
          opacity: disabled ? 0.4 : 1,
        },
      ]}>
      <Icon size={IconSize} strokeWidth={IconStroke} color={theme.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { borderTopWidth: StyleSheet.hairlineWidth, padding: Spacing.two, gap: Spacing.two },
  pending: { gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
    lineHeight: 24,
  },
  button: {
    width: 40,
    height: 40,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
