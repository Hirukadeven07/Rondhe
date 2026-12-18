import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { WORDMARK_INK } from '@/brand/wordmark';
import { colors } from '@/theme';

const HEIGHT = 56;
const PRESSED_SCALE = 0.965;
/** How long the red takes to spread from the middle to the corners. */
const RED_MS = 420;
/** How long the ink takes to follow it out, pushing the red off the ends. */
const INK_MS = 440;
// The discs reach a little past the corners, so their round edges leave the pill cleanly.
const OVERSHOOT = 1.04;
/** How faded the pill is while it can't be pressed. */
const DIM_OPACITY = 0.4;

// Transforms and opacity only, so on a phone the whole press runs on the UI thread.
const native = Platform.OS !== 'web';
const outQuart = Easing.out(Easing.poly(4));

type Props = {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
  /** Put the icon after the label, e.g. an arrow on "next". */
  iconAfter?: boolean;
  disabled?: boolean;
  /** Fades the button without disabling the press, e.g. while the walk is still being planned. */
  dimmed?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

/**
 * The main button: a solid ink pill. A press spreads Rondhe red from the middle out to both
 * ends; once it gets there (and the finger is up), the ink follows it out and the red leaves
 * through the ends.
 */
export default function InkButton({ label, onPress, icon, iconAfter, disabled, dimmed, style, accessibilityHint }: Props) {
  const [size, setSize] = useState({ width: 0, height: HEIGHT });
  const [anim] = useState(() => ({
    scale: new Animated.Value(1),
    red: new Animated.Value(0),
    ink: new Animated.Value(0),
    /** 1 while a press is playing out, so both discs are hidden at rest. */
    active: new Animated.Value(0),
    fade: new Animated.Value(disabled || dimmed ? DIM_OPACITY : 1),
  }));
  // Handlers only: when the red reached the ends, and whether the finger is still down.
  const press = useRef({
    held: false,
    reached: false,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
    /** When the press that's playing will be over, in ms since the epoch. */
    until: 0,
  });

  // Fade when it can't be pressed. A press that is still playing (say "next" led to a step that
  // isn't answered yet) finishes first, so its red is never seen half faded.
  const off = !!(disabled || dimmed);
  useEffect(() => {
    const wait = off ? Math.max(0, press.current.until - Date.now()) : 0;
    const fade = Animated.timing(anim.fade, { toValue: off ? DIM_OPACITY : 1, duration: 180, delay: wait, useNativeDriver: native });
    fade.start();
    return () => fade.stop();
  }, [off, anim.fade]);

  const { width, height } = size;
  const diameter = Math.hypot(width, height) * OVERSHOOT;
  // The fraction of the discs' size at which their edge passes the ends of the pill.
  const ends = diameter > 0 ? width / diameter : 1;

  const onLayout = (e: LayoutChangeEvent) => {
    const next = e.nativeEvent.layout;
    if (next.width !== width || next.height !== height) setSize({ width: next.width, height: next.height });
  };

  const followWithInk = () => {
    Animated.timing(anim.ink, {
      toValue: 1,
      duration: INK_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: native,
    }).start(({ finished }) => {
      if (!finished) return;
      anim.active.setValue(0);
      anim.red.setValue(0);
      anim.ink.setValue(0);
    });
  };

  const onPressIn = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    clearTimeout(press.current.timer);
    for (const value of [anim.red, anim.ink]) value.stopAnimation();
    anim.red.setValue(0);
    anim.ink.setValue(0);
    anim.active.setValue(1);
    press.current.held = true;
    press.current.reached = false;
    press.current.until = Date.now() + RED_MS + INK_MS;

    Animated.timing(anim.scale, { toValue: PRESSED_SCALE, duration: 140, easing: outQuart, useNativeDriver: native }).start();
    Animated.timing(anim.red, { toValue: 1, duration: RED_MS, easing: outQuart, useNativeDriver: native }).start();

    // outQuart(t) = ends, solved for t: when the red's edge passes the ends of the pill.
    const reachMs = (1 - Math.pow(1 - Math.min(ends, 1), 1 / 4)) * RED_MS;
    press.current.timer = setTimeout(() => {
      press.current.reached = true;
      if (!press.current.held) followWithInk();
    }, reachMs);
  };

  const onPressOut = () => {
    press.current.held = false;
    Animated.spring(anim.scale, { toValue: 1, speed: 14, bounciness: 9, useNativeDriver: native }).start();
    if (press.current.reached) followWithInk();
    else press.current.until = Math.max(press.current.until, Date.now() + INK_MS);
  };

  const disc = { width: diameter, height: diameter, borderRadius: diameter / 2, left: (width - diameter) / 2, top: (height - diameter) / 2 };
  // The red goes the moment the ink has covered the ends, so no red is left on the edge.
  const redOpacity = Animated.multiply(
    anim.active,
    anim.ink.interpolate({ inputRange: [0, Math.max(ends - 0.001, 0), ends], outputRange: [1, 1, 0], extrapolate: 'clamp' }),
  );

  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      onLayout={onLayout}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.button, style]}
      hitSlop={6}
    >
      <Animated.View style={[styles.pill, { opacity: anim.fade, transform: [{ scale: anim.scale }] }]}>
        <View style={styles.clip}>
          {width > 0 && (
            <>
              <Animated.View
                style={[styles.disc, disc, { backgroundColor: WORDMARK_INK, opacity: redOpacity, transform: [{ scale: anim.red }] }]}
              />
              <Animated.View
                style={[styles.disc, disc, { backgroundColor: colors.ink, opacity: anim.active, transform: [{ scale: anim.ink }] }]}
              />
            </>
          )}
          <View style={styles.content}>
            {!iconAfter && icon}
            <Text style={styles.label} numberOfLines={1}>
              {label}
            </Text>
            {iconAfter && icon}
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { height: HEIGHT },
  // The shadow sits outside the clip: a clipping view can cut its own shadow off on iOS.
  pill: { flex: 1, borderRadius: HEIGHT / 2, backgroundColor: colors.ink, boxShadow: '0px 6px 18px rgba(21, 20, 19, 0.22)' },
  clip: { flex: 1, borderRadius: HEIGHT / 2, overflow: 'hidden' },
  disc: { position: 'absolute' },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 24 },
  label: { fontSize: 18, fontWeight: '600', color: colors.paper, letterSpacing: -0.1 },
});
