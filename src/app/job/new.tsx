import { useLocalSearchParams } from 'expo-router';

import { JobForm } from '@/components/form/job-form';

export default function NewJobScreen() {
  const { vehicleId } = useLocalSearchParams<{ vehicleId?: string }>();
  return <JobForm defaultVehicleId={vehicleId} />;
}
