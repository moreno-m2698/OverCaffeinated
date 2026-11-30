// The chart of estimated caffeine over the day (feature 005 behavior 4, plan PD2 and PD7). It only
// maps the values from `summarize` to coordinates; all caffeine math lives in src/domain. Its
// drawing is hidden from screen readers. The container carries the text alternative (behavior 6).
import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import type { CaffeineChartProps } from '@/components/CaffeineChart.types';
import type { EffectZone, EpochMs, TimeRange } from '@/domain/types';
import { useTheme } from '@/theme/useTheme';

/** The chart's height in density-independent pixels (plan PD7). */
const HEIGHT = 200;
/** Used until the container's width is measured, so the first frame isn't empty. */
const DEFAULT_WIDTH = 320;
const PAD_LEFT = 44;
const PAD_RIGHT = 12;
const PAD_TOP = 16;
const PAD_BOTTOM = 24;
/** Hour labels are at least this many points apart, so they don't overlap. */
const MIN_LABEL_SPACING = 56;
/** Tick spacings to try, in hours, from the finest to the coarsest. */
const TICK_STEPS_HOURS = [3, 6, 12] as const;
/**
 * The app's system font. SVG text doesn't inherit it on the web (it falls back to a serif). Native
 * platforms don't know the web names and use their system font.
 */
/** Room the "projected →" label needs to the right of the now line. */
const PROJECTED_LABEL_WIDTH = 72;
const CHART_FONT = '-apple-system, system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

interface CurvePoint {
  at: EpochMs;
  mg: number;
}

export function CaffeineChart({
  chart,
  now,
  sleepWindow,
  thresholdMg,
  zones,
  formatTime,
  label,
}: CaffeineChartProps) {
  const { colors } = useTheme();
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
  const width = measuredWidth ?? DEFAULT_WIDTH;

  // The SVG uses the measured width as its viewBox, so its coordinates are points. Text keeps its
  // size on narrow screens, and a resize re-lays out the chart through onLayout.
  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0) {
      setMeasuredWidth(next);
    }
  };

  const plot = {
    left: PAD_LEFT,
    right: width - PAD_RIGHT,
    top: PAD_TOP,
    bottom: HEIGHT - PAD_BOTTOM,
  };
  const plotWidth = plot.right - plot.left;
  const plotHeight = plot.bottom - plot.top;
  const { range, points, yMaxMg, drinkTimes } = chart;
  const rangeSpan = Math.max(range.end - range.start, 1);
  const axisMax = Math.max(yMaxMg, 1);

  const xOf = (at: EpochMs): number => plot.left + ((at - range.start) / rangeSpan) * plotWidth;
  const yOf = (mg: number): number => plot.bottom - (mg / axisMax) * plotHeight;
  const clampX = (x: number): number => Math.min(Math.max(x, plot.left), plot.right);

  const { solid, dashed } = splitCurve(points, now);
  const nowInRange = now >= range.start && now <= range.end;
  const xNow = xOf(now);
  const ticks = hourTicks(range, plotWidth);

  // Zones (PD2): a faint fill and a dashed boundary, only where they fall inside the axis (C4).
  const visibleZones = zones.filter((zone) => zone.minMg < axisMax);

  const sleepEdges = sleepWindow
    ? { left: clampX(xOf(sleepWindow.start)), right: clampX(xOf(sleepWindow.end)) }
    : null;

  const axisLabelMg = [0, Math.round(axisMax / 2), Math.round(axisMax)];

  return (
    <View
      accessible
      role="img"
      aria-label={label}
      accessibilityRole="image"
      accessibilityLabel={label}
      onLayout={onLayout}
      style={styles.container}>
      <View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <Svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`}>
          {visibleZones.map((zone) => {
            const top = Math.min(zone.maxMg ?? axisMax, axisMax);
            const bottom = Math.max(zone.minMg, 0);
            return (
              <ZoneBand
                key={zone.id}
                zone={zone}
                plot={plot}
                yTop={yOf(top)}
                yBottom={yOf(bottom)}
                textColor={colors.textMuted}
                lineColor={colors.border}
              />
            );
          })}

          {sleepEdges ? (
            <>
              <Rect
                x={sleepEdges.left}
                y={plot.top}
                width={Math.max(sleepEdges.right - sleepEdges.left, 0)}
                height={plotHeight}
                fill={colors.border}
                fillOpacity={0.15}
              />
              <Line
                x1={sleepEdges.left}
                x2={sleepEdges.left}
                y1={plot.top}
                y2={plot.bottom}
                stroke={colors.border}
                strokeWidth={1.5}
                strokeDasharray={[4, 3]}
              />
              <Line
                x1={sleepEdges.right}
                x2={sleepEdges.right}
                y1={plot.top}
                y2={plot.bottom}
                stroke={colors.border}
                strokeWidth={1.5}
                strokeDasharray={[4, 3]}
              />
              <SvgText
              fontFamily={CHART_FONT}
                x={sleepEdges.left + 4}
                y={plot.bottom - 6}
                fontSize={11}
                fill={colors.textMuted}>
                Sleep
              </SvgText>
              <Line
                x1={sleepEdges.left}
                x2={sleepEdges.right}
                y1={yOf(thresholdMg)}
                y2={yOf(thresholdMg)}
                stroke={colors.warning}
                strokeWidth={2}
              />
              <SvgText
              fontFamily={CHART_FONT}
                x={sleepEdges.right - 4}
                y={yOf(thresholdMg) - 4}
                fontSize={11}
                textAnchor="end"
                fill={colors.warning}>
                {`${thresholdMg} mg`}
              </SvgText>
            </>
          ) : null}

          <Line
            x1={plot.left}
            x2={plot.right}
            y1={plot.bottom}
            y2={plot.bottom}
            stroke={colors.border}
            strokeWidth={1}
          />

          {solid.length >= 2 ? (
            <Path
              d={pathFor(solid, xOf, yOf)}
              stroke={colors.accent}
              strokeWidth={2.5}
              fill="none"
              strokeLinejoin="round"
            />
          ) : null}
          {dashed.length >= 2 ? (
            <Path
              d={pathFor(dashed, xOf, yOf)}
              stroke={colors.accent}
              strokeWidth={2.5}
              fill="none"
              strokeLinejoin="round"
              strokeDasharray={[6, 4]}
            />
          ) : null}
          {nowInRange ? (
            <>
              <Line
                x1={xNow}
                x2={xNow}
                y1={plot.top}
                y2={plot.bottom}
                stroke={colors.text}
                strokeWidth={1.5}
              />
              {/* In the top padding, clear of the zone labels: the past is left of the line, the projection right of it. */}
              <SvgText
                fontFamily={CHART_FONT}
                x={xNow - 4}
                y={plot.top - 4}
                fontSize={11}
                textAnchor="end"
                fill={colors.text}>
                Now
              </SvgText>
              {dashed.length >= 2 && xNow + PROJECTED_LABEL_WIDTH <= width ? (
                <SvgText
                  fontFamily={CHART_FONT}
                  x={xNow + 4}
                  y={plot.top - 4}
                  fontSize={11}
                  fill={colors.textMuted}>
                  projected →
                </SvgText>
              ) : null}
            </>
          ) : null}

          {drinkTimes
            .filter((at) => at >= range.start && at <= range.end)
            .map((at) => (
              <Circle
                key={at}
                cx={xOf(at)}
                cy={yOf(interpolate(points, at))}
                r={3.5}
                fill={colors.accent}
                stroke={colors.background}
                strokeWidth={1}
              />
            ))}

          {axisLabelMg.map((mg) => (
            <SvgText
              fontFamily={CHART_FONT}
              key={mg}
              x={plot.left - 6}
              y={yOf(mg) + 4}
              fontSize={10}
              textAnchor="end"
              fill={colors.textMuted}>
              {`${mg} mg`}
            </SvgText>
          ))}

          {ticks.map((at) => (
            <SvgText
              fontFamily={CHART_FONT}
              key={at}
              x={xOf(at)}
              y={plot.bottom + 16}
              fontSize={10}
              textAnchor="middle"
              fill={colors.textMuted}>
              {formatTime(at)}
            </SvgText>
          ))}
        </Svg>
      </View>
    </View>
  );
}

interface ZoneBandProps {
  zone: EffectZone;
  plot: { left: number; right: number };
  /** The band's upper edge, in pixels. */
  yTop: number;
  /** The band's lower edge, in pixels. */
  yBottom: number;
  textColor: string;
  lineColor: string;
}

/** One effect zone: a faint fill, a dashed lower boundary (skipped at 0), and a labeled name. */
function ZoneBand({ zone, plot, yTop, yBottom, textColor, lineColor }: ZoneBandProps) {
  return (
    <>
      <Rect
        x={plot.left}
        y={yTop}
        width={plot.right - plot.left}
        height={Math.max(yBottom - yTop, 0)}
        fill={lineColor}
        fillOpacity={0.1}
      />
      {zone.minMg > 0 ? (
        <Line
          x1={plot.left}
          x2={plot.right}
          y1={yBottom}
          y2={yBottom}
          stroke={lineColor}
          strokeWidth={1.5}
          strokeDasharray={[4, 3]}
        />
      ) : null}
      <SvgText fontFamily={CHART_FONT} x={plot.left + 4} y={yTop + 13} fontSize={11} fill={textColor}>
        {zoneLabel(zone)}
      </SvgText>
    </>
  );
}

/**
 * The zone's name, without its explanation after the colon, so it fits the chart at narrow widths
 * (for example "Very high: side effects more likely" becomes "Very high").
 */
export function zoneLabel(zone: EffectZone): string {
  return `${zone.label.split(':')[0].trim()} (approximate)`;
}

/**
 * Splits the curve at `now`: solid up to it, dashed after it (behavior 4). Both parts include the
 * point at `now`, so they meet there. The value at `now` is interpolated between samples.
 */
export function splitCurve(
  points: readonly CurvePoint[],
  now: EpochMs,
): { solid: CurvePoint[]; dashed: CurvePoint[] } {
  if (points.length === 0) {
    return { solid: [], dashed: [] };
  }
  const first = points[0];
  const last = points[points.length - 1];
  if (now <= first.at) {
    return { solid: [], dashed: [...points] };
  }
  if (now >= last.at) {
    return { solid: [...points], dashed: [] };
  }
  const joint: CurvePoint = { at: now, mg: interpolate(points, now) };
  return {
    solid: [...points.filter((p) => p.at < now), joint],
    dashed: [joint, ...points.filter((p) => p.at > now)],
  };
}

/** Linear interpolation of the sampled curve at `at`, clamped to its ends. */
function interpolate(points: readonly CurvePoint[], at: EpochMs): number {
  if (points.length === 0) {
    return 0;
  }
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if (at >= a.at && at <= b.at) {
      if (b.at === a.at) {
        return a.mg;
      }
      return a.mg + ((at - a.at) / (b.at - a.at)) * (b.mg - a.mg);
    }
  }
  // Outside the samples, the nearest end's value. Callers only pass moments inside the range.
  return at < points[0].at ? points[0].mg : points[points.length - 1].mg;
}

function pathFor(
  points: readonly CurvePoint[],
  xOf: (at: EpochMs) => number,
  yOf: (mg: number) => number,
): string {
  return points
    .map((p, index) => `${index === 0 ? 'M' : 'L'}${xOf(p.at).toFixed(1)} ${yOf(p.mg).toFixed(1)}`)
    .join(' ');
}

/**
 * Hour ticks on whole local hours that are multiples of the chosen spacing (3, 6, or 12 hours): the
 * finest spacing whose labels fit the plot width.
 */
export function hourTicks(range: TimeRange, plotWidth: number): EpochMs[] {
  const maxTicks = Math.max(2, Math.floor(plotWidth / MIN_LABEL_SPACING));
  let ticks: EpochMs[] = [];
  for (const step of TICK_STEPS_HOURS) {
    ticks = ticksEvery(range, step);
    if (ticks.length <= maxTicks) {
      return ticks;
    }
  }
  return ticks;
}

function ticksEvery(range: TimeRange, stepHours: number): EpochMs[] {
  const ticks: EpochMs[] = [];
  const moment = new Date(range.start);
  moment.setMinutes(0, 0, 0);
  if (moment.getTime() < range.start) {
    moment.setHours(moment.getHours() + 1);
  }
  while (moment.getHours() % stepHours !== 0) {
    moment.setHours(moment.getHours() + 1);
  }
  while (moment.getTime() < range.end) {
    ticks.push(moment.getTime());
    moment.setHours(moment.getHours() + stepHours);
  }
  return ticks;
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
    height: HEIGHT,
  },
});
