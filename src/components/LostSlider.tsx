import { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors } from '@/theme';

/** Words for each step of the slider, from 0 to 1. */
export const LOST_WORDS = ['not at all', 'a little', 'somewhat', 'quite', 'very', 'properly'] as const;
const STEPS = LOST_WORDS.length - 1;

export const lostWord = (level: number) => LOST_WORDS[Math.round(Math.min(1, Math.max(0, level)) * STEPS)];

const HEIGHT = 72;
const BASE = 44;
const PAD = 14;

// Loops in the walked part at each step of the slider.
const LOOPS = [0, 0, 1, 1, 2, 3];
const LOOP_RADIUS = 12;

// The walked part: a pen line from the start to the thumb that wobbles, and
// curls into more loops the more lost you want to be.
function loopyPath(to: number, level: number) {
  if (to < 1) return `M${PAD} ${BASE} L${PAD + 0.1} ${BASE}`;
  const loops = LOOPS[Math.round(level * STEPS)];
  const points: [number, number][] = [];
  const wobble = 3 + level * 5;
  const lineAt = (x: number) => BASE - wobble * Math.sin(((x - PAD) / Math.max(to, 1)) * Math.PI);
  const centres = Array.from({ length: loops }, (_, i) => PAD + (to * (i + 1)) / (loops + 1));

  let x = PAD;
  for (const centre of [...centres, PAD + to]) {
    for (; x < centre; x += 3) points.push([x, lineAt(x)]);
    if (centre === PAD + to) break;
    // One loop: up the right side, over the top and down, crossing its start.
    const y0 = lineAt(centre);
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * 2 * Math.PI;
      points.push([
        centre + LOOP_RADIUS * 1.25 * Math.sin(t) + (i / 24) * 6,
        y0 - LOOP_RADIUS * (1 - Math.cos(t)),
      ]);
    }
    x = centre + 6;
  }
  points.push([PAD + to, BASE]);
  return `M${points.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join(' L')}`;
}

// The road ahead: an easy S from the thumb to the end.
function aheadPath(from: number, width: number) {
  const x0 = PAD + from;
  const x1 = width - PAD;
  const span = Math.max(x1 - x0, 0);
  if (span < 4) return null;
  return (
    `M${x0.toFixed(1)} ${BASE} C${(x0 + span * 0.3).toFixed(1)} ${BASE + 10} ${(x0 + span * 0.12).toFixed(1)} ${BASE - 30} ` +
    `${(x0 + span * 0.42).toFixed(1)} ${BASE - 30} S${(x0 + span * 0.8).toFixed(1)} ${BASE - 22} ${x1.toFixed(1)} ${BASE - 22}`
  );
}

type Props = {
  value: number;
  /** Called when the finger lifts, with the level snapped to a step. The parent owns the value. */
  onChange: (level: number) => void;
};

/** "how lost?": a 0 to 1 level, drawn as a line that gets loopier. */
export default function LostSlider({ value, onChange }: Props) {
  const [width, setWidth] = useState(0);
  // While a finger is down, the level it points at; otherwise follow `value`.
  const [dragLevel, setDragLevel] = useState<number | null>(null);
  const level = dragLevel ?? value;

  const levelAt = (x: number) => {
    const track = width - PAD * 2;
    return track > 0 ? Math.min(1, Math.max(0, (x - PAD) / track)) : 0;
  };
  const snap = (l: number) => Math.round(l * STEPS) / STEPS;

  const onGrant = (e: GestureResponderEvent) => setDragLevel(levelAt(e.nativeEvent.locationX));
  const onMove = (e: GestureResponderEvent) => setDragLevel(levelAt(e.nativeEvent.locationX));
  const onRelease = (e: GestureResponderEvent) => {
    setDragLevel(null);
    onChange(snap(levelAt(e.nativeEvent.locationX)));
  };

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const track = Math.max(width - PAD * 2, 0);
  const thumb = level * track;
  const ahead = width > 0 ? aheadPath(thumb, width) : null;

  const onAccessibilityAction = (e: AccessibilityActionEvent) => {
    const delta = e.nativeEvent.actionName === 'increment' ? 1 : e.nativeEvent.actionName === 'decrement' ? -1 : 0;
    if (delta) onChange(Math.min(1, Math.max(0, snap(value) + delta / STEPS)));
  };

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="how lost do you want to get?"
      accessibilityValue={{ text: lostWord(level) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAccessibilityAction}
    >
      <View style={styles.labels}>
        <Text style={styles.label}>how lost?</Text>
        <Text style={styles.label}>{lostWord(level)}</Text>
      </View>
      <View style={styles.track} onLayout={onLayout}>
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            {ahead && <Path d={ahead} fill="none" stroke={colors.faint} strokeWidth={4} strokeLinecap="round" />}
            <Path
              d={loopyPath(thumb, level)}
              fill="none"
              stroke={colors.blue}
              strokeWidth={4.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Circle cx={PAD + thumb} cy={BASE} r={12} fill={colors.blue} />
          </Svg>
        )}
        {/* Takes the touches, so locationX is always measured from the track's left edge. */}
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={onGrant}
          onResponderMove={onMove}
          onResponderRelease={onRelease}
          onResponderTerminate={() => setDragLevel(null)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '72%', alignSelf: 'center' },
  labels: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: PAD },
  label: { fontSize: 17, color: colors.muted },
  track: { height: HEIGHT },
});
