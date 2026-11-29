import { useCallback, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { Fab } from '@/components/fab';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { vehicleLabel } from '@/data/format';
import { listVehicles } from '@/data/repository';
import type { VehicleWithClient } from '@/data/types';

type Section = { title: string; data: VehicleWithClient[] };

function groupByClient(vehicles: VehicleWithClient[]): Section[] {
  const own = vehicles.filter((v) => !v.client);
  const withClient = vehicles.filter((v) => v.client);
  const byClientId = new Map<string, Section>();
  for (const vehicle of withClient) {
    const key = vehicle.client!.id;
    if (!byClientId.has(key)) {
      byClientId.set(key, { title: vehicle.client!.name ?? 'Unnamed client', data: [] });
    }
    byClientId.get(key)!.data.push(vehicle);
  }
  const sections: Section[] = [];
  if (own.length) sections.push({ title: 'Your vehicles', data: own });
  sections.push(...Array.from(byClientId.values()));
  return sections;
}

export default function VehiclesScreen() {
  const router = useRouter();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [sections, setSections] = useState<Section[]>([]);

  useFocusEffect(
    useCallback(() => {
      listVehicles().then((vehicles) => setSections(groupByClient(vehicles)));
    }, []),
  );

  return (
    <ThemedView style={styles.flex}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <ThemedText type="title" style={styles.title}>
            Vehicles
          </ThemedText>
        }
        ListEmptyComponent={<EmptyState message="No vehicles yet. Tap + to add one." />}
        renderSectionHeader={({ section }) => (
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionHeader}>
            {section.title.toUpperCase()}
          </ThemedText>
        )}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/vehicle/${item.id}`)}
            style={({ pressed }) => [
              styles.row,
              { backgroundColor: colors.backgroundElement, opacity: pressed ? 0.8 : 1 },
            ]}>
            <View>
              <ThemedText type="smallBold">{vehicleLabel(item)}</ThemedText>
              {item.vin ? (
                <ThemedText type="small" themeColor="textSecondary">
                  VIN {item.vin}
                </ThemedText>
              ) : null}
            </View>
          </Pressable>
        )}
        ItemSeparatorComponent={() => <ThemedView style={styles.separator} />}
        SectionSeparatorComponent={() => <ThemedView style={styles.sectionSeparator} />}
      />
      <Fab onPress={() => router.push('/vehicle/new')} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, paddingBottom: Spacing.six },
  title: { fontSize: 28, marginBottom: Spacing.three },
  sectionHeader: { marginTop: Spacing.three, marginBottom: Spacing.one },
  row: { borderRadius: Spacing.two, padding: Spacing.three },
  separator: { height: Spacing.two },
  sectionSeparator: { height: Spacing.one },
});
