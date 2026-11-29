import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { JobForm } from '@/components/form/job-form';
import { ThemedView } from '@/components/themed-view';
import { getJob } from '@/data/repository';
import type { JobWithDetails } from '@/data/types';

export default function EditJobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [job, setJob] = useState<JobWithDetails | null>(null);

  useEffect(() => {
    getJob(id).then(setJob);
  }, [id]);

  if (!job) {
    return (
      <ThemedView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  return <JobForm initialJob={job} />;
}
