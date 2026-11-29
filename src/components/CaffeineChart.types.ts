// Contract: props for the feature 005 chart (docs/features/005-dashboard/spec.md behavior 4,
// plan PD2, PD7). Written by the orchestrator. Read-only to subagents.
import type { DashboardSummary } from '@/domain/dashboard.types';
import type { EffectZone, EpochMs, TimeRange } from '@/domain/types';

export interface CaffeineChartProps {
  /** Range, 5-minute points, axis maximum, and drink times, from `summarize`. */
  chart: DashboardSummary['chart'];
  /** The curve is solid before this moment and dashed (labeled "projected") after it. */
  now: EpochMs;
  /** Drawn as a band with "Sleep" edges. null when no bedtime is set. */
  sleepWindow: TimeRange | null;
  /** Drawn as a horizontal line across the sleep window. Ignored when sleepWindow is null. */
  thresholdMg: number;
  /** EFFECT_ZONES from 002. Bands are drawn only where they fall inside the axis (C4). */
  zones: readonly EffectZone[];
  /** Formats axis and marker times (the screen passes `formatMoment`, C6). */
  formatTime(at: EpochMs): string;
  /** The screen-reader text from `describeForScreenReader` (behavior 6). */
  label: string;
}
