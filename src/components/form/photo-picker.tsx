import { Alert, FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export type PhotoItem = { key: string; uri: string };

type Props = {
  photos: PhotoItem[];
  onAdd: (uri: string) => void;
  onRemove: (key: string) => void;
};

const THUMB_SIZE = 84;

export function PhotoPicker({ photos, onAdd, onRemove }: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  async function pickFromLibrary() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Photo library access is required to attach photos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.8, allowsEditing: false });
    if (!result.canceled && result.assets[0]) {
      onAdd(result.assets[0].uri);
    }
  }

  async function takePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Camera access is required to take photos.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!result.canceled && result.assets[0]) {
      onAdd(result.assets[0].uri);
    }
  }

  function presentPickerOptions() {
    Alert.alert('Add photo', undefined, [
      { text: 'Take Photo', onPress: takePhoto },
      { text: 'Choose from Library', onPress: pickFromLibrary },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <View style={styles.wrapper}>
      <ThemedText type="small" themeColor="textSecondary">
        Photos
      </ThemedText>
      <FlatList
        data={[{ key: '__add__', uri: '' }, ...photos]}
        horizontal
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.row}
        renderItem={({ item }) => {
          if (item.key === '__add__') {
            return (
              <Pressable
                onPress={presentPickerOptions}
                style={[styles.thumb, styles.addTile, { borderColor: colors.border, backgroundColor: colors.backgroundElement }]}>
                <Ionicons name="camera" size={24} color={colors.textSecondary} />
              </Pressable>
            );
          }
          return (
            <View style={styles.thumb}>
              <Image source={{ uri: item.uri }} style={styles.image} />
              <Pressable onPress={() => onRemove(item.key)} style={styles.removeBadge}>
                <Ionicons name="close-circle" size={20} color="#fff" />
              </Pressable>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.two },
  row: { gap: Spacing.two },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: Spacing.two,
    overflow: 'hidden',
  },
  addTile: {
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  removeBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 10,
  },
});
