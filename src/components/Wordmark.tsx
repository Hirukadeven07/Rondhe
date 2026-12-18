import { memo } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import {
  WORDMARK_GROUPS,
  WORDMARK_INK,
  WORDMARK_SLANT,
  WORDMARK_STROKE,
  WORDMARK_VIEWBOX,
} from "@/brand/wordmark";

type Props = {
  /** Height in points; the width follows the banner's proportions. */
  height?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

/** The red "Rondhe" signature from the banner, drawn with the same felt-marker passes. */
function Wordmark({ height = 60, color = WORDMARK_INK, style }: Props) {
  const { x, y, width: vw, height: vh } = WORDMARK_VIEWBOX;
  const s = WORDMARK_STROKE;
  return (
    // The role sits on a View: on web, react-native-svg would render an Svg
    // with a header role as an <h1> instead of an <svg>.
    <View
      style={style}
      accessible
      accessibilityRole="header"
      accessibilityLabel="Rondhe"
    >
      <Svg
        width={(height * vw) / vh}
        height={height}
        viewBox={`${x} ${y} ${vw} ${vh}`}
      >
        <G
          fill="none"
          stroke={color}
          strokeWidth={s}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <G transform={WORDMARK_SLANT}>
            {WORDMARK_GROUPS.map((group, g) => (
              <G key={g} transform={group.transform}>
                {group.strokes.map((d, i) => (
                  <G key={i}>
                    <Path d={d} />
                    <Path
                      d={d}
                      strokeWidth={s * 0.6}
                      transform="translate(1.9 -1.4)"
                    />
                    <Path
                      d={d}
                      strokeWidth={s * 0.45}
                      transform="translate(-1.5 1.3)"
                    />
                  </G>
                ))}
              </G>
            ))}
          </G>
        </G>
      </Svg>
    </View>
  );
}

export default memo(Wordmark);
