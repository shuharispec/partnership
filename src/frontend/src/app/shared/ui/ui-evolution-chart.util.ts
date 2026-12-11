export type UiEvolutionSeriesKey = 'totalAuthorized' | 'inTreasury' | 'distributed';

export interface UiEvolutionPoint {
  date: string; // YYYY-MM-DD (UTC)
  totalAuthorized: number;
  inTreasury: number;
  distributed: number;
  eventCount: number;
}

export interface UiEvolutionSeriesDef {
  key: UiEvolutionSeriesKey;
  label: string;
  color: string;
  fillColor: string;
}

export const DEFAULT_EVOLUTION_SERIES: readonly UiEvolutionSeriesDef[] = [
  {
    key: 'totalAuthorized',
    label: 'Total Authorized',
    color: '#FFBB00',
    fillColor: 'rgba(255, 187, 0, 0.10)'
  },
  {
    key: 'inTreasury',
    label: 'In Treasury',
    color: '#213946',
    fillColor: 'rgba(33, 57, 70, 0.10)'
  },
  {
    key: 'distributed',
    label: 'Distributed',
    color: '#2F7D12',
    fillColor: 'rgba(47, 125, 18, 0.12)'
  }
] as const;

export interface EvolutionChartPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const EVOLUTION_CHART_WIDTH = 800;
export const EVOLUTION_CHART_HEIGHT = 260;
export const EVOLUTION_CHART_PADDING: EvolutionChartPadding = {
  top: 18,
  right: 20,
  bottom: 34,
  left: 64
};

export interface EvolutionCoord {
  x: number;
  y: number;
}

export interface ComputedEvolutionPoint {
  index: number;
  point: UiEvolutionPoint;
  x: number;
  yTotalAuthorized: number;
  yInTreasury: number;
  yDistributed: number;
  inTreasuryPct: number;
  distributedPct: number;
  shortDate: string;
}

export interface ComputedEvolutionSeries {
  def: UiEvolutionSeriesDef;
  linePath: string;
  areaPath: string;
}

export interface EvolutionYTick {
  value: number;
  y: number;
  label: string;
}

export interface EvolutionXTick {
  x: number;
  label: string;
}

export interface ComputedEvolutionChart {
  yMax: number;
  yTicks: readonly EvolutionYTick[];
  xTicks: readonly EvolutionXTick[];
  points: readonly ComputedEvolutionPoint[];
  series: readonly ComputedEvolutionSeries[];
  baselineY: number;
}

export function computeNiceYAxisMax(maxValue: number): number {
  if (!Number.isFinite(maxValue) || maxValue <= 0) return 100;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue)));
  const normalized = maxValue / magnitude;
  let nice: number;
  if (normalized <= 1) nice = 1;
  else if (normalized <= 1.2) nice = 1.2;
  else if (normalized <= 1.5) nice = 1.5;
  else if (normalized <= 2) nice = 2;
  else if (normalized <= 2.5) nice = 2.5;
  else if (normalized <= 5) nice = 5;
  else nice = 10;
  return Math.ceil(nice * magnitude);
}

export function formatCompactQuotas(value: number): string {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (value >= 1_000) {
    const k = value / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(Math.round(value));
}

export function formatShortUtcDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((p) => Number.isNaN(p))) {
    return isoDate;
  }
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[parts[1] - 1] ?? String(parts[1]);
  const day = String(parts[2]).padStart(2, '0');
  return `${month} ${day}`;
}

/**
 * Builds a financially accurate step-after SVG path:
 * horizontal hold until the next event date, then vertical step.
 */
export function buildStepPath(coords: readonly EvolutionCoord[]): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) {
    const p = coords[0];
    return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  }

  const segments: string[] = [`M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`];
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    segments.push(`H ${curr.x.toFixed(2)}`);
    if (curr.y !== prev.y) {
      segments.push(`V ${curr.y.toFixed(2)}`);
    }
  }
  return segments.join(' ');
}

export function buildStepAreaPath(
  coords: readonly EvolutionCoord[],
  baselineY: number
): string {
  if (coords.length < 2) return '';
  const line = buildStepPath(coords);
  const last = coords[coords.length - 1];
  const first = coords[0];
  return `${line} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
}

function parseUtcDayMs(isoDate: string): number {
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function computeEvolutionChart(
  points: readonly UiEvolutionPoint[],
  visibleSeries: ReadonlySet<UiEvolutionSeriesKey>
): ComputedEvolutionChart {
  const plotLeft = EVOLUTION_CHART_PADDING.left;
  const plotRight = EVOLUTION_CHART_WIDTH - EVOLUTION_CHART_PADDING.right;
  const plotTop = EVOLUTION_CHART_PADDING.top;
  const plotBottom = EVOLUTION_CHART_HEIGHT - EVOLUTION_CHART_PADDING.bottom;
  const plotWidth = plotRight - plotLeft;
  const plotHeight = plotBottom - plotTop;

  if (points.length === 0) {
    return {
      yMax: 0,
      yTicks: [],
      xTicks: [],
      points: [],
      series: [],
      baselineY: plotBottom
    };
  }

  const activeDefs = DEFAULT_EVOLUTION_SERIES.filter((s) => visibleSeries.has(s.key));
  const rawMax = points.reduce((max, p) => {
    let candidate = max;
    for (const def of activeDefs) {
      candidate = Math.max(candidate, Math.max(0, p[def.key]));
    }
    return candidate;
  }, 0);

  const yMax = computeNiceYAxisMax(rawMax);
  const toY = (val: number): number => {
    const clamped = Math.max(0, Math.min(val, yMax));
    return plotBottom - (clamped / yMax) * plotHeight;
  };

  const timestamps = points.map((p) => parseUtcDayMs(p.date));
  const minTs = Math.min(...timestamps);
  const maxTs = Math.max(...timestamps);
  const spanTs = maxTs - minTs;

  const computedPoints: ComputedEvolutionPoint[] = points.map((point, index) => {
    const x =
      points.length === 1
        ? plotLeft + plotWidth / 2
        : spanTs > 0
          ? plotLeft + ((timestamps[index] - minTs) / spanTs) * plotWidth
          : plotLeft + (index / (points.length - 1)) * plotWidth;

    const total = Math.max(0, point.totalAuthorized);
    const inTreasuryPct = total > 0 ? Number(((point.inTreasury / total) * 100).toFixed(1)) : 0;
    const distributedPct = total > 0 ? Number(((point.distributed / total) * 100).toFixed(1)) : 0;

    return {
      index,
      point,
      x,
      yTotalAuthorized: toY(point.totalAuthorized),
      yInTreasury: toY(point.inTreasury),
      yDistributed: toY(point.distributed),
      inTreasuryPct,
      distributedPct,
      shortDate: formatShortUtcDate(point.date)
    };
  });

  const tickCount = 4;
  const yTicks: EvolutionYTick[] = [];
  for (let i = 0; i <= tickCount; i++) {
    const value = (yMax / tickCount) * i;
    yTicks.push({
      value,
      y: toY(value),
      label: formatCompactQuotas(value)
    });
  }

  const maxXTicks = Math.min(6, computedPoints.length);
  const xTicks: EvolutionXTick[] = [];
  if (computedPoints.length === 1) {
    xTicks.push({ x: computedPoints[0].x, label: computedPoints[0].shortDate });
  } else {
    const used = new Set<number>();
    for (let i = 0; i < maxXTicks; i++) {
      const idx = Math.round((i * (computedPoints.length - 1)) / (maxXTicks - 1));
      if (!used.has(idx)) {
        used.add(idx);
        xTicks.push({ x: computedPoints[idx].x, label: computedPoints[idx].shortDate });
      }
    }
  }

  const series: ComputedEvolutionSeries[] = activeDefs.map((def) => {
    const coords: EvolutionCoord[] = computedPoints.map((cp) => ({
      x: cp.x,
      y:
        def.key === 'totalAuthorized'
          ? cp.yTotalAuthorized
          : def.key === 'inTreasury'
            ? cp.yInTreasury
            : cp.yDistributed
    }));
    return {
      def,
      linePath: buildStepPath(coords),
      areaPath: buildStepAreaPath(coords, plotBottom)
    };
  });

  return {
    yMax,
    yTicks,
    xTicks,
    points: computedPoints,
    series,
    baselineY: plotBottom
  };
}
