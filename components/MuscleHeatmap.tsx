import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import {
  INTENSITY_COLORS,
  INTENSITY_LABELS,
  IntensityLevel,
  MUSCLE_REGIONS,
  MuscleIntensityMap,
  MuscleRegion,
  trainedRegions,
} from '@/lib/muscleIntensity';
import { colors, radius, spacing } from '@/lib/theme';
import { AppText } from './AppText';

/* -------------------------------------------------------------------------- */
/* Shape data                                                                  */
/* -------------------------------------------------------------------------- */

type Shape =
  | { kind: 'path'; d: string }
  | { kind: 'circle'; cx: number; cy: number; r: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; rotate?: number }
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rx?: number };

interface RegionShape {
  region: MuscleRegion;
  shapes: Shape[];
}

const BASE_SHAPES: Shape[] = [
  { kind: 'circle', cx: 70, cy: 26, r: 15 },
  { kind: 'rect', x: 63, y: 38, width: 14, height: 10, rx: 4 },
  { kind: 'path', d: 'M70 46 C86 46 96 54 98 68 L94 104 C93 118 90 126 86 132 L54 132 C50 126 47 118 46 104 L42 68 C44 54 54 46 70 46 Z' },
  { kind: 'path', d: 'M54 132 L86 132 L84 147 C80 153 60 153 56 147 Z' },
  { kind: 'path', d: 'M42 56 C34 58 30 68 29 82 L27 102 C26 108 32 111 35 106 L38 84 Z' },
  { kind: 'path', d: 'M98 56 C106 58 110 68 111 82 L113 102 C114 108 108 111 105 106 L102 84 Z' },
  { kind: 'path', d: 'M27 104 L23 146 C22 152 28 155 31 149 L36 110 Z' },
  { kind: 'path', d: 'M113 104 L117 146 C118 152 112 155 109 149 L104 110 Z' },
  { kind: 'path', d: 'M56 146 L52 206 C51 214 57 218 62 212 L68 150 Z' },
  { kind: 'path', d: 'M84 146 L88 206 C89 214 83 218 78 212 L72 150 Z' },
  { kind: 'path', d: 'M52 208 L48 258 C47 264 53 268 57 262 L62 214 Z' },
  { kind: 'path', d: 'M88 208 L92 258 C93 264 87 268 83 262 L78 214 Z' },
  { kind: 'rect', x: 44, y: 262, width: 18, height: 8, rx: 3 },
  { kind: 'rect', x: 78, y: 262, width: 18, height: 8, rx: 3 },
];

const FRONT_REGIONS: RegionShape[] = [
  {
    region: 'Traps',
    shapes: [{ kind: 'path', d: 'M58 46 C64 50 76 50 82 46 L86 55 C78 61 62 61 54 55 Z' }],
  },
  {
    region: 'Front Delts',
    shapes: [
      { kind: 'ellipse', cx: 44, cy: 61, rx: 8, ry: 9 },
      { kind: 'ellipse', cx: 96, cy: 61, rx: 8, ry: 9 },
    ],
  },
  {
    region: 'Side Delts',
    shapes: [
      { kind: 'ellipse', cx: 34, cy: 67, rx: 5.5, ry: 8 },
      { kind: 'ellipse', cx: 106, cy: 67, rx: 5.5, ry: 8 },
    ],
  },
  {
    region: 'Chest',
    shapes: [
      { kind: 'path', d: 'M69 62 C63 57 54 58 50 64 C48 72 54 80 64 80 C68 77 69 71 69 62 Z' },
      { kind: 'path', d: 'M71 62 C77 57 86 58 90 64 C92 72 86 80 76 80 C72 77 71 71 71 62 Z' },
    ],
  },
  {
    region: 'Biceps',
    shapes: [
      { kind: 'ellipse', cx: 34, cy: 88, rx: 5.5, ry: 11 },
      { kind: 'ellipse', cx: 106, cy: 88, rx: 5.5, ry: 11 },
    ],
  },
  {
    region: 'Forearms',
    shapes: [
      { kind: 'ellipse', cx: 26, cy: 127, rx: 5, ry: 15, rotate: 7 },
      { kind: 'ellipse', cx: 114, cy: 127, rx: 5, ry: 15, rotate: -7 },
    ],
  },
  {
    region: 'Abs',
    shapes: [
      { kind: 'rect', x: 62.5, y: 84, width: 6, height: 7, rx: 2 },
      { kind: 'rect', x: 71.5, y: 84, width: 6, height: 7, rx: 2 },
      { kind: 'rect', x: 62.5, y: 93, width: 6, height: 7, rx: 2 },
      { kind: 'rect', x: 71.5, y: 93, width: 6, height: 7, rx: 2 },
      { kind: 'rect', x: 62.5, y: 102, width: 6, height: 7, rx: 2 },
      { kind: 'rect', x: 71.5, y: 102, width: 6, height: 7, rx: 2 },
    ],
  },
  {
    region: 'Obliques',
    shapes: [
      { kind: 'path', d: 'M55 86 C51 94 51 104 54 113 C58 110 60 102 60 92 Z' },
      { kind: 'path', d: 'M85 86 C89 94 89 104 86 113 C82 110 80 102 80 92 Z' },
    ],
  },
  {
    region: 'Quads',
    shapes: [
      { kind: 'path', d: 'M55 152 C50 170 50 192 54 208 C60 210 65 204 65 190 L67 152 Z' },
      { kind: 'path', d: 'M85 152 C90 170 90 192 86 208 C80 210 75 204 75 190 L73 152 Z' },
    ],
  },
  {
    region: 'Calves',
    shapes: [
      { kind: 'ellipse', cx: 54, cy: 232, rx: 6, ry: 14 },
      { kind: 'ellipse', cx: 86, cy: 232, rx: 6, ry: 14 },
    ],
  },
];

const BACK_REGIONS: RegionShape[] = [
  {
    region: 'Traps',
    shapes: [{ kind: 'path', d: 'M58 46 C64 52 76 52 82 46 L88 60 C78 66 62 66 52 60 Z' }],
  },
  {
    region: 'Rear Delts',
    shapes: [
      { kind: 'ellipse', cx: 44, cy: 61, rx: 8, ry: 9 },
      { kind: 'ellipse', cx: 96, cy: 61, rx: 8, ry: 9 },
    ],
  },
  {
    region: 'Side Delts',
    shapes: [
      { kind: 'ellipse', cx: 34, cy: 67, rx: 5.5, ry: 8 },
      { kind: 'ellipse', cx: 106, cy: 67, rx: 5.5, ry: 8 },
    ],
  },
  {
    region: 'Upper Back',
    shapes: [
      { kind: 'path', d: 'M70 60 L86 66 C90 76 88 84 84 90 L70 88 L56 90 C52 84 50 76 54 66 Z' },
    ],
  },
  {
    region: 'Lats',
    shapes: [
      { kind: 'path', d: 'M54 88 C50 96 52 108 58 118 L68 112 L68 92 Z' },
      { kind: 'path', d: 'M86 88 C90 96 88 108 82 118 L72 112 L72 92 Z' },
    ],
  },
  {
    region: 'Lower Back',
    shapes: [
      { kind: 'path', d: 'M60 112 C58 120 60 128 64 134 L76 134 C80 128 82 120 80 112 L70 116 Z' },
    ],
  },
  {
    region: 'Triceps',
    shapes: [
      { kind: 'ellipse', cx: 34, cy: 88, rx: 5.5, ry: 11 },
      { kind: 'ellipse', cx: 106, cy: 88, rx: 5.5, ry: 11 },
    ],
  },
  {
    region: 'Forearms',
    shapes: [
      { kind: 'ellipse', cx: 26, cy: 127, rx: 5, ry: 15, rotate: 7 },
      { kind: 'ellipse', cx: 114, cy: 127, rx: 5, ry: 15, rotate: -7 },
    ],
  },
  {
    region: 'Glutes',
    shapes: [
      { kind: 'ellipse', cx: 61, cy: 142, rx: 10, ry: 9 },
      { kind: 'ellipse', cx: 79, cy: 142, rx: 10, ry: 9 },
    ],
  },
  {
    region: 'Hamstrings',
    shapes: [
      { kind: 'path', d: 'M56 154 C52 172 52 194 56 208 C62 210 66 204 66 190 L67 154 Z' },
      { kind: 'path', d: 'M84 154 C88 172 88 194 84 208 C78 210 74 204 74 190 L73 154 Z' },
    ],
  },
  {
    region: 'Calves',
    shapes: [
      { kind: 'ellipse', cx: 54, cy: 232, rx: 7, ry: 15 },
      { kind: 'ellipse', cx: 86, cy: 232, rx: 7, ry: 15 },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Rendering                                                                   */
/* -------------------------------------------------------------------------- */

function renderShape(
  shape: Shape,
  key: string,
  fill: string,
  stroke: string,
  strokeWidth: number,
  onPress?: () => void
) {
  const common = { fill, stroke, strokeWidth, onPress };
  if (shape.kind === 'circle') {
    return <Circle key={key} cx={shape.cx} cy={shape.cy} r={shape.r} {...common} />;
  }
  if (shape.kind === 'path') {
    return <Path key={key} d={shape.d} {...common} />;
  }
  if (shape.kind === 'ellipse') {
    return (
      <Ellipse
        key={key}
        cx={shape.cx}
        cy={shape.cy}
        rx={shape.rx}
        ry={shape.ry}
        transform={
          shape.rotate ? `rotate(${shape.rotate} ${shape.cx} ${shape.cy})` : undefined
        }
        {...common}
      />
    );
  }
  return (
    <Rect
      key={key}
      x={shape.x}
      y={shape.y}
      width={shape.width}
      height={shape.height}
      rx={shape.rx}
      {...common}
    />
  );
}

function BodyFigure({
  regions,
  intensity,
  selected,
  onSelect,
  size,
}: {
  regions: RegionShape[];
  intensity: MuscleIntensityMap;
  selected: MuscleRegion | null;
  onSelect?: (region: MuscleRegion) => void;
  size: number;
}) {
  const height = size * (300 / 140);
  return (
    <Svg width={size} height={height} viewBox="0 0 140 300">
      {BASE_SHAPES.map((shape, index) =>
        renderShape(shape, `base-${index}`, '#161B22', colors.border, 1)
      )}
      {regions.map((entry) => {
        const level = intensity[entry.region]?.level ?? 'untrained';
        const isSelected = selected === entry.region;
        return entry.shapes.map((shape, index) =>
          renderShape(
            shape,
            `${entry.region}-${index}`,
            INTENSITY_COLORS[level],
            isSelected ? colors.white : '#0F141B',
            isSelected ? 2.2 : 0.8,
            onSelect ? () => onSelect(entry.region) : undefined
          )
        );
      })}
    </Svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Public component                                                            */
/* -------------------------------------------------------------------------- */

interface Props {
  intensity: MuscleIntensityMap;
  selected?: MuscleRegion | null;
  onSelect?: (region: MuscleRegion) => void;
  /** Mini preview used inside the tutorial modal — no legend or chips. */
  compact?: boolean;
}

export function MuscleHeatmap({ intensity, selected = null, onSelect, compact = false }: Props) {
  const [internalSelected, setInternalSelected] = useState<MuscleRegion | null>(null);
  const active = selected ?? internalSelected;
  const select = (region: MuscleRegion) => {
    setInternalSelected(region);
    onSelect?.(region);
  };

  const trained = useMemo(() => trainedRegions(intensity), [intensity]);
  const activeEntry = active ? intensity[active] : null;
  const figureSize = compact ? 78 : 122;

  return (
    <View style={compact ? styles.compactWrap : styles.wrap}>
      <View style={styles.figuresRow}>
        <View style={styles.figureCol}>
          <BodyFigure
            regions={FRONT_REGIONS}
            intensity={intensity}
            selected={active}
            onSelect={select}
            size={figureSize}
          />
          <AppText variant="caption" tone="faint" style={styles.figureLabel}>
            FRONT
          </AppText>
        </View>
        <View style={styles.figureCol}>
          <BodyFigure
            regions={BACK_REGIONS}
            intensity={intensity}
            selected={active}
            onSelect={select}
            size={figureSize}
          />
          <AppText variant="caption" tone="faint" style={styles.figureLabel}>
            BACK
          </AppText>
        </View>
      </View>

      {compact ? null : (
        <>
          <View style={styles.legend}>
            {(['light', 'intermediate', 'high'] as IntensityLevel[]).map((level) => (
              <View key={level} style={styles.legendItem}>
                <View
                  style={[styles.legendDot, { backgroundColor: INTENSITY_COLORS[level] }]}
                />
                <AppText variant="caption" tone="faint">
                  {INTENSITY_LABELS[level]}
                </AppText>
              </View>
            ))}
            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: INTENSITY_COLORS.untrained },
                ]}
              />
              <AppText variant="caption" tone="faint">
                Untrained
              </AppText>
            </View>
          </View>

          {activeEntry ? (
            <View style={styles.detail}>
              <View
                style={[
                  styles.detailDot,
                  { backgroundColor: INTENSITY_COLORS[activeEntry.level] },
                ]}
              />
              <View style={styles.detailText}>
                <AppText variant="small" style={styles.detailName}>
                  {activeEntry.region}
                </AppText>
                <AppText variant="caption" tone="muted">
                  {INTENSITY_LABELS[activeEntry.level]} · {activeEntry.sets} effective{' '}
                  {activeEntry.sets === 1 ? 'set' : 'sets'}
                </AppText>
              </View>
            </View>
          ) : null}

          {trained.length === 0 ? (
            <AppText variant="caption" tone="faint" style={styles.emptyNote}>
              No working sets logged, so no muscles are lit up. Tap a region to inspect it.
            </AppText>
          ) : (
            <View style={styles.chips}>
              {trained.map((entry) => {
                const isActive = active === entry.region;
                return (
                  <Pressable
                    key={entry.region}
                    onPress={() => select(entry.region)}
                    accessibilityRole="button"
                    accessibilityLabel={`${entry.region}, ${INTENSITY_LABELS[entry.level]}, ${entry.sets} sets`}
                    accessibilityState={{ selected: isActive }}
                    style={[
                      styles.chip,
                      { borderColor: INTENSITY_COLORS[entry.level] },
                      isActive && styles.chipActive,
                    ]}
                  >
                    <View
                      style={[
                        styles.chipDot,
                        { backgroundColor: INTENSITY_COLORS[entry.level] },
                      ]}
                    />
                    <AppText variant="caption" style={styles.chipName}>
                      {entry.region}
                    </AppText>
                    <AppText variant="caption" tone="faint" style={styles.chipSets}>
                      {entry.sets}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          )}
        </>
      )}
    </View>
  );
}

/** Convenience: an intensity map where every region is untrained. */
export function emptyIntensity(): MuscleIntensityMap {
  const map = {} as MuscleIntensityMap;
  for (const region of MUSCLE_REGIONS) {
    map[region] = { region, sets: 0, volume: 0, score: 0, level: 'untrained' };
  }
  return map;
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md, alignSelf: 'stretch' },
  compactWrap: { alignItems: 'center' },
  figuresRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  figureCol: { alignItems: 'center', gap: 2 },
  figureLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.md,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 3 },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  detailDot: { width: 12, height: 12, borderRadius: 4 },
  detailText: { flex: 1, gap: 1 },
  detailName: { fontWeight: '700' },
  emptyNote: { textAlign: 'center', lineHeight: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: colors.cardAlt,
  },
  chipActive: { backgroundColor: colors.cardHigh },
  chipDot: { width: 7, height: 7, borderRadius: 4 },
  chipName: { fontWeight: '700' },
  chipSets: { fontWeight: '700', fontSize: 10 },
});
