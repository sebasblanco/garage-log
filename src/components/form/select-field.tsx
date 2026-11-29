import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export type SelectOption = { id: string; label: string; sublabel?: string };

type Props = {
  label: string;
  value: string | null;
  options: SelectOption[];
  onChange: (id: string | null) => void;
  placeholder?: string;
  extraAction?: { label: string; onPress: () => void };
};

export function SelectField({ label, value, options, onChange, placeholder, extraAction }: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.id === value);

  return (
    <View style={styles.wrapper}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <Pressable
        onPress={() => setOpen(true)}
        style={[styles.field, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
        <ThemedText style={!selected ? { color: colors.textSecondary } : undefined}>
          {selected ? selected.label : placeholder ?? 'Select...'}
        </ThemedText>
        <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
      </Pressable>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <View style={[styles.sheet, { backgroundColor: colors.background }]}>
            <ThemedText type="smallBold" style={styles.sheetTitle}>
              {label}
            </ThemedText>
            <FlatList
              data={options}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    onChange(item.id);
                    setOpen(false);
                  }}
                  style={[styles.option, { borderBottomColor: colors.border }]}>
                  <ThemedText>{item.label}</ThemedText>
                  {item.sublabel ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      {item.sublabel}
                    </ThemedText>
                  ) : null}
                </Pressable>
              )}
            />
            {extraAction && (
              <Pressable
                onPress={() => {
                  setOpen(false);
                  extraAction.onPress();
                }}
                style={styles.extraAction}>
                <Ionicons name="add-circle" size={18} color={colors.tint} />
                <ThemedText style={{ color: colors.tint }}>{extraAction.label}</ThemedText>
              </Pressable>
            )}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.one },
  field: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two + 4,
    paddingVertical: Spacing.two,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '70%', borderTopLeftRadius: Spacing.three, borderTopRightRadius: Spacing.three, padding: Spacing.three },
  sheetTitle: { marginBottom: Spacing.two },
  option: { paddingVertical: Spacing.two, borderBottomWidth: 1 },
  extraAction: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, paddingTop: Spacing.two },
});
