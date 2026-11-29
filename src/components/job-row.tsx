import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { formatDate, vehicleLabel } from '@/data/format';
import type { JobWithDetails } from '@/data/types';

export function JobRow({ job, showVehicle = true }: { job: JobWithDetails; showVehicle?: boolean }) {
  const router = useRouter();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <Pressable
      onPress={() => router.push(`/job/${job.id}/edit`)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.backgroundElement, opacity: pressed ? 0.8 : 1 },
      ]}>
      <View style={styles.header}>
        <ThemedText type="smallBold">{formatDate(job.date)}</ThemedText>
        {showVehicle && job.vehicle && (
          <ThemedText type="small" themeColor="textSecondary">
            {vehicleLabel(job.vehicle)}
          </ThemedText>
        )}
      </View>
      <View style={styles.tags}>
        {job.serviceTags.map((tag) => (
          <View key={tag} style={[styles.tag, { backgroundColor: colors.backgroundSelected }]}>
            <ThemedText type="small">{tag}</ThemedText>
          </View>
        ))}
      </View>
      {job.notes ? (
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
          {job.notes}
        </ThemedText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    borderRadius: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  tag: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Spacing.four,
  },
});
