import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { EmptyState } from '@/components/empty-state';
import { Fab } from '@/components/fab';
import { JobRow } from '@/components/job-row';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { formatCurrency, formatHours, vehicleLabel } from '@/data/format';
import { getVehicleTotals, listJobsByVehicle, getVehicle } from '@/data/repository';
import type { JobWithDetails, Vehicle, VehicleTotals } from '@/data/types';

export default function VehicleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [jobs, setJobs] = useState<JobWithDetails[]>([]);
  const [totals, setTotals] = useState<VehicleTotals>({ partsCost: 0, laborHours: 0, jobCount: 0 });

  useFocusEffect(
    useCallback(() => {
      getVehicle(id).then((v) => {
        setVehicle(v);
        if (v) navigation.setOptions({ title: vehicleLabel(v) });
      });
      listJobsByVehicle(id).then(setJobs);
      getVehicleTotals(id).then(setTotals);
    }, [id]),
  );

  return (
    <ThemedView style={styles.flex}>
      <Screen>
        <View style={styles.headerRow}>
          <View style={styles.headerTitle}>
            {vehicle && <ThemedText type="subtitle">{vehicleLabel(vehicle)}</ThemedText>}
            {vehicle?.vin ? (
              <ThemedText type="small" themeColor="textSecondary">
                VIN {vehicle.vin}
              </ThemedText>
            ) : null}
          </View>
          <Pressable onPress={() => router.push(`/vehicle/${id}/edit`)}>
            <Ionicons name="create-outline" size={22} color={colors.tint} />
          </Pressable>
        </View>

        <View style={[styles.totalsRow, { backgroundColor: colors.backgroundElement }]}>
          <View style={styles.totalItem}>
            <ThemedText type="smallBold">{totals.jobCount}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Jobs
            </ThemedText>
          </View>
          <View style={styles.totalItem}>
            <ThemedText type="smallBold">{formatCurrency(totals.partsCost)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Parts cost
            </ThemedText>
          </View>
          <View style={styles.totalItem}>
            <ThemedText type="smallBold">{formatHours(totals.laborHours)}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Labor
            </ThemedText>
          </View>
        </View>

        <ThemedText type="smallBold" style={styles.sectionLabel}>
          JOB HISTORY
        </ThemedText>
        {jobs.length === 0 ? (
          <EmptyState message="No jobs logged for this vehicle yet." />
        ) : (
          <View style={styles.jobList}>
            {jobs.map((job) => (
              <JobRow key={job.id} job={job} showVehicle={false} />
            ))}
          </View>
        )}
      </Screen>
      <Fab onPress={() => router.push({ pathname: '/job/new', params: { vehicleId: id } })} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  headerTitle: { gap: 2 },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.three,
  },
  totalItem: { alignItems: 'center', gap: 2 },
  sectionLabel: { marginTop: Spacing.two },
  jobList: { gap: Spacing.two },
});
