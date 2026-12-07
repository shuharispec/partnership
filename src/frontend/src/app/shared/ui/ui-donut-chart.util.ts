export interface UiDonutSegment {
  label: string;
  value: number;
  color?: string;
}

export interface ComputedDonutSegment {
  label: string;
  value: number;
  percentage: number;
  color: string;
  dashArray: string;
  dashOffset: string;
}

export const DEFAULT_DONUT_PALETTE = [
  '#213946',
  '#2F7D12',
  '#FFBB00',
  '#1D6FA5',
  '#D94E06'
] as const;

export function computeDonutSegments(segments: readonly UiDonutSegment[]): ComputedDonutSegment[] {
  const total = segments.reduce((acc, s) => acc + Math.max(0, s.value), 0);
  if (total <= 0) return [];

  let cumulativePercent = 0;
  return segments
    .filter((s) => s.value > 0)
    .map((seg, idx) => {
      const percentage = (seg.value / total) * 100;
      const dashArray = `${percentage} ${100 - percentage}`;
      const dashOffset = `${-cumulativePercent}`;
      cumulativePercent += percentage;

      return {
        label: seg.label,
        value: seg.value,
        percentage,
        color: seg.color ?? DEFAULT_DONUT_PALETTE[idx % DEFAULT_DONUT_PALETTE.length],
        dashArray,
        dashOffset
      };
    });
}
