import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import MapView from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { WORDMARK_INK } from '@/brand/wordmark';
import Icon from '@/components/Icon';
import InkButton from '@/components/InkButton';
import { regionAround } from '@/lib/core';
import type { Coordinate } from '@/lib/geo';
import { thanksLine } from '@/lib/suggestSteps';
import { colors } from '@/theme';

const native = Platform.OS !== 'web';
const TICK = 92;
const MARKER = 34;
const outBack = Easing.out(Easing.back(1.7));

type Props = {
  what: string;
  street: string | null;
  coordinate: Coordinate;
  onDone: () => void;
};

/** What you see once a suggestion is saved: a red tick, a line about it, and its pin dropping onto the map. */
export default function SuggestThanks({ what, street, coordinate, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const [anim] = useState(() => ({
    enter: new Animated.Value(0),
    tick: new Animated.Value(0),
    draw: new Animated.Value(0),
    marker: new Animated.Value(0),
  }));
  const line = thanksLine(what, street);

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const timing = (value: Animated.Value, duration: number, easing: (t: number) => number, delay = 0) =>
      Animated.timing(value, { toValue: 1, duration, easing, delay, useNativeDriver: native });
    const all = Animated.parallel([
      timing(anim.enter, 320, Easing.out(Easing.cubic)),
      timing(anim.tick, 400, outBack, 120),
      timing(anim.draw, 400, Easing.out(Easing.cubic), 420),
      timing(anim.marker, 450, outBack, 900),
    ]);
    all.start();
    return () => all.stop();
  }, [anim]);

  return (
    <Animated.View
      style={[
        styles.screen,
        { paddingTop: insets.top + 110, paddingBottom: Math.max(insets.bottom, 16) + 8 },
        {
          opacity: anim.enter,
          transform: [{ translateY: anim.enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
        },
      ]}
    >
      <View style={styles.middle}>
        <Animated.View style={[styles.tick, { transform: [{ scale: anim.tick }] }]}>
          <Svg width={TICK} height={TICK} viewBox="0 0 92 92">
            <Path
              d="M27 47 L40 60 L66 33"
              fill="none"
              stroke={colors.paper}
              strokeWidth={7}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
          {/* A red cover slides off to the right, so the tick looks drawn from left to right. */}
          <Animated.View
            style={[
              styles.tickCover,
              { transform: [{ translateX: anim.draw.interpolate({ inputRange: [0, 1], outputRange: [0, 72] }) }] },
            ]}
          />
        </Animated.View>

        <Text style={styles.title} accessibilityRole="header">
          thanks.
        </Text>
        <Text style={styles.line}>
          {line.before}
          <Text style={styles.what}>{line.what}</Text>
          {line.after}
        </Text>

        <View style={styles.map}>
          <MapView
            style={StyleSheet.absoluteFill}
            initialRegion={regionAround(coordinate, 0.004)}
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
            toolbarEnabled={false}
            liteMode
          />
          <Animated.View
            style={[
              styles.marker,
              {
                opacity: anim.marker.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 1, 1] }),
                transform: [
                  { translateY: anim.marker.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) },
                  { scale: anim.marker.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                ],
              },
            ]}
          >
            <Icon name="yours" size={18} color={colors.paper} strokeWidth={2.2} />
          </Animated.View>
        </View>
        <Text style={styles.hint}>it&apos;ll show up on walks as one of yours.</Text>
      </View>

      <InkButton label="done" onPress={onDone} style={styles.done} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.paper, paddingHorizontal: 30 },
  middle: { flex: 1, alignItems: 'center' },
  tick: {
    width: TICK,
    height: TICK,
    borderRadius: TICK / 2,
    backgroundColor: WORDMARK_INK,
    overflow: 'hidden',
  },
  tickCover: { position: 'absolute', top: 0, bottom: 0, left: 22, width: 70, backgroundColor: WORDMARK_INK },
  title: { fontSize: 34, fontWeight: '600', letterSpacing: -0.8, color: colors.ink, marginTop: 26, marginBottom: 12 },
  line: { fontSize: 16, lineHeight: 23, color: colors.dim, textAlign: 'center', maxWidth: 300 },
  what: { color: colors.ink, fontWeight: '600' },
  map: {
    alignSelf: 'stretch',
    height: 150,
    marginTop: 28,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: colors.track,
    pointerEvents: 'none',
  },
  marker: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: MARKER,
    height: MARKER,
    marginLeft: -MARKER / 2,
    marginTop: -MARKER / 2,
    borderRadius: MARKER / 2,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 3px 10px rgba(0, 0, 0, 0.25)',
  },
  hint: { fontSize: 13, lineHeight: 18, color: colors.muted, marginTop: 10, textAlign: 'center' },
  done: { alignSelf: 'stretch', marginHorizontal: -6 },
});
