import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import type { JobPartInput } from '@/data/types';

type Props = {
  value: JobPartInput[];
  onChange: (parts: JobPartInput[]) => void;
};

function emptyPart(): JobPartInput {
  return { name: '', partNumber: null, cost: null, quantity: 1 };
}

export function PartsEditor({ value, onChange }: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  function update(index: number, patch: Partial<JobPartInput>) {
    const next = value.slice();
    next[index] = { ...next[index], ...patch };
    onChange(next);
  }

  function remove(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <ThemedText type="small" themeColor="textSecondary">
          Parts
        </ThemedText>
        <Pressable onPress={() => onChange([...value, emptyPart()])} style={styles.addLink}>
          <Ionicons name="add-circle" size={18} color={colors.tint} />
          <ThemedText type="small" style={{ color: colors.tint }}>
            Add part
          </ThemedText>
        </Pressable>
      </View>

      {value.map((part, index) => (
        <View
          key={index}
          style={[styles.partRow, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
          <View style={styles.partTopRow}>
            <TextInput
              value={part.name}
              onChangeText={(text) => update(index, { name: text })}
              placeholder="Part name"
              placeholderTextColor={colors.textSecondary}
              style={[styles.input, styles.nameInput, { color: colors.text }]}
            />
            <Pressable onPress={() => remove(index)}>
              <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>
          <TextInput
            value={part.partNumber ?? ''}
            onChangeText={(text) => update(index, { partNumber: text || null })}
            placeholder="Part #"
            placeholderTextColor={colors.textSecondary}
            style={[styles.input, { color: colors.text }]}
          />
          <View style={styles.partBottomRow}>
            <TextInput
              value={part.cost != null ? String(part.cost) : ''}
              onChangeText={(text) => update(index, { cost: text ? Number(text) : null })}
              placeholder="Cost"
              placeholderTextColor={colors.textSecondary}
              keyboardType="decimal-pad"
              style={[styles.input, styles.smallInput, { color: colors.text }]}
            />
            <TextInput
              value={part.quantity != null ? String(part.quantity) : ''}
              onChangeText={(text) => update(index, { quantity: text ? Number(text) : null })}
              placeholder="Qty"
              placeholderTextColor={colors.textSecondary}
              keyboardType="number-pad"
              style={[styles.input, styles.smallInput, { color: colors.text }]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.two },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  partRow: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  partTopRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  partBottomRow: { flexDirection: 'row', gap: Spacing.two },
  input: { fontSize: 14, paddingVertical: Spacing.one },
  nameInput: { flex: 1, fontWeight: '600' },
  smallInput: { flex: 1 },
});
