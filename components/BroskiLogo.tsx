import React from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

interface Props {
  size?: number;
}

/**
 * Gym Broski mark: a dark plate with a bold, muscular geometric "B" rendered
 * in forge orange.
 */
export function BroskiLogo({ size = 64 }: Props) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Rect x={0} y={0} width={64} height={64} rx={16} fill="#0B0F14" />
        <Rect
          x={1}
          y={1}
          width={62}
          height={62}
          rx={15}
          fill="none"
          stroke="#FF6B00"
          strokeWidth={2}
        />
        {/* Vertical stem */}
        <Rect x={18} y={14} width={8} height={36} rx={2} fill="#FF6B00" />
        {/* Upper bowl (solid) */}
        <Path d="M24 14 H37 A8.5 8.5 0 0 1 37 31 H24 Z" fill="#FF6B00" />
        {/* Upper counter */}
        <Path d="M29 19.5 H36 A3 3 0 0 1 36 25.5 H29 Z" fill="#0B0F14" />
        {/* Lower bowl (solid, slightly wider) */}
        <Path d="M24 31 H39 A9.5 9.5 0 0 1 39 50 H24 Z" fill="#FF6B00" />
        {/* Lower counter */}
        <Path d="M29 36.5 H38 A4 4 0 0 1 38 44.5 H29 Z" fill="#0B0F14" />
      </Svg>
    </View>
  );
}
