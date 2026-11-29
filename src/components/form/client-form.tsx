import { useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
import { TextField } from '@/components/form/text-field';
import { Screen } from '@/components/screen';
import { createClient, deleteClient, updateClient } from '@/data/repository';
import type { Client } from '@/data/types';

export function ClientForm({ initialClient }: { initialClient?: Client }) {
  const router = useRouter();
  const [name, setName] = useState(initialClient?.name ?? '');
  const [phone, setPhone] = useState(initialClient?.phone ?? '');
  const [email, setEmail] = useState(initialClient?.email ?? '');
  const [notes, setNotes] = useState(initialClient?.notes ?? '');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const input = {
        name: name || null,
        phone: phone || null,
        email: email || null,
        notes: notes || null,
      };
      if (initialClient) {
        await updateClient(initialClient.id, input);
      } else {
        await createClient(input);
      }
      router.back();
    } finally {
      setSaving(false);
    }
  }

  function handleDelete() {
    if (!initialClient) return;
    Alert.alert('Delete client', 'Their vehicles will be kept but unlinked from this client.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteClient(initialClient.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <Screen>
      <TextField label="Name" value={name} onChangeText={setName} placeholder="Client name" />
      <TextField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <TextField label="Notes" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />

      <Button title={saving ? 'Saving...' : 'Save client'} onPress={handleSave} disabled={saving} />
      {initialClient && <Button title="Delete client" variant="danger" onPress={handleDelete} />}
    </Screen>
  );
}
