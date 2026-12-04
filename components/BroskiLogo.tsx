import React from 'react';
import { View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';

interface Props {
  size?: number;
  /** Draw the rounded charcoal tile behind the mark (default true). */
  plate?: boolean;
}

/**
 * Gym Broski mark: a bold geometric "G" and "B" monogram threaded by a
 * horizontal barbell. Electric green glyphs with a dark keyline sit over a
 * white dumbbell, so the logo stays legible from a 48px favicon up to splash
 * scale.
 *
 * The geometry mirrors `assets/brand/logo-mark.svg` exactly — keep them in
 * sync so the in-app mark and the launcher icons never drift apart.
 */
export function BroskiLogo({ size = 64, plate = true }: Props) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        {plate ? (
          <>
            <Rect x={0} y={0} width={64} height={64} rx={15} fill="#0D1117" />
            <Rect
              x={0.5}
              y={0.5}
              width={63}
              height={63}
              rx={14.5}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth={1}
            />
          </>
        ) : null}

        {/* Barbell silhouette (white) */}
        <Line
          x1={9}
          y1={32}
          x2={55}
          y2={32}
          stroke="#FFFFFF"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <Line
          x1={7.5}
          y1={23.5}
          x2={7.5}
          y2={40.5}
          stroke="#FFFFFF"
          strokeWidth={7}
          strokeLinecap="round"
        />
        <Line
          x1={56.5}
          y1={23.5}
          x2={56.5}
          y2={40.5}
          stroke="#FFFFFF"
          strokeWidth={7}
          strokeLinecap="round"
        />

        {/* Glyph keyline so the letters separate from the white bar */}
        <Path
          d="M27.1 24.7 A9.5 9.5 0 1 0 27.1 39.3"
          stroke="#0D1117"
          strokeWidth={8.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M20 32 H29"
          stroke="#0D1117"
          strokeWidth={8.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M35 19 H41.5 A6.5 6.5 0 0 1 41.5 32 H35"
          stroke="#0D1117"
          strokeWidth={8.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M35 32 H42 A6.5 6.5 0 0 1 42 45 H35"
          stroke="#0D1117"
          strokeWidth={8.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M35 19 V45"
          stroke="#0D1117"
          strokeWidth={8.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Letters (electric orange) */}
        <Path
          d="M27.1 24.7 A9.5 9.5 0 1 0 27.1 39.3"
          stroke="#FF6B00"
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M20 32 H29"
          stroke="#FF6B00"
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M35 19 H41.5 A6.5 6.5 0 0 1 41.5 32 H35"
          stroke="#FF6B00"
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M35 32 H42 A6.5 6.5 0 0 1 42 45 H35"
          stroke="#FF6B00"
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M35 19 V45"
          stroke="#FF6B00"
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}
