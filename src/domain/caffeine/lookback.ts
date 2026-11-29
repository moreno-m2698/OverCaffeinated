// C2 (docs/features/005-dashboard/spec.md, decision D4): every estimate uses the drinks from this many
// hours before the moment being estimated, or before the chart start. Seven days is long enough that
// even the slowest profile (8-hour half-life) has cleared all but about 0.00005% of a dose.
export const DOSE_LOOKBACK_HOURS = 168;
