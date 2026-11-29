import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export function EmptyState({ message }: { message: string }) {
  return (
    <ThemedText type="small" themeColor="textSecondary" style={styles.text}>
      {message}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  text: {
    textAlign: 'center',
    paddingVertical: Spacing.five,
  },
});
