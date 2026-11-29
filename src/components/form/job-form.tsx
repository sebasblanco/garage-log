import { useEffect, useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
import { DateField } from '@/components/form/date-field';
import { PartsEditor } from '@/components/form/parts-editor';
import { PhotoPicker, type PhotoItem } from '@/components/form/photo-picker';
import { SelectField } from '@/components/form/select-field';
import { TagPicker } from '@/components/form/tag-picker';
import { TextField } from '@/components/form/text-field';
import { Screen } from '@/components/screen';
import { Spacing } from '@/constants/theme';
import { vehicleLabel, todayIso } from '@/data/format';
import { addJobPhoto, createJob, deleteJob, listVehicles, removeJobPhoto, updateJob } from '@/data/repository';
import { savePickedPhoto } from '@/data/photos';
import type { JobPartInput, JobWithDetails } from '@/data/types';

type Props = {
  initialJob?: JobWithDetails;
  defaultVehicleId?: string;
};

export function JobForm({ initialJob, defaultVehicleId }: Props) {
  const router = useRouter();
  const [vehicleOptions, setVehicleOptions] = useState<{ id: string; label: string; sublabel?: string }[]>([]);
  const [vehicleId, setVehicleId] = useState<string | null>(initialJob?.vehicleId ?? defaultVehicleId ?? null);
  const [date, setDate] = useState(initialJob?.date ?? todayIso());
  const [serviceTags, setServiceTags] = useState<string[]>(initialJob?.serviceTags ?? []);
  const [odometer, setOdometer] = useState(initialJob?.odometer != null ? String(initialJob.odometer) : '');
  const [laborHours, setLaborHours] = useState(initialJob?.laborHours != null ? String(initialJob.laborHours) : '');
  const [notes, setNotes] = useState(initialJob?.notes ?? '');
  const [parts, setParts] = useState<JobPartInput[]>(
    initialJob?.parts.map((p) => ({ name: p.name, partNumber: p.partNumber, cost: p.cost, quantity: p.quantity })) ??
      [],
  );
  const [existingPhotos, setExistingPhotos] = useState(initialJob?.photos ?? []);
  const [pendingPhotoUris, setPendingPhotoUris] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listVehicles().then((vehicles) =>
      setVehicleOptions(
        vehicles.map((v) => ({ id: v.id, label: vehicleLabel(v), sublabel: v.client?.name ?? undefined })),
      ),
    );
  }, []);

  const photoItems: PhotoItem[] = [
    ...existingPhotos.map((p) => ({ key: p.id, uri: p.filePath })),
    ...pendingPhotoUris.map((uri, index) => ({ key: `pending-${index}`, uri })),
  ];

  async function handleRemovePhoto(key: string) {
    if (key.startsWith('pending-')) {
      const index = Number(key.replace('pending-', ''));
      setPendingPhotoUris((prev) => prev.filter((_, i) => i !== index));
      return;
    }
    await removeJobPhoto(key);
    setExistingPhotos((prev) => prev.filter((p) => p.id !== key));
  }

  async function handleSave() {
    if (!vehicleId) {
      Alert.alert('Select a vehicle', 'Choose which vehicle this job is for.');
      return;
    }
    setSaving(true);
    try {
      const input = {
        vehicleId,
        date,
        serviceTags,
        odometer: odometer ? Number(odometer) : null,
        laborHours: laborHours ? Number(laborHours) : null,
        notes: notes || null,
        parts: parts.filter((p) => p.name.trim().length > 0),
      };

      const jobId = initialJob ? initialJob.id : await createJob(input);
      if (initialJob) {
        await updateJob(initialJob.id, input);
      }

      for (const uri of pendingPhotoUris) {
        const filePath = await savePickedPhoto(uri);
        await addJobPhoto(jobId, filePath);
      }

      router.back();
    } finally {
      setSaving(false);
    }
  }

  function handleDelete() {
    if (!initialJob) return;
    Alert.alert('Delete job', 'This will permanently remove this job and its photos.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteJob(initialJob.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <Screen>
      <SelectField
        label="Vehicle"
        value={vehicleId}
        options={vehicleOptions}
        onChange={setVehicleId}
        placeholder="Select vehicle"
      />
      <DateField label="Date" value={date} onChange={setDate} />
      <TagPicker value={serviceTags} onChange={setServiceTags} />
      <TextField
        label="Odometer"
        value={odometer}
        onChangeText={setOdometer}
        keyboardType="number-pad"
        placeholder="Miles"
      />
      <TextField
        label="Labor hours"
        value={laborHours}
        onChangeText={setLaborHours}
        keyboardType="decimal-pad"
        placeholder="e.g. 1.5"
      />
      <TextField
        label="Notes"
        value={notes}
        onChangeText={setNotes}
        placeholder="What was done, findings, etc."
        multiline
        style={styles.notesInput}
      />
      <PartsEditor value={parts} onChange={setParts} />
      <PhotoPicker photos={photoItems} onAdd={(uri) => setPendingPhotoUris((prev) => [...prev, uri])} onRemove={handleRemovePhoto} />

      <Button title={saving ? 'Saving...' : 'Save job'} onPress={handleSave} disabled={saving} />
      {initialJob && <Button title="Delete job" variant="danger" onPress={handleDelete} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  notesInput: { minHeight: 80, textAlignVertical: 'top' },
});
