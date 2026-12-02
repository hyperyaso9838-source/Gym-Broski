import React from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

interface Props {
  size?: number;
}

/**
 * Geometric FORGE mark: a dark plate with an orange forge "F" cut from it.
 */
export function ForgeLogo({ size = 64 }: Props) {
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
        <Rect x={16} y={14} width={8} height={36} rx={2} fill="#FF6B00" />
        <Rect x={16} y={14} width={28} height={8} rx={2} fill="#FF6B00" />
        <Rect x={16} y={30} width={20} height={8} rx={2} fill="#FF6B00" />
        <Path
          d="M36 40 L46 48 L36 56"
          fill="none"
          stroke="#FF6B00"
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}
