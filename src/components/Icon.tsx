import { memo } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { colors } from '@/theme';

// Line icons on a 24-unit grid. The controls are drawn loose, by hand; the
// kinds of stop are clean lines, each with one detail that can take an accent.

const PATHS = {
  plus: ['M12 3.5 C12 9 12.1 15 12.3 20.5', 'M3.5 12.3 C9 11.9 15 11.8 20.5 12'],
  close: ['M5 5 C10 10 14 14 19 19.2', 'M19 5 C14 10 10 14 4.8 19'],
  locate: ['M21 3 L3.2 10.6 L11 12.9 L13.3 20.8 Z'],
  search: ['M10 3.5 C5.5 3.5 3.4 7 3.6 10.2 C3.9 14 7 16.4 10.4 16.2 C14 16 16.5 13 16.3 9.6 C16 6 13.4 3.5 10 3.5', 'M15 15 C17 17 18.6 18.7 20.6 20.8'],
  arrowRight: ['M3 12.1 C9 12 14.5 12 20 11.9', 'M14.4 6.2 C16.4 8.2 18.2 10 20.4 12 C18.4 14 16.4 16 14.3 17.9'],
  camera: [
    'M3.4 8.2 C5 8.1 6.4 8.1 7.4 8.1 C8 7 8.6 6 9.2 5.2 C11 5.1 13 5.1 14.8 5.2 C15.4 6 16 7 16.6 8.1 C17.8 8.1 19.2 8.1 20.6 8.2 C20.7 12 20.7 15.6 20.5 19.2 C15 19.4 9 19.4 3.5 19.2 C3.3 15.6 3.3 12 3.4 8.2',
    'M12 10 C10 10 8.8 11.5 8.9 13.2 C9 15 10.4 16.2 12.1 16.1 C13.9 16 15.2 14.6 15.1 13 C15 11.3 13.7 10 12 10',
  ],
  image: [
    'M3.6 5.2 C9 5 15 5 20.4 5.2 C20.6 9.8 20.6 14.4 20.4 19 C15 19.2 9 19.2 3.6 19 C3.4 14.4 3.4 9.8 3.6 5.2',
    'M4 17.6 C6 15.6 7.6 14 9.2 12.4 C10.6 13.8 11.8 15 13 16.2 C14 15.2 15 14.2 16 13.2 C17.4 14.6 18.7 15.9 20 17.2',
    'M8.4 8.4 C9.2 8.2 9.8 8.8 9.6 9.6 C9.4 10.4 8.4 10.6 7.9 10 C7.4 9.4 7.7 8.6 8.4 8.4',
  ],
  arrowUp: ['M12 21 C12 15 12 9.5 12.1 4', 'M6.2 9.6 C8.2 7.6 10 5.8 12.1 3.6 C14 5.6 16 7.6 17.9 9.7'],
  turnRight: ['M6.5 21.5 C6.5 17 6.4 13.5 6.8 11 C7.3 8.3 9 7.2 12 7.1 C14.5 7 17 7.1 19.5 7.2', 'M15.6 3.1 C17 4.6 18.3 5.8 19.8 7.2 C18.3 8.7 17 10 15.4 11.4'],
  slightRight: ['M8 21.5 C8 17 8 14.5 9 12.5 C10.5 10 13.5 7.8 17.5 5', 'M12.6 4.2 C14.5 4.4 16.2 4.6 18 4.7 C17.7 6.5 17.5 8.2 17.4 10'],
  sharpRight: ['M7 3 C7 8 7 13 7.4 15 C8 18 11 19 17.5 13.5', 'M12.6 13.2 C14.4 13.3 16.2 13.4 17.9 13.2 C17.9 15 18 16.8 18 18.5'],
  uturn: ['M7 21.5 C7 16 6.8 12 7 9.2 C7.3 5 10 3.2 12.5 3.3 C15.2 3.4 17.4 5.4 17.4 9 C17.4 11.5 17.4 13.5 17.4 15.5', 'M13.6 12 C14.9 13.4 16.2 14.7 17.4 16 C18.7 14.6 20 13.3 21.2 12'],
  arrive: ['M6 21.5 C6 15 6.1 9 6.3 3', 'M6.3 3.4 C9.5 2.4 12 4.8 15 4 C16.5 3.6 17.7 3.2 19 2.8 C18.9 6 18.9 8.3 18.9 11 C15.6 12 13 9.6 10 10.6 C8.6 11 7.4 11.4 6.3 11.8'],
  sparkle: ['M12 3c.8 5.4 3.6 8.2 9 9-5.4.8-8.2 3.6-9 9-.8-5.4-3.6-8.2-9-9 5.4-.8 8.2-3.6 9-9Z'],
  worship: ['M5 21V11.2L12 5.5l7 5.7V21', 'M10 21v-3.6a2 2 0 0 1 4 0V21', 'M12 5.5V2.2', 'M3.5 21h17'],
  history: ['M3.5 8.6 12 3.6l8.5 5Z', 'M7 11v6.5M12 11v6.5M17 11v6.5', 'M3.5 20.5h17'],
  art: ['M12 3.2a8.8 8.8 0 1 0 0 17.6c1.3 0 1.9-.9 1.9-1.9 0-1.2-1-1.6-1-2.7 0-1 .8-1.8 1.8-1.8h2a4.2 4.2 0 0 0 4.2-4.2c0-4.1-4-7-8.9-7Z', 'M8 11.2h.01M9.6 7.4h.01M14.3 7.4h.01'],
  park: ['M12 3.6a5.6 5.6 0 0 0-5.6 5.6 5.6 5.6 0 0 0 5.6 5.6 5.6 5.6 0 0 0 5.6-5.6A5.6 5.6 0 0 0 12 3.6', 'M12 14.8V21M9 21h6'],
  water: ['M3 8c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 3-1.4 4.5 0 3 1.4 4.5 0', 'M3 13c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 3-1.4 4.5 0 3 1.4 4.5 0', 'M3 18c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 3-1.4 4.5 0 3 1.4 4.5 0'],
  view: ['M2.8 19.5 9 9.5l4 6 2.6-3.6 5.6 7.6Z', 'M17.2 4.4a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8'],
  market: ['M3.8 9.2h16.4l-1.6 10.6H5.4Z', 'M8.4 9.2 11 4.2M15.6 9.2 13 4.2'],
  yours: ['M12 20s-7.6-4.6-7.6-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.6 2.5C19.6 15.4 12 20 12 20Z'],
  eye: ['M1.8 12 C5.8 6.2 18.2 6.2 22.2 12 C18.2 17.8 5.8 17.8 1.8 12'],
  pin: ['M12 2.6a4.6 4.6 0 1 0 0 9.2 4.6 4.6 0 0 0 0-9.2', 'M12 11.8v9.6'],
} as const;

export type IconName = keyof typeof PATHS;

/** For each kind of stop, the one path that takes the accent colour. */
const ACCENT: Partial<Record<IconName, number>> = {
  worship: 1,
  history: 0,
  art: 1,
  view: 1,
  park: 0,
  water: 0,
  market: 1,
  sparkle: 0,
  yours: 0,
};

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Flip left to right, for the left-hand turn arrows. */
  mirrored?: boolean;
  /** Colour for the icon's one accent detail, if it has one, e.g. the door of a place of worship. */
  accent?: string;
  style?: StyleProp<ViewStyle>;
};

function Icon({ name, size = 24, color = colors.ink, strokeWidth = 1.7, mirrored, accent, style }: Props) {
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
          <Path key={i} d={d} stroke={accent && ACCENT[name] === i ? accent : undefined} />
        ))}
        {name === 'eye' && <Circle cx={12} cy={12} r={2.8} />}
      </G>
    </Svg>
  );
}

export default memo(Icon);
