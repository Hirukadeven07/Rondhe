import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { scribblePill } from '@/brand/scribble';
import HandText from '@/components/HandText';
import { colors } from '@/theme';

type Props = {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  /** Greys the ink without disabling the press, e.g. while still loading. */
  dimmed?: boolean;
  seed?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

/** A marker-drawn pill with a hand-lettered label: the app's main buttons. */
export default function HandButton({ label, onPress, icon, disabled, dimmed, seed = 3, style, accessibilityHint }: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  const outline = useMemo(
    () => (size.width > 0 ? scribblePill(size.width, size.height, { seed }) : null),
    [size.width, size.height, seed],
  );
  const ink = disabled || dimmed ? colors.faint : colors.ink;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      onLayout={onLayout}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, style]}
      hitSlop={6}
    >
      {outline && (
        <Svg style={StyleSheet.absoluteFill} width={size.width} height={size.height}>
          <Path d={outline} fill="none" stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
        </Svg>
      )}
      <View style={styles.content}>
        {icon}
        <HandText size={26} color={disabled || dimmed ? colors.muted : colors.ink} weight={8}>
          {label}
        </HandText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 240,
    height: 74,
    paddingHorizontal: 34,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { transform: [{ scale: 0.97 }] },
  content: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
