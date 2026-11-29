import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { SUGGESTED_SERVICE_TAGS } from '@/data/types';

export function TagPicker({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [customTag, setCustomTag] = useState('');

  const allOptions = Array.from(new Set([...SUGGESTED_SERVICE_TAGS, ...value]));

  function toggle(tag: string) {
    if (value.includes(tag)) {
      onChange(value.filter((t) => t !== tag));
    } else {
      onChange([...value, tag]);
    }
  }

  function addCustom() {
    const tag = customTag.trim().toLowerCase();
    if (tag && !value.includes(tag)) {
      onChange([...value, tag]);
    }
    setCustomTag('');
  }

  return (
    <View style={styles.wrapper}>
      <ThemedText type="small" themeColor="textSecondary">
        Service tags
      </ThemedText>
      <View style={styles.chips}>
        {allOptions.map((tag) => {
          const selected = value.includes(tag);
          return (
            <Pressable
              key={tag}
              onPress={() => toggle(tag)}
              style={[
                styles.chip,
                {
                  backgroundColor: selected ? colors.tint : colors.backgroundElement,
                  borderColor: selected ? colors.tint : colors.border,
                },
              ]}>
              <ThemedText type="small" style={{ color: selected ? colors.tintOn : colors.text }}>
                {tag}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.addRow}>
        <TextInput
          value={customTag}
          onChangeText={setCustomTag}
          placeholder="Add custom tag"
          placeholderTextColor={colors.textSecondary}
          onSubmitEditing={addCustom}
          returnKeyType="done"
          style={[
            styles.addInput,
            { color: colors.text, backgroundColor: colors.backgroundElement, borderColor: colors.border },
          ]}
        />
        <Pressable
          onPress={addCustom}
          style={[styles.addButton, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
          <Ionicons name="add" size={20} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
  chip: {
    paddingHorizontal: Spacing.two + 4,
    paddingVertical: Spacing.one + 2,
    borderRadius: Spacing.four,
    borderWidth: 1,
  },
  addRow: { flexDirection: 'row', gap: Spacing.one, alignItems: 'center' },
  addInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two + 4,
    paddingVertical: Spacing.two - 2,
    fontSize: 14,
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: Spacing.two,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
