import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { Fab } from '@/components/fab';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { listClients } from '@/data/repository';
import type { Client } from '@/data/types';

export default function ClientsScreen() {
  const router = useRouter();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [clients, setClients] = useState<Client[]>([]);

  useFocusEffect(
    useCallback(() => {
      listClients().then(setClients);
    }, []),
  );

  return (
    <ThemedView style={styles.flex}>
      <FlatList
        data={clients}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <ThemedText type="title" style={styles.title}>
            Clients
          </ThemedText>
        }
        ListEmptyComponent={
          <EmptyState message="No clients yet. Add one here or from a vehicle." />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/client/${item.id}`)}
            style={({ pressed }) => [
              styles.row,
              { backgroundColor: colors.backgroundElement, opacity: pressed ? 0.8 : 1 },
            ]}>
            <View>
              <ThemedText type="smallBold">{item.name ?? 'Unnamed client'}</ThemedText>
              {item.phone ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {item.phone}
                </ThemedText>
              ) : null}
            </View>
          </Pressable>
        )}
        ItemSeparatorComponent={() => <ThemedView style={styles.separator} />}
      />
      <Fab onPress={() => router.push('/client/new')} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, paddingBottom: Spacing.six },
  title: { fontSize: 28, marginBottom: Spacing.three },
  row: { borderRadius: Spacing.two, padding: Spacing.three },
  separator: { height: Spacing.two },
});
