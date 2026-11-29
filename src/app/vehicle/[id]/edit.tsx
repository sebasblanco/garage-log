import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { VehicleForm } from '@/components/form/vehicle-form';
import { ThemedView } from '@/components/themed-view';
import { getVehicle } from '@/data/repository';
import type { Vehicle } from '@/data/types';

export default function EditVehicleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);

  useEffect(() => {
    getVehicle(id).then(setVehicle);
  }, [id]);

  if (!vehicle) {
    return (
      <ThemedView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  return <VehicleForm initialVehicle={vehicle} />;
}
