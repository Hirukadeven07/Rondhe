import { memo } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { colors } from '@/theme';

// Hand-drawn line icons on a 24-unit grid, loose enough to sit next to the
// marker lettering.

// An Archimedean spiral, the mark for "something nice here".
const spiral = (() => {
  const points: string[] = [];
  const turns = 2.6;
  for (let i = 0; i <= 64; i++) {
    const t = (i / 64) * turns * 2 * Math.PI;
    const r = 0.9 + (t / (turns * 2 * Math.PI)) * 8.6;
    points.push(`${(12 + r * Math.cos(t)).toFixed(2)} ${(12 + r * Math.sin(t)).toFixed(2)}`);
  }
  return `M${points.join(' L')} C20 18 18 21 15 22`;
})();

const PATHS = {
  plus: ['M12 3.5 C12 9 12.1 15 12.3 20.5', 'M3.5 12.3 C9 11.9 15 11.8 20.5 12'],
  close: ['M5 5 C10 10 14 14 19 19.2', 'M19 5 C14 10 10 14 4.8 19'],
  locate: ['M21 3 L3.2 10.6 L11 12.9 L13.3 20.8 Z'],
  search: ['M10 3.5 C5.5 3.5 3.4 7 3.6 10.2 C3.9 14 7 16.4 10.4 16.2 C14 16 16.5 13 16.3 9.6 C16 6 13.4 3.5 10 3.5', 'M15 15 C17 17 18.6 18.7 20.6 20.8'],
  arrowUp: ['M12 21 C12 15 12 9.5 12.1 4', 'M6.2 9.6 C8.2 7.6 10 5.8 12.1 3.6 C14 5.6 16 7.6 17.9 9.7'],
  turnRight: ['M6.5 21.5 C6.5 17 6.4 13.5 6.8 11 C7.3 8.3 9 7.2 12 7.1 C14.5 7 17 7.1 19.5 7.2', 'M15.6 3.1 C17 4.6 18.3 5.8 19.8 7.2 C18.3 8.7 17 10 15.4 11.4'],
  slightRight: ['M8 21.5 C8 17 8 14.5 9 12.5 C10.5 10 13.5 7.8 17.5 5', 'M12.6 4.2 C14.5 4.4 16.2 4.6 18 4.7 C17.7 6.5 17.5 8.2 17.4 10'],
  sharpRight: ['M7 3 C7 8 7 13 7.4 15 C8 18 11 19 17.5 13.5', 'M12.6 13.2 C14.4 13.3 16.2 13.4 17.9 13.2 C17.9 15 18 16.8 18 18.5'],
  uturn: ['M7 21.5 C7 16 6.8 12 7 9.2 C7.3 5 10 3.2 12.5 3.3 C15.2 3.4 17.4 5.4 17.4 9 C17.4 11.5 17.4 13.5 17.4 15.5', 'M13.6 12 C14.9 13.4 16.2 14.7 17.4 16 C18.7 14.6 20 13.3 21.2 12'],
  arrive: ['M6 21.5 C6 15 6.1 9 6.3 3', 'M6.3 3.4 C9.5 2.4 12 4.8 15 4 C16.5 3.6 17.7 3.2 19 2.8 C18.9 6 18.9 8.3 18.9 11 C15.6 12 13 9.6 10 10.6 C8.6 11 7.4 11.4 6.3 11.8'],
  spiral: [spiral],
  worship: ['M5.5 21 C5.5 17 5.4 14 5.6 11 C7.8 9.3 10 7.6 12 6 C14 7.6 16.2 9.3 18.4 11 C18.5 14 18.5 17 18.5 21', 'M10 21 C10 19 9.9 17.4 10.2 16.3 C10.8 14.4 13.2 14.4 13.8 16.3 C14.1 17.4 14 19 14 21', 'M12 6 C12 4.5 12 3.3 12.1 1.8', 'M10.3 3.3 C11.4 3.2 12.6 3.2 13.8 3.3', 'M3.8 21.2 C9 21 15 21 20.2 21.1'],
  history: ['M3.5 20.8 C9 20.6 15 20.6 20.5 20.8', 'M7 18.5 C7 15 7 12 7.1 9.4', 'M12 18.5 C12 15 12 12 12.1 9.4', 'M17 18.5 C17 15 17 12 17.1 9.4', 'M3.6 8.2 C6.5 6.6 9.2 5 12 3.3 C14.8 5 17.6 6.6 20.4 8.3 C15 8.4 9 8.3 3.6 8.2'],
  art: ['M12 3.2 C6.5 3.2 3.2 7 3.3 11.4 C3.4 16.2 7.3 20.2 11.4 19.6 C13.7 19.3 12.2 16.6 13.8 15.4 C15.3 14.3 20.8 16.3 20.8 11 C20.8 6.6 17.2 3.2 12 3.2', 'M8 9.6 C8.3 9.3 8.6 9.4 8.6 9.8', 'M12 7.2 C12.3 6.9 12.6 7 12.6 7.4', 'M16 9.6 C16.3 9.3 16.6 9.4 16.6 9.8'],
  park: ['M12 21.5 C12 18.5 12 16 12.1 13.5', 'M12 14.5 C8.2 14.8 5.6 12.6 6.4 9.8 C5.3 6.8 8 4 10.8 4.8 C12.6 2.6 16.4 3.2 17 6.2 C19.6 7.2 19.6 11.4 17.2 12.6 C16 14.2 14 14.6 12 14.5'],
  water: ['M2.8 8.5 C5 6.6 7 6.6 9 8.5 C11 10.4 13 10.4 15 8.5 C17 6.6 19 6.6 21.2 8.5', 'M2.8 13.5 C5 11.6 7 11.6 9 13.5 C11 15.4 13 15.4 15 13.5 C17 11.6 19 11.6 21.2 13.5', 'M2.8 18.5 C5 16.6 7 16.6 9 18.5 C11 20.4 13 20.4 15 18.5 C17 16.6 19 16.6 21.2 18.5'],
  view: ['M2.2 20 C4.6 16 6.8 12.6 9 9 C10.4 11.2 11.6 13 13 15.2 C14 13.8 15 12.3 16 11 C18 14 20 17 21.8 20 C15 20.1 8.6 20.1 2.2 20'],
  market: ['M3.6 9.2 C9 9 15 9 20.4 9.2 C19.8 13 19.2 16.6 18.4 20.4 C14 20.6 10 20.6 5.6 20.4 C4.8 16.6 4.2 13 3.6 9.2', 'M8 9 C9 7.2 10 5.6 11 3.8', 'M16 9 C15 7.2 14 5.6 13 3.8'],
  yours: ['M12 20.2 C5.6 15.8 3.2 12 4 8.6 C4.8 5.2 9.4 4.2 12 8 C14.6 4.2 19.2 5.2 20 8.6 C20.8 12 18.4 15.8 12 20.2'],
  eye: ['M1.8 12 C5.8 6.2 18.2 6.2 22.2 12 C18.2 17.8 5.8 17.8 1.8 12'],
  pin: ['M12 2.6 C8.6 2.6 7.2 5.4 7.8 7.6 C8.4 9.8 10.6 10.6 12.4 10.4 C14.6 10.2 16.4 8.4 16.2 6 C16 3.8 14.4 2.6 12 2.6', 'M12 10.6 C12 14.4 11.8 18 11.9 21.6'],
} as const;

export type IconName = keyof typeof PATHS;

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Flip left to right, for the left-hand turn arrows. */
  mirrored?: boolean;
  style?: StyleProp<ViewStyle>;
};

function Icon({ name, size = 24, color = colors.ink, strokeWidth = 1.7, mirrored, style }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <G
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        transform={mirrored ? 'translate(24 0) scale(-1 1)' : undefined}
      >
        {PATHS[name].map((d, i) => (
          <Path key={i} d={d} />
        ))}
        {name === 'eye' && <Circle cx={12} cy={12} r={2.8} />}
      </G>
    </Svg>
  );
}

export default memo(Icon);
