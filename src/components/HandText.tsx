import { memo, useMemo } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { layoutHand } from '@/brand/hand';
import { colors } from '@/theme';

type Props = {
  children: string;
  /** Height of a capital letter, in points. */
  size?: number;
  color?: string;
  /** Marker thickness, in glyph units (the brand sheet uses 9). */
  weight?: number;
  style?: StyleProp<ViewStyle>;
};

// Ascender (y 20) to baseline (y 120) is 100 glyph units.
const CAP_UNITS = 100;

/**
 * Text written in the Rondhe Hand marker alphabet. Each stroke is drawn
 * three times, slightly offset and thinner, so the ink edge is uneven like a
 * felt pen. Screen readers get the plain text.
 */
function HandText({ children, size = 28, color = colors.ink, weight = 9, style }: Props) {
  const layout = useMemo(() => layoutHand(children), [children]);
  const { x, y, width, height } = layout.viewBox;
  const scale = size / CAP_UNITS;

  return (
    <Svg
      width={width * scale}
      height={height * scale}
      viewBox={`${x} ${y} ${width} ${height}`}
      style={style}
      accessible
      accessibilityRole="text"
      accessibilityLabel={children}
    >
      <G fill="none" stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round">
        {layout.strokes.map(({ d, transform }, i) => (
          <G key={i} transform={transform}>
            <Path d={d} />
            <Path d={d} strokeWidth={weight * 0.6} transform="translate(1.9 -1.4)" />
            <Path d={d} strokeWidth={weight * 0.45} transform="translate(-1.5 1.3)" />
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default memo(HandText);
