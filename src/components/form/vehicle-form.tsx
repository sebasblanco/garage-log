import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/button';
import { SelectField } from '@/components/form/select-field';
import { TextField } from '@/components/form/text-field';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { createClient, createVehicle, deleteVehicle, listClients, updateVehicle } from '@/data/repository';
import type { Client, Vehicle } from '@/data/types';

type ClientMode = 'none' | 'existing' | 'new';

export function VehicleForm({ initialVehicle }: { initialVehicle?: Vehicle }) {
  const router = useRouter();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const [clients, setClients] = useState<Client[]>([]);
  const [clientMode, setClientMode] = useState<ClientMode>(initialVehicle?.clientId ? 'existing' : 'none');
  const [clientId, setClientId] = useState<string | null>(initialVehicle?.clientId ?? null);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');

  const [year, setYear] = useState(initialVehicle?.year != null ? String(initialVehicle.year) : '');
  const [make, setMake] = useState(initialVehicle?.make ?? '');
  const [model, setModel] = useState(initialVehicle?.model ?? '');
  const [trim, setTrim] = useState(initialVehicle?.trim ?? '');
  const [vin, setVin] = useState(initialVehicle?.vin ?? '');
  const [nickname, setNickname] = useState(initialVehicle?.nickname ?? '');
  const [mileage, setMileage] = useState(initialVehicle?.mileage != null ? String(initialVehicle.mileage) : '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listClients().then(setClients);
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      let finalClientId: string | null = null;
      if (clientMode === 'existing') {
        finalClientId = clientId;
      } else if (clientMode === 'new') {
        if (newClientName.trim()) {
          const client = await createClient({
            name: newClientName.trim(),
            phone: newClientPhone || null,
            email: null,
            notes: null,
          });
          finalClientId = client.id;
        }
      }

      const input = {
        clientId: finalClientId,
        year: year ? Number(year) : null,
        make: make || null,
        model: model || null,
        trim: trim || null,
        vin: vin || null,
        nickname: nickname || null,
        mileage: mileage ? Number(mileage) : null,
      };

      if (initialVehicle) {
        await updateVehicle(initialVehicle.id, input);
      } else {
        await createVehicle(input);
      }
      router.back();
    } finally {
      setSaving(false);
    }
  }

  function handleDelete() {
    if (!initialVehicle) return;
    Alert.alert('Delete vehicle', 'This will permanently remove this vehicle and all its job history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteVehicle(initialVehicle.id);
          router.back();
        },
      },
    ]);
  }

  return (
    <Screen>
      <TextField label="Nickname" value={nickname} onChangeText={setNickname} placeholder="e.g. The 330i" />
      <TextField label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" placeholder="2020" />
      <TextField label="Make" value={make} onChangeText={setMake} placeholder="BMW" />
      <TextField label="Model" value={model} onChangeText={setModel} placeholder="330i" />
      <TextField label="Trim" value={trim} onChangeText={setTrim} placeholder="M Sport" />
      <TextField label="VIN" value={vin} onChangeText={setVin} autoCapitalize="characters" />
      <TextField label="Mileage" value={mileage} onChangeText={setMileage} keyboardType="number-pad" />

      <View style={styles.clientSection}>
        <ThemedText type="small" themeColor="textSecondary">
          Owner
        </ThemedText>
        <View style={styles.segmented}>
          {(['none', 'existing', 'new'] as ClientMode[]).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setClientMode(mode)}
              style={[
                styles.segment,
                {
                  backgroundColor: clientMode === mode ? colors.tint : colors.backgroundElement,
                  borderColor: colors.border,
                },
              ]}>
              <ThemedText type="small" style={{ color: clientMode === mode ? colors.tintOn : colors.text }}>
                {mode === 'none' ? 'My own' : mode === 'existing' ? 'Existing client' : 'New client'}
              </ThemedText>
            </Pressable>
          ))}
        </View>

        {clientMode === 'existing' && (
          <SelectField
            label="Client"
            value={clientId}
            options={clients.map((c) => ({ id: c.id, label: c.name ?? 'Unnamed client' }))}
            onChange={setClientId}
            placeholder="Select client"
          />
        )}
        {clientMode === 'new' && (
          <>
            <TextField label="Client name" value={newClientName} onChangeText={setNewClientName} />
            <TextField label="Client phone" value={newClientPhone} onChangeText={setNewClientPhone} keyboardType="phone-pad" />
          </>
        )}
      </View>

      <Button title={saving ? 'Saving...' : 'Save vehicle'} onPress={handleSave} disabled={saving} />
      {initialVehicle && <Button title="Delete vehicle" variant="danger" onPress={handleDelete} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  clientSection: { gap: Spacing.two },
  segmented: { flexDirection: 'row', gap: Spacing.one },
  segment: {
    flex: 1,
    paddingVertical: Spacing.one + 2,
    borderRadius: Spacing.two,
    borderWidth: 1,
    alignItems: 'center',
  },
});
