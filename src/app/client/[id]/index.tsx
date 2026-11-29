import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { vehicleLabel } from '@/data/format';
import { getClient, listVehiclesByClient } from '@/data/repository';
import type { Client, Vehicle } from '@/data/types';

export default function ClientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const [client, setClient] = useState<Client | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  useFocusEffect(
    useCallback(() => {
      getClient(id).then((c) => {
        setClient(c);
        if (c) navigation.setOptions({ title: c.name ?? 'Client' });
      });
      listVehiclesByClient(id).then(setVehicles);
    }, [id]),
  );

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View>
          {client?.phone ? <ThemedText type="small" themeColor="textSecondary">{client.phone}</ThemedText> : null}
          {client?.email ? <ThemedText type="small" themeColor="textSecondary">{client.email}</ThemedText> : null}
        </View>
        <Pressable onPress={() => router.push(`/client/${id}/edit`)}>
          <Ionicons name="create-outline" size={22} color={colors.tint} />
        </Pressable>
      </View>

      {client?.notes ? <ThemedText type="small">{client.notes}</ThemedText> : null}

      <ThemedText type="smallBold" style={styles.sectionLabel}>
        VEHICLES
      </ThemedText>
      {vehicles.length === 0 ? (
        <EmptyState message="No vehicles for this client yet." />
      ) : (
        vehicles.map((vehicle) => (
          <Pressable
            key={vehicle.id}
            onPress={() => router.push(`/vehicle/${vehicle.id}`)}
            style={[styles.vehicleRow, { backgroundColor: colors.backgroundElement }]}>
            <ThemedText type="smallBold">{vehicleLabel(vehicle)}</ThemedText>
          </Pressable>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  sectionLabel: { marginTop: Spacing.two },
  vehicleRow: { borderRadius: Spacing.two, padding: Spacing.three },
});
