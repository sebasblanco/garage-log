import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

type Variant = 'primary' | 'secondary' | 'danger';

export function Button({
  title,
  variant = 'primary',
  style,
  ...rest
}: PressableProps & { title: string; variant?: Variant }) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const backgroundColor =
    variant === 'primary' ? colors.tint : variant === 'danger' ? colors.danger : colors.backgroundElement;
  const textColor = variant === 'secondary' ? colors.text : colors.tintOn;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.base,
        { backgroundColor, opacity: pressed ? 0.8 : 1 },
        style as object,
      ]}
      {...rest}>
      <ThemedText type="smallBold" style={{ color: textColor }}>
        {title}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: Spacing.two + 2,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
