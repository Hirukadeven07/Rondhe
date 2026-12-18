import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import MapView from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Mask, Path } from 'react-native-svg';

import { TICK_CENTRE, TICK_CENTRE_LENGTH, TICK_OUTLINE, TICK_VIEWBOX } from '@/brand/tick';
import { WORDMARK_INK } from '@/brand/wordmark';
import Icon from '@/components/Icon';
import InkButton from '@/components/InkButton';
import { regionAround } from '@/lib/core';
import type { Coordinate } from '@/lib/geo';
import { thanksLine } from '@/lib/suggestSteps';
import { colors } from '@/theme';

const native = Platform.OS !== 'web';
const TICK_WIDTH = 168;
const TICK_HEIGHT = (TICK_WIDTH * 120) / 200;
const MARKER = 34;
/** How long the brush takes from the left end of the tick to its tip. */
const BRUSH_MS = 700;
const BRUSH_DELAY = 220;
const outBack = Easing.out(Easing.back(1.7));
// A pen flick: eases into the short down-stroke, whips along the long stroke, settles at the tip.
const flick = Easing.bezier(0.42, 0, 0.12, 1);

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Props = {
  what: string;
  street: string | null;
  coordinate: Coordinate;
  onDone: () => void;
};

/**
 * What you see once a suggestion is saved: the red tick brushed on from left to right, a line
 * about the place, and its pin dropping onto the map.
 */
export default function SuggestThanks({ what, street, coordinate, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const [anim] = useState(() => ({
    enter: new Animated.Value(0),
    brush: new Animated.Value(0),
    pop: new Animated.Value(0),
    text: new Animated.Value(0),
    map: new Animated.Value(0),
    marker: new Animated.Value(0),
  }));
  const line = thanksLine(what, street);

  useEffect(() => {
    const timing = (value: Animated.Value, duration: number, easing: (t: number) => number, delay = 0, useNativeDriver = native) =>
      Animated.timing(value, { toValue: 1, duration, easing, delay, useNativeDriver });
    const all = Animated.parallel([
      timing(anim.enter, 320, Easing.out(Easing.cubic)),
      // The dash offset of an SVG stroke can't run on the native driver.
      timing(anim.brush, BRUSH_MS, flick, BRUSH_DELAY, false),
      timing(anim.pop, 300, Easing.inOut(Easing.quad), BRUSH_DELAY + BRUSH_MS - 20),
      timing(anim.text, 340, Easing.out(Easing.cubic), 700),
      timing(anim.map, 320, Easing.out(Easing.cubic), 820),
      timing(anim.marker, 450, outBack, 1150),
    ]);
    all.start();
    // The buzz lands as the brush reaches the tip.
    const buzz = setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }, BRUSH_DELAY + BRUSH_MS - 60);
    return () => {
      all.stop();
      clearTimeout(buzz);
    };
  }, [anim]);

  const rise = (value: Animated.Value, by: number) => ({
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [by, 0] }) }],
  });

  return (
    <Animated.View
      style={[
        styles.screen,
        { paddingTop: insets.top + 110, paddingBottom: Math.max(insets.bottom, 16) + 8 },
        rise(anim.enter, 24),
      ]}
    >
      <View style={styles.middle}>
        <Animated.View
          style={{ transform: [{ scale: anim.pop.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1, 1.045, 1] }) }] }}
          accessible
          accessibilityRole="image"
          accessibilityLabel="sent"
        >
          <Svg width={TICK_WIDTH} height={TICK_HEIGHT} viewBox={TICK_VIEWBOX}>
            <Defs>
              {/* A thick round brush runs along the tick's centre line, revealing the red under it. */}
              <Mask id="tickBrush" maskUnits="userSpaceOnUse" x={-20} y={-20} width={240} height={160}>
                <AnimatedPath
                  d={TICK_CENTRE}
                  fill="none"
                  stroke="#fff"
                  strokeWidth={40}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={[TICK_CENTRE_LENGTH, TICK_CENTRE_LENGTH]}
                  strokeDashoffset={anim.brush.interpolate({ inputRange: [0, 1], outputRange: [TICK_CENTRE_LENGTH, 0] })}
                  strokeOpacity={anim.brush.interpolate({ inputRange: [0, 0.001, 1], outputRange: [0, 1, 1] })}
                />
              </Mask>
            </Defs>
            <Path d={TICK_OUTLINE} fill={WORDMARK_INK} mask="url(#tickBrush)" />
          </Svg>
        </Animated.View>

        <Animated.View style={[styles.words, rise(anim.text, 12)]}>
          <Text style={styles.title} accessibilityRole="header">
            thanks.
          </Text>
          <Text style={styles.line}>
            {line.before}
            <Text style={styles.what}>{line.what}</Text>
            {line.after}
          </Text>
        </Animated.View>

        <Animated.View style={[styles.map, { opacity: anim.map }]}>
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
        </Animated.View>
        <Animated.Text style={[styles.hint, { opacity: anim.map }]}>it&apos;ll show up on walks as one of yours.</Animated.Text>
      </View>

      <InkButton label="done" onPress={onDone} style={styles.done} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.paper, paddingHorizontal: 30 },
  middle: { flex: 1, alignItems: 'center' },
  words: { alignItems: 'center' },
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
