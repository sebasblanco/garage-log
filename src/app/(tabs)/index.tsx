import { useCallback, useState } from 'react';
import { FlatList, StyleSheet } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { Fab } from '@/components/fab';
import { JobRow } from '@/components/job-row';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { listRecentJobs } from '@/data/repository';
import type { JobWithDetails } from '@/data/types';

export default function HomeScreen() {
  const router = useRouter();
  const [jobs, setJobs] = useState<JobWithDetails[]>([]);

  useFocusEffect(
    useCallback(() => {
      listRecentJobs().then(setJobs);
    }, []),
  );

  return (
    <ThemedView style={styles.flex}>
      <FlatList
        data={jobs}
        keyExtractor={(job) => job.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <ThemedText type="title" style={styles.title}>
            Garage Log
          </ThemedText>
        }
        ListEmptyComponent={
          <EmptyState message="No jobs logged yet. Tap + to log your first service." />
        }
        renderItem={({ item }) => <JobRow job={item} />}
        ItemSeparatorComponent={() => <ThemedView style={styles.separator} />}
      />
      <Fab onPress={() => router.push('/job/new')} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, paddingBottom: Spacing.six },
  title: { fontSize: 28, marginBottom: Spacing.three },
  separator: { height: Spacing.two },
});
