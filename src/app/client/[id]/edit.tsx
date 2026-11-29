import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { ClientForm } from '@/components/form/client-form';
import { ThemedView } from '@/components/themed-view';
import { getClient } from '@/data/repository';
import type { Client } from '@/data/types';

export default function EditClientScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [client, setClient] = useState<Client | null>(null);

  useEffect(() => {
    getClient(id).then(setClient);
  }, [id]);

  if (!client) {
    return (
      <ThemedView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  return <ClientForm initialClient={client} />;
}
