import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import {
  Animated,
  Platform,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

import { WANDER_STOPS, wanderStopIndex } from '@/lib/wanderStops';
import { colors } from '@/theme';

const HEIGHT = 40;
const INSET = 3;
const LAST = WANDER_STOPS.length - 1;

const tick = () => {
  Haptics.selectionAsync().catch(() => undefined);
};

type Props = {
  /** The planner level, 0 to 1; shown on the nearest stop. */
  value: number;
  /** Called when a stop is picked, with its level. The parent owns the value. */
  onChange: (level: number) => void;
  /** What the choice costs, beside the label. `highlight` is drawn in blue. */
  detail?: { highlight?: string; text: string };
};

/** "wander": a segmented toggle whose white thumb slides between four stops. Tap a stop or drag along it. */
export default function WanderToggle({ value, onChange, detail }: Props) {
  const index = wanderStopIndex(value);
  const [width, setWidth] = useState(0);
  // While a finger is down, the stop under it; otherwise follow `value`.
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const shown = dragIndex ?? index;
  const [offset] = useState(() => new Animated.Value(0));
  const segment = width > 0 ? (width - INSET * 2) / WANDER_STOPS.length : 0;

  useEffect(() => {
    if (segment <= 0) return;
    Animated.spring(offset, {
      toValue: shown * segment,
      speed: 22,
      bounciness: 5,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [offset, shown, segment]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    // Put the thumb in place before the first frame, so it doesn't slide in from the left.
    if (width === 0) offset.setValue(index * ((w - INSET * 2) / WANDER_STOPS.length));
    setWidth(w);
  };

  const stopAt = (x: number) => (segment > 0 ? Math.min(LAST, Math.max(0, Math.floor((x - INSET) / segment))) : index);
  const point = (e: GestureResponderEvent) => {
    const i = stopAt(e.nativeEvent.locationX);
    if (i !== shown) tick();
    setDragIndex(i);
  };
  const onRelease = (e: GestureResponderEvent) => {
    const i = stopAt(e.nativeEvent.locationX);
    setDragIndex(null);
    if (i !== index) onChange(WANDER_STOPS[i].level);
  };

  const onAccessibilityAction = (e: AccessibilityActionEvent) => {
    const step = e.nativeEvent.actionName === 'increment' ? 1 : e.nativeEvent.actionName === 'decrement' ? -1 : 0;
    const i = Math.min(LAST, Math.max(0, index + step));
    if (i !== index) onChange(WANDER_STOPS[i].level);
  };

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="how much to wander"
      accessibilityValue={{ text: WANDER_STOPS[shown].word }}
      accessibilityHint={detail ? [detail.highlight, detail.text].filter(Boolean).join(', ') : undefined}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAccessibilityAction}
    >
      <View style={styles.head}>
        <Text style={styles.label}>wander</Text>
        {detail && (
          <Text style={styles.detail} numberOfLines={1}>
            {detail.highlight && <Text style={styles.highlight}>{detail.highlight} · </Text>}
            {detail.text}
          </Text>
        )}
      </View>

      <View style={styles.track} onLayout={onLayout}>
        {segment > 0 && (
          <Animated.View style={[styles.thumb, { width: segment, transform: [{ translateX: offset }] }]} />
        )}
        {WANDER_STOPS.map((stop, i) => (
          <View key={stop.word} style={styles.segment}>
            <Text style={[styles.word, i === shown && styles.wordOn]} numberOfLines={1}>
              {stop.word}
            </Text>
          </View>
        ))}
        {/* Takes the touches, so locationX is always measured from the track's left edge. */}
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={point}
          onResponderMove={point}
          onResponderRelease={onRelease}
          onResponderTerminate={() => setDragIndex(null)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginHorizontal: 24, marginBottom: 8 },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 12,
    paddingHorizontal: 4,
    marginBottom: 8,
  },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink },
  detail: { flexShrink: 1, fontSize: 14, color: colors.muted, fontVariant: ['tabular-nums'] },
  highlight: { color: colors.blue, fontWeight: '600' },
  track: {
    height: HEIGHT,
    flexDirection: 'row',
    padding: INSET,
    borderRadius: HEIGHT / 2,
    backgroundColor: colors.track,
  },
  thumb: {
    position: 'absolute',
    top: INSET,
    bottom: INSET,
    left: INSET,
    borderRadius: HEIGHT / 2,
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 1px 2px rgba(0, 0, 0, 0.08), 0px 3px 10px rgba(0, 0, 0, 0.1)',
  },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  word: { fontSize: 14, fontWeight: '500', color: colors.dim },
  wordOn: { color: colors.ink, fontWeight: '600' },
});
