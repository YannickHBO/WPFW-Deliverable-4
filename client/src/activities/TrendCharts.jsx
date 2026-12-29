import { useId, useRef, useState } from 'react';
import { formatDecimal, formatLongDate, formatNumber } from '../format.js';
import { useT } from '../language.js';
import { formatPace } from './activityFormat.js';
import { injuryName } from './EventIcon.jsx';
import { niceStep } from './streamSeries.js';
import useWidth from './useWidth.js';

// The two charts of the running page. Neither has two y-axes: the training load has no unit worth a number, so it is
// a line without an axis over the kilometres. As on the activity page: the cursor (mouse or arrow keys)
// reads out the values above the chart, and the table view has every value.

const LEFT = 44;
const RIGHT = 12;
const TOP = 8;
const AXIS_HEIGHT = 22;

/** Ticks from 0 to just above the highest value, about `wanted` of them. */
function ticksUpTo(high, wanted) {
  const step = niceStep(high || 1, wanted);
  const ticks = [];
  for (let value = 0; value <= high + step / 2; value += step) ticks.push(value);
  return ticks;
}

/** Hover with the mouse, or with the arrow keys once the chart has focus: the index of the point, or null. */
function useCursor(count) {
  const [hover, setHover] = useState(null);
  function onKeyDown(event) {
    const step = event.shiftKey ? Math.max(1, Math.round(count / 10)) : 1;
    const next = {
      ArrowRight: Math.min(count - 1, (hover ?? -1) + step),
      ArrowLeft: Math.max(0, (hover ?? count) - step),
      Home: 0,
      End: count - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setHover(next);
  }
  return { hover, setHover, onKeyDown, onBlur: () => setHover(null), onPointerLeave: () => setHover(null) };
}

/** The share of the plot's width before the pointer, as an index of one of `count` equal columns. */
function indexAt(event, element, left, width, count) {
  const box = element.getBoundingClientRect();
  const share = (event.clientX - box.left - left) / (width - left - RIGHT);
  return Math.min(count - 1, Math.max(0, Math.floor(share * count)));
}

function Swatch({ className }) {
  return (
    <svg width="10" height="10" aria-hidden="true" className="stream-charts__dot">
      <rect className={className} x="0.5" y="0.5" width="9" height="9" />
    </svg>
  );
}

/** The marathon's mark in the legend: a short upright stroke, like the line in the chart. */
function MarathonSwatch() {
  return (
    <svg width="10" height="10" aria-hidden="true" className="stream-charts__dot">
      <rect className="trend-chart__swatch--marathon" x="3.5" y="0" width="3" height="10" />
    </svg>
  );
}

/** The injury's mark in the legend: a dashed upright stroke, like in the chart. */
function InjurySwatch() {
  return (
    <svg width="10" height="10" aria-hidden="true" className="stream-charts__dot">
      <line className="trend-chart__injury" x1="5" x2="5" y1="0" y2="10" />
    </svg>
  );
}

/** The usual recovery's mark in the legend: a small faint block, like the band in the chart. */
function RecoverySwatch() {
  return (
    <svg width="12" height="10" aria-hidden="true" className="stream-charts__dot">
      <rect className="trend-chart__recovery-swatch" x="0" y="0" width="12" height="10" />
    </svg>
  );
}

/** The holiday's mark in the legend: a small hatched block, like the band in the chart. */
function HolidaySwatch({ pattern }) {
  return (
    <svg width="12" height="10" aria-hidden="true" className="stream-charts__dot">
      <rect x="0" y="0" width="12" height="10" fill={`url(#${pattern})`} />
    </svg>
  );
}

/** The line's mark in the legend: a short stretch of line. */
function LineSwatch() {
  return (
    <svg width="12" height="10" aria-hidden="true" className="stream-charts__dot">
      <line className="stream-chart__line series-fitness" x1="0" x2="12" y1="5" y2="5" />
    </svg>
  );
}

/** The week (index) a day falls in, or -1 when it is outside the chart. Weeks start on Monday: "2026-10-26". */
function weekOf(weeks, day) {
  const index = weeks.findLastIndex((w) => w.week <= day);
  if (index < 0) return -1;
  const end = new Date(`${weeks[index].week}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 7);
  return day < end.toISOString().slice(0, 10) ? index : -1;
}

/** Days from one ISO date to another: "2026-06-01" to "2026-06-08" is 7. */
const daysBetween = (from, to) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;

/** An injury's usual recovery in whole weeks: "6–30". */
const recoveryWeeks = (injury) => `${Math.round(injury.shortestDays / 7)}–${Math.round(injury.longestDays / 7)}`;

/** The first and last week (index) of a stretch of days, cut off at the ends of the chart; null when it is outside. */
function weekSpan(weeks, from, to) {
  if (to < weeks[0].week) return null;
  const first = from < weeks[0].week ? 0 : weekOf(weeks, from);
  if (first < 0) return null;
  const last = weekOf(weeks, to);
  return { first, last: last < 0 ? weeks.length - 1 : last };
}

/** The x-axis labels: the first week of every quarter, or of every month when few quarters show, as many as fit. */
function axisLabels(shown, plotWidth) {
  const starts = (months) => shown
    .map((w, index) => ({ index, month: w.week.slice(0, 7), previous: shown[index - 1]?.week.slice(0, 7) }))
    .filter(({ month, previous }) => months.includes(month.slice(5)) && previous !== month);
  const quarters = starts(['01', '04', '07', '10']);
  const candidates = quarters.length >= 3 ? quarters : starts(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']);
  const every = Math.max(1, Math.ceil(candidates.length / Math.max(1, Math.floor(plotWidth / 70))));
  return candidates.filter((_, i) => i % every === 0);
}

const PLOT_HEIGHT = 220;
const MARK_ROW = 16; // One row of marker names above the plot.
const MARK_CHAR = 7.5; // About the width of a character of a marker name, to keep two names apart.
const BRUSH_HEIGHT = 40;
const BRUSH_AXIS = 16;
const MIN_WEEKS = 4; // The narrowest the zoom goes.

/**
 * The kilometres per week as bars, with the training load (CTL) as a line over them, and the marathon and my published
 * injuries as marks, my published holidays as hatched bands. An injury with a type gets a band from its first day: full
 * until runners usually start to be recovered, fading out to when nearly all are. The CTL has no numbers: its unit is arbitrary, only its rise and fall
 * mean something, so it gets no second axis; it fills the height of the plot. The cursor and the table give it as a
 * share of the highest week. Below the chart a small overview of all weeks: drag over it (or move its handles with the
 * arrow keys) to zoom in.
 * @param weeks [{week: "2026-05-04", fitness, km}] from the API, oldest first; every week, none skipped
 * @param marathons ["2026-11-01"]: the days I ran a marathon
 * @param injuries [{from, to, type, shortestDays, longestDays}]: published injuries; without a type the days are null
 * @param holidays [{from, to}]: published holidays
 */
export function FitnessChart({ weeks, marathons = [], injuries = [], holidays = [] }) {
  const t = useT();
  const [ref, width] = useWidth();
  const brushRef = useRef(null);
  const drag = useRef(null);
  const readoutId = useId();
  const recoveryId = `recovery${useId().replace(/[^a-zA-Z0-9]/g, '')}`; // An id that url(#...) takes.
  const hatchId = `hatch${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const all = weeks.length;
  const [range, setRange] = useState(null); // null: every week
  const start = Math.min(range?.start ?? 0, all - 1);
  const end = Math.min(range?.end ?? all - 1, all - 1);
  const shown = weeks.slice(start, end + 1);
  const count = shown.length;
  const cursor = useCursor(count);
  const hover = cursor.hover !== null && cursor.hover < count ? cursor.hover : null;

  function zoom(from, to) {
    setRange(from <= 0 && to >= all - 1 ? null : { start: from, end: to });
    cursor.setHover(null);
  }

  const peak = weeks.reduce((best, w) => (w.fitness > best.fitness ? w : best), weeks[0]);
  const share = (fitness) => (peak.fitness > 0 ? Math.round((fitness / peak.fitness) * 100) : 0);

  // The marks, in the weeks of the whole chart; a fitness week ends on Sunday, so a marathon on a Sunday sits on its point.
  const races = marathons.map((day) => ({ day, index: weekOf(weeks, day) })).filter((race) => race.index >= 0);
  // The usual recovery in weeks of the chart, from its first Monday: fractions, as it starts and ends on a day.
  const hurts = injuries.map((injury) => {
    const span = weekSpan(weeks, injury.from, injury.to);
    if (!span) return null;
    const day = daysBetween(weeks[0].week, injury.from);
    const recovery = injury.type && {
      from: day / 7, shortest: (day + injury.shortestDays) / 7, longest: (day + injury.longestDays) / 7
    };
    return { ...injury, span, recovery, through: recovery ? Math.min(all - 1, Math.floor(recovery.longest)) : span.last };
  }).filter(Boolean);
  const raceIn = (index) => races.find((race) => race.index === index);
  const hurtIn = (index) => hurts.find(({ span }) => span.first <= index && index <= span.last);
  // The injury whose days or usual recovery this week falls in.
  const injuryAt = (index) => hurts.find(({ span, through }) => span.first <= index && index <= Math.max(span.last, through));
  // ISO in the table, written out in the line above the chart. With a type it names it and its usual recovery.
  const injuryText = (injury, date = (day) => day) => {
    const name = injury.type ? injuryName(injury.type).toLowerCase() : t('injury', 'blessure');
    const when = injury.from === injury.to
      ? t(`${name} on ${date(injury.from)}`, `${name} op ${date(injury.from)}`)
      : t(`${name} from ${date(injury.from)} to ${date(injury.to)}`, `${name} van ${date(injury.from)} tot ${date(injury.to)}`);
    return injury.type
      ? `${when}, ${t(`usually ${recoveryWeeks(injury)} weeks to recover`, `herstel meestal ${recoveryWeeks(injury)} weken`)}`
      : when;
  };
  const xOfWeeks = (weeksIn) => LEFT + (weeksIn - start) * column; // A day's place, in weeks from the first Monday.

  // Holidays, from the start of their first day to the end of their last, in weeks of the chart.
  const trips = holidays.map((holiday) => ({
    ...holiday,
    span: weekSpan(weeks, holiday.from, holiday.to),
    first: daysBetween(weeks[0].week, holiday.from) / 7,
    last: (daysBetween(weeks[0].week, holiday.to) + 1) / 7
  })).filter((holiday) => holiday.span);
  const tripIn = (index) => trips.find(({ span }) => span.first <= index && index <= span.last);
  const holidayText = (holiday, date = (day) => day) => (holiday.from === holiday.to
    ? t(`holiday on ${date(holiday.from)}`, `vakantie op ${date(holiday.from)}`)
    : t(`holiday from ${date(holiday.from)} to ${date(holiday.to)}`, `vakantie van ${date(holiday.from)} tot ${date(holiday.to)}`));

  const plotWidth = width - LEFT - RIGHT;
  const column = plotWidth / count;
  const xOf = (index) => LEFT + (index + 0.5) * column;

  // The marks that show in the zoomed weeks, with their names above the plot: a second row when two would touch.
  const marks = [
    ...races.filter((race) => race.index >= start && race.index <= end)
      .map((race) => ({ key: `m${race.day}`, kind: 'marathon', x: xOf(race.index - start), index: race.index - start, text: t('Marathon', 'Marathon') })),
    ...hurts.filter(({ span }) => span.last >= start && span.first <= end).map(({ from, span, type }) => {
      const first = Math.max(span.first, start) - start;
      const last = Math.min(span.last, end) - start;
      const text = type ? injuryName(type) : t('Injury', 'Blessure');
      return { key: `i${from}`, kind: 'injury', first, last, x: (xOf(first) + xOf(last)) / 2, text };
    })
  ].sort((a, b) => a.x - b.x);
  const rowEnds = [-Infinity, -Infinity];
  const named = marks.map((mark) => {
    const half = (mark.text.length * MARK_CHAR) / 2;
    const labelX = Math.min(Math.max(mark.x, LEFT + half), width - RIGHT - half);
    const row = rowEnds[0] <= labelX - half - 8 ? 0 : 1;
    rowEnds[row] = labelX + half;
    return { ...mark, labelX, row };
  });
  // Room for the names: the same at every zoom, so the chart and the zoom below it don't jump while you drag.
  const rows = Math.min(2, races.length + hurts.length);
  const top = TOP + rows * MARK_ROW;
  const bottom = top + PLOT_HEIGHT;
  const height = bottom + AXIS_HEIGHT;

  const kmTicks = ticksUpTo(Math.max(...shown.map((w) => w.km)), 4);
  const kmHigh = kmTicks.at(-1);
  const yKm = (value) => top + (1 - value / kmHigh) * PLOT_HEIGHT;
  const lineHigh = Math.max(...shown.map((w) => w.fitness)) || 1;
  const yLine = (fitness) => bottom - (fitness / lineHigh) * PLOT_HEIGHT * 0.92;
  const line = shown.map((w, i) => `${i ? 'L' : 'M'}${xOf(i).toFixed(1)},${yLine(w.fitness).toFixed(1)}`).join('');
  const barWidth = Math.max(1, column - 2); // A 2px gap between the bars.
  const labels = axisLabels(shown, plotWidth);

  // The overview below: all weeks, the line scaled to the highest week, the zoomed part as a window.
  const edge = (index) => LEFT + (index / all) * plotWidth;
  const yBrush = (fitness) => 4 + (1 - (peak.fitness ? fitness / peak.fitness : 0)) * (BRUSH_HEIGHT - 8);
  const brushLine = weeks.map((w, i) => `${i ? 'L' : 'M'}${(edge(i) + plotWidth / all / 2).toFixed(1)},${yBrush(w.fitness).toFixed(1)}`).join('');
  const years = weeks
    .map((w, index) => ({ index, year: w.week.slice(0, 4), previous: weeks[index - 1]?.week.slice(0, 4) }))
    .filter(({ index, year, previous }) => index > 0 && year !== previous);
  const zoomed = range !== null;
  const span = end - start;

  /** How far beside a handle a press still takes it: a finger needs more room than the 8px handle. */
  const reachOf = (event) => (event.pointerType === 'touch' ? 16 : 8);

  /** Whether the pointer is on the bar itself, or within reach of a handle at its ends; not on the margin or the years. */
  function onTrack(event) {
    const box = brushRef.current.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    const reach = reachOf(event);
    return y >= 0 && y <= BRUSH_HEIGHT && x >= LEFT - reach && x <= width - RIGHT + reach;
  }

  function onBrushDown(event) {
    if (event.button !== 0 || !onTrack(event)) return;
    const box = brushRef.current.getBoundingClientRect();
    const x = event.clientX - box.left;
    const index = indexAt(event, brushRef.current, LEFT, width, all);
    // A handle, also when every week shows; the nearest one when both are within reach.
    const reach = reachOf(event);
    const toStart = Math.abs(x - edge(start));
    const toEnd = Math.abs(x - edge(end + 1));
    const mode = Math.min(toStart, toEnd) <= reach ? (toStart <= toEnd ? 'start' : 'end')
      : zoomed && x > edge(start) && x < edge(end + 1) ? 'move' : 'new';
    drag.current = { mode, anchor: index, offset: index - start, x: event.clientX, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onBrushMove(event) {
    const current = drag.current;
    if (!current) return;
    const index = indexAt(event, brushRef.current, LEFT, width, all);
    // Nothing moves before a real drag: a hand that trembles during a click doesn't shift an edge or start a selection.
    if (Math.abs(event.clientX - current.x) >= 4) current.moved = true;
    if (!current.moved) return;
    if (current.mode === 'start') zoom(Math.min(index, end - MIN_WEEKS + 1), end);
    else if (current.mode === 'end') zoom(start, Math.max(index, start + MIN_WEEKS - 1));
    else if (current.mode === 'move') {
      const from = Math.min(Math.max(index - current.offset, 0), all - 1 - span);
      zoom(from, from + span);
    } else {
      let from = Math.min(index, current.anchor);
      let to = Math.max(index, current.anchor);
      if (to - from < MIN_WEEKS - 1) {
        if (index >= current.anchor) to = Math.min(all - 1, from + MIN_WEEKS - 1);
        else from = Math.max(0, to - MIN_WEEKS + 1);
      }
      zoom(from, to);
    }
  }

  function onBrushUp(event) {
    const current = drag.current;
    drag.current = null;
    // A click beside the window moves the window there.
    if (current?.mode === 'new' && !current.moved && zoomed) {
      const index = indexAt(event, brushRef.current, LEFT, width, all);
      const from = Math.min(Math.max(index - Math.floor(span / 2), 0), all - 1 - span);
      zoom(from, from + span);
    }
  }

  /** The arrow keys on a handle or the window: one week, Shift a tenth of all weeks, Home and End to the ends. */
  function onBrushKey(event, which) {
    const step = event.shiftKey ? Math.max(1, Math.round(all / 10)) : 1;
    const move = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[event.key];
    const home = event.key === 'Home';
    const finish = event.key === 'End';
    if (move === undefined && !home && !finish) return;
    event.preventDefault();
    if (which === 'start') {
      const to = home ? 0 : finish ? end - MIN_WEEKS + 1 : start + move;
      zoom(Math.min(Math.max(to, 0), end - MIN_WEEKS + 1), end);
    } else if (which === 'end') {
      const to = home ? start + MIN_WEEKS - 1 : finish ? all - 1 : end + move;
      zoom(start, Math.max(Math.min(to, all - 1), start + MIN_WEEKS - 1));
    } else {
      const from = Math.min(Math.max(home ? 0 : finish ? all - 1 - span : start + move, 0), all - 1 - span);
      zoom(from, from + span);
    }
  }

  const handle = (which, index, x) => (
    <rect
      className="trend-brush__handle"
      x={x - 4}
      y={0}
      width={8}
      height={BRUSH_HEIGHT}
      tabIndex={0}
      role="slider"
      aria-label={which === 'start' ? t('First week shown', 'Eerste getoonde week') : t('Last week shown', 'Laatste getoonde week')}
      aria-valuemin={0}
      aria-valuemax={all - 1}
      aria-valuenow={index}
      aria-valuetext={weeks[index].week}
      onKeyDown={(event) => onBrushKey(event, which)}
    />
  );

  return (
    <div className="stream-charts trend-chart">
      <p className="stream-charts__readout" aria-live="polite" id={readoutId}>
        {hover === null ? (
          <>
            <span className="stream-charts__value"><LineSwatch />CTL</span>
            <span className="stream-charts__value"><Swatch className="trend-chart__swatch trend-chart__swatch--km" />{t('km per week', 'km per week')}</span>
            {races.length > 0 && <span className="stream-charts__value"><MarathonSwatch />{t('Marathon', 'Marathon')}</span>}
            {hurts.length > 0 && <span className="stream-charts__value"><InjurySwatch />{t('Injury', 'Blessure')}</span>}
            {hurts.some((injury) => injury.recovery) && (
              <span className="stream-charts__value"><RecoverySwatch />{t('Usual recovery', 'Gebruikelijk herstel')}</span>
            )}
            {trips.length > 0 && <span className="stream-charts__value"><HolidaySwatch pattern={hatchId} />{t('Holiday', 'Vakantie')}</span>}
          </>
        ) : (
          <>
            <strong>{t(`Week of ${formatLongDate(shown[hover].week)}`, `Week van ${formatLongDate(shown[hover].week)}`)}</strong>
            <span className="stream-charts__value">
              <LineSwatch />{t(`CTL ${share(shown[hover].fitness)}% of the peak`, `CTL ${share(shown[hover].fitness)}% van de piek`)}
            </span>
            <span className="stream-charts__value">
              <Swatch className="trend-chart__swatch trend-chart__swatch--km" />{formatDecimal(shown[hover].km, 1)} km
            </span>
            {raceIn(hover + start) && (
              <span className="stream-charts__value"><MarathonSwatch />{t(`marathon on ${formatLongDate(raceIn(hover + start).day)}`, `marathon op ${formatLongDate(raceIn(hover + start).day)}`)}</span>
            )}
            {injuryAt(hover + start) && (
              <span className="stream-charts__value"><InjurySwatch />{injuryText(injuryAt(hover + start), formatLongDate)}</span>
            )}
            {tripIn(hover + start) && (
              <span className="stream-charts__value"><HolidaySwatch pattern={hatchId} />{holidayText(tripIn(hover + start), formatLongDate)}</span>
            )}
          </>
        )}
      </p>

      <div
        ref={ref}
        className="stream-charts__plots"
        tabIndex={0}
        role="group"
        aria-label={t(
          'Kilometres per week, with the chronic training load (CTL) as a line over them. Arrow keys move the cursor and read out the values, Shift moves faster, Home and End go to the first and the last week.',
          'Kilometers per week, met de chronische trainingsbelasting (CTL) als lijn erover. Met de pijltjestoetsen beweeg je de cursor en hoor je de waarden, Shift gaat sneller, Home en End gaan naar de eerste en de laatste week.'
        )}
        aria-describedby={readoutId}
        onPointerMove={(event) => cursor.setHover(indexAt(event, ref.current, LEFT, width, count))}
        onPointerLeave={cursor.onPointerLeave}
        onKeyDown={cursor.onKeyDown}
        onBlur={cursor.onBlur}
      >
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={t(
            `From ${shown[0].week} to ${shown.at(-1).week}. The training load was highest in the week of ${peak.week}.`
              + races.map((race) => ` Marathon on ${race.day}: ${share(weeks[race.index].fitness)}% of the peak.`).join('')
              + hurts.map((injury) => ` ${injuryText(injury)}.`).join('')
              + trips.map((holiday) => ` ${holidayText(holiday)}.`).join(''),
            `Van ${shown[0].week} tot ${shown.at(-1).week}. De trainingsbelasting was het hoogst in de week van ${peak.week}.`
              + races.map((race) => ` Marathon op ${race.day}: ${share(weeks[race.index].fitness)}% van de piek.`).join('')
              + hurts.map((injury) => ` ${injuryText(injury)}.`).join('')
              + trips.map((holiday) => ` ${holidayText(holiday)}.`).join('')
          )}
          className="stream-chart__svg"
        >
          {kmTicks.map((tick) => (
            <g key={tick}>
              <line className="stream-chart__grid" x1={LEFT} x2={width - RIGHT} y1={yKm(tick)} y2={yKm(tick)} />
              <text className="stream-chart__tick" x={LEFT - 6} y={yKm(tick)} dy="0.32em" textAnchor="end">{formatNumber(tick, 0)}</text>
            </g>
          ))}

          {/* The hatching of the holidays, here and in the zoom below (url(#...) works across the page). */}
          <defs>
            <pattern id={hatchId} patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
              <line className="trend-chart__hatch" x1="0" y1="0" x2="0" y2="6" />
            </pattern>
          </defs>
          {trips.map((holiday) => {
            const x1 = Math.max(LEFT, xOfWeeks(holiday.first));
            const x2 = Math.min(width - RIGHT, xOfWeeks(holiday.last));
            return x2 > x1 && (
              <rect key={`h${holiday.from}`} x={x1} y={top} width={x2 - x1} height={PLOT_HEIGHT} fill={`url(#${hatchId})`} />
            );
          })}

          {hurts.filter((injury) => injury.recovery).map(({ from, recovery }) => {
            // Full until the shortest usual recovery (the gradient pads its first colour), faded out at the longest.
            const x1 = Math.max(LEFT, xOfWeeks(recovery.from));
            const x2 = Math.min(width - RIGHT, xOfWeeks(recovery.longest));
            if (x2 <= x1) return null;
            return (
              <g key={`r${from}`}>
                <defs>
                  <linearGradient id={`${recoveryId}-${from}`} gradientUnits="userSpaceOnUse"
                    x1={xOfWeeks(recovery.shortest)} x2={xOfWeeks(recovery.longest)} y1="0" y2="0">
                    <stop offset="0" className="trend-chart__recovery-stop" />
                    <stop offset="1" className="trend-chart__recovery-stop trend-chart__recovery-stop--end" />
                  </linearGradient>
                </defs>
                <rect x={x1} y={top} width={x2 - x1} height={PLOT_HEIGHT} fill={`url(#${recoveryId}-${from})`} />
              </g>
            );
          })}

          {named.filter((mark) => mark.kind === 'injury').map((mark) => (mark.first === mark.last
            ? <line key={mark.key} className="trend-chart__injury" x1={mark.x} x2={mark.x} y1={top} y2={bottom} />
            : <rect key={mark.key} className="trend-chart__injury-band" x={xOf(mark.first) - column / 2} y={top}
              width={xOf(mark.last) - xOf(mark.first) + column} height={PLOT_HEIGHT} />))}

          {shown.map((w, i) => w.km > 0 && (
            <rect key={w.week} className={`trend-chart__bar${i === hover ? ' is-hovered' : ''}`}
              x={xOf(i) - barWidth / 2} y={yKm(w.km)} width={barWidth} height={bottom - yKm(w.km)} />
          ))}
          <path className="stream-chart__line series-fitness" d={line} />

          {named.filter((mark) => mark.kind === 'marathon').map((mark) => (
            <g key={mark.key}>
              <line className="trend-chart__marathon" x1={mark.x} x2={mark.x} y1={top} y2={bottom} />
              <circle className="trend-chart__marathon-dot" cx={mark.x} cy={yLine(shown[mark.index].fitness)} r="4" />
            </g>
          ))}
          {named.map((mark) => (
            <text key={mark.key} className="trend-chart__label" x={mark.labelX} y={TOP + mark.row * MARK_ROW + 10} textAnchor="middle">
              {mark.text}
            </text>
          ))}

          <line className="stream-chart__axis" x1={LEFT} x2={width - RIGHT} y1={bottom} y2={bottom} />
          {labels.map(({ index, month }) => (
            <text key={month} className="stream-chart__tick" x={xOf(index)} y={bottom + 16} textAnchor="middle">
              {month}
            </text>
          ))}

          {hover !== null && (
            <g>
              <line className="stream-chart__crosshair" x1={xOf(hover)} x2={xOf(hover)} y1={top} y2={bottom} />
              <circle className="stream-chart__dot series-fitness" cx={xOf(hover)} cy={yLine(shown[hover].fitness)} r="4" />
            </g>
          )}
        </svg>
      </div>

      <div className="trend-brush" role="group" aria-label={t('Zoom: which weeks the chart shows', 'Zoom: welke weken de grafiek toont')}>
        <svg
          ref={brushRef}
          width={width}
          height={BRUSH_HEIGHT + BRUSH_AXIS}
          className="trend-brush__svg"
          onPointerDown={onBrushDown}
          onPointerMove={onBrushMove}
          onPointerUp={onBrushUp}
          onPointerCancel={() => { drag.current = null; }}
          onDoubleClick={(event) => { if (onTrack(event)) zoom(0, all - 1); }}
        >
          <rect className="trend-brush__track" x={LEFT} y={0} width={plotWidth} height={BRUSH_HEIGHT} />
          <path className="trend-brush__line" d={brushLine} />
          {races.map((race) => (
            <line key={race.day} className="trend-chart__marathon trend-brush__mark" x1={edge(race.index + 0.5)} x2={edge(race.index + 0.5)} y1={0} y2={BRUSH_HEIGHT} />
          ))}
          {trips.map((holiday) => (
            <rect key={`h${holiday.from}`} x={Math.max(LEFT, edge(holiday.first))} y={0}
              width={Math.max(0, Math.min(width - RIGHT, edge(holiday.last)) - Math.max(LEFT, edge(holiday.first)))}
              height={BRUSH_HEIGHT} fill={`url(#${hatchId})`} />
          ))}
          {hurts.map(({ from, span: weeksOf }) => (
            <line key={from} className="trend-chart__injury trend-brush__mark" x1={edge((weeksOf.first + weeksOf.last + 1) / 2)} x2={edge((weeksOf.first + weeksOf.last + 1) / 2)} y1={0} y2={BRUSH_HEIGHT} />
          ))}
          {zoomed && (
            <>
              <rect className="trend-brush__shade" x={LEFT} y={0} width={edge(start) - LEFT} height={BRUSH_HEIGHT} />
              <rect className="trend-brush__shade" x={edge(end + 1)} y={0} width={width - RIGHT - edge(end + 1)} height={BRUSH_HEIGHT} />
            </>
          )}
          <rect
            className="trend-brush__window"
            x={edge(start)}
            y={0}
            width={edge(end + 1) - edge(start)}
            height={BRUSH_HEIGHT}
            tabIndex={0}
            role="slider"
            aria-label={t('Weeks shown', 'Getoonde weken')}
            aria-valuemin={0}
            aria-valuemax={all - 1 - span}
            aria-valuenow={start}
            aria-valuetext={t(`${weeks[start].week} to ${weeks[end].week}`, `${weeks[start].week} tot ${weeks[end].week}`)}
            onKeyDown={(event) => onBrushKey(event, 'window')}
          />
          {handle('start', start, edge(start))}
          {handle('end', end, edge(end + 1))}
          {years.map(({ index, year }) => (
            <text key={year} className="stream-chart__tick" x={edge(index)} y={BRUSH_HEIGHT + 12} textAnchor="middle">{year}</text>
          ))}
        </svg>
        {zoomed && (
          <button type="button" className="trend-brush__reset" onClick={() => zoom(0, all - 1)}>{t('All weeks', 'Alle weken')}</button>
        )}
      </div>

      <details className="stream-charts__table">
        <summary>{t('Show the chart as a table', 'Toon de grafiek als tabel')}</summary>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{t('Week of', 'Week van')}</th>
                <th scope="col">{t('CTL (% of the peak)', 'CTL (% van de piek)')}</th>
                <th scope="col">km</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w, i) => (
                <tr key={w.week}>
                  <th scope="row">
                    {w.week}
                    {raceIn(i) && t(` (marathon on ${raceIn(i).day})`, ` (marathon op ${raceIn(i).day})`)}
                    {hurtIn(i) && ` (${injuryText(hurtIn(i))})`}
                    {tripIn(i) && ` (${holidayText(tripIn(i))})`}
                  </th>
                  <td className="is-number">{share(w.fitness)}</td>
                  <td className="is-number">{formatDecimal(w.km, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

const PACE_HEIGHT = 200;
const PACE_AXIS_HEIGHT = 38; // The quarter, and the year below it where it changes.

/**
 * The easy treadmill pace at the reference heart rate, one point per quarter. Faster is higher up. Only the first and
 * the last point have a label; the cursor and the table give the others.
 * @param quarters [{year, quarter, secondsPerKm, runs}] from the API, oldest first
 */
export function PaceChart({ quarters, referenceBpm }) {
  const t = useT();
  const [ref, width] = useWidth();
  const readoutId = useId();
  const count = quarters.length;
  const cursor = useCursor(count);
  const { hover } = cursor;

  const name = (q) => `${q.year} Q${q.quarter}`;
  const paces = quarters.map((q) => q.secondsPerKm);
  // Whole half minutes around the paces, with room for the labels.
  const fast = Math.floor((Math.min(...paces) - 10) / 30) * 30;
  const slow = Math.ceil((Math.max(...paces) + 10) / 30) * 30;
  const ticks = [];
  for (let pace = fast; pace <= slow; pace += (slow - fast) > 150 ? 60 : 30) ticks.push(pace);
  const column = (width - LEFT - RIGHT) / count;
  const xOf = (index) => LEFT + (index + 0.5) * column;
  const yOf = (pace) => TOP + ((pace - fast) / (slow - fast)) * PACE_HEIGHT;
  const bottom = TOP + PACE_HEIGHT;
  const height = bottom + PACE_AXIS_HEIGHT;
  const line = quarters.map((q, i) => `${i ? 'L' : 'M'}${xOf(i).toFixed(1)},${yOf(q.secondsPerKm).toFixed(1)}`).join('');
  const shortPace = (q) => formatPace(q.secondsPerKm).replace(' /km', '');
  const runs = (n) => (n === 1 ? t('1 run', '1 loopje') : t(`${n} runs`, `${n} loopjes`));
  const first = quarters[0];
  const last = quarters.at(-1);

  return (
    <div className="stream-charts trend-chart">
      <p className="stream-charts__readout" aria-live="polite" id={readoutId}>
        {hover !== null && (
          <>
            <strong>{name(quarters[hover])}</strong>
            <span className="stream-charts__value">
              <Swatch className="trend-chart__swatch series-pace" />
              {formatPace(quarters[hover].secondsPerKm)} {t(`at ${referenceBpm} bpm`, `bij ${referenceBpm} bpm`)}
            </span>
            <span className="stream-charts__value">{runs(quarters[hover].runs)}</span>
          </>
        )}
      </p>

      <div
        ref={ref}
        className="stream-charts__plots"
        tabIndex={0}
        role="group"
        aria-label={t(
          `Pace at ${referenceBpm} bpm per quarter; faster is higher. Arrow keys move the cursor and read out the values.`,
          `Tempo bij ${referenceBpm} bpm per kwartaal; sneller is hoger. Met de pijltjestoetsen beweeg je de cursor en hoor je de waarden.`
        )}
        aria-describedby={readoutId}
        onPointerMove={(event) => cursor.setHover(indexAt(event, ref.current, LEFT, width, count))}
        onPointerLeave={cursor.onPointerLeave}
        onKeyDown={cursor.onKeyDown}
        onBlur={cursor.onBlur}
      >
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={t(
            `From ${shortPace(first)} per km in ${name(first)} to ${shortPace(last)} per km in ${name(last)}.`,
            `Van ${shortPace(first)} per km in ${name(first)} naar ${shortPace(last)} per km in ${name(last)}.`
          )}
          className="stream-chart__svg"
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="stream-chart__grid" x1={LEFT} x2={width - RIGHT} y1={yOf(tick)} y2={yOf(tick)} />
              <text className="stream-chart__tick" x={LEFT - 6} y={yOf(tick)} dy="0.32em" textAnchor="end">
                {formatPace(tick).replace(' /km', '')}
              </text>
            </g>
          ))}
          <path className="stream-chart__line series-pace" d={line} />
          {quarters.map((q, i) => (
            <circle key={name(q)} className="stream-chart__dot series-pace" cx={xOf(i)} cy={yOf(q.secondsPerKm)} r={i === hover ? 6 : 4.5} />
          ))}
          {[0, count - 1].filter((i, n, all) => all.indexOf(i) === n).map((i) => {
            // On the side away from the line: below the point when its neighbour is higher up (faster).
            const neighbour = quarters[i === 0 ? 1 : count - 2];
            const below = neighbour && neighbour.secondsPerKm < quarters[i].secondsPerKm;
            return (
              <text key={i} className="trend-chart__label" x={xOf(i)} y={yOf(quarters[i].secondsPerKm) + (below ? 20 : -12)} textAnchor="middle">
                {shortPace(quarters[i])}
              </text>
            );
          })}

          <line className="stream-chart__axis" x1={LEFT} x2={width - RIGHT} y1={bottom} y2={bottom} />
          {quarters.map((q, i) => (
            <text key={name(q)} className="stream-chart__tick" x={xOf(i)} y={bottom + 16} textAnchor="middle">
              Q{q.quarter}
              {(i === 0 || quarters[i - 1].year !== q.year) && <tspan x={xOf(i)} dy="14">{q.year}</tspan>}
            </text>
          ))}
          {hover !== null && (
            <line className="stream-chart__crosshair" x1={xOf(hover)} x2={xOf(hover)} y1={TOP} y2={bottom} />
          )}
        </svg>
      </div>

      <details className="stream-charts__table">
        <summary>{t('Show the chart as a table', 'Toon de grafiek als tabel')}</summary>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{t('Quarter', 'Kwartaal')}</th>
                <th scope="col">{t(`Pace at ${referenceBpm} bpm`, `Tempo bij ${referenceBpm} bpm`)}</th>
                <th scope="col">{t('Runs', 'Loopjes')}</th>
              </tr>
            </thead>
            <tbody>
              {quarters.map((q) => (
                <tr key={name(q)}>
                  <th scope="row">{name(q)}</th>
                  <td className="is-number">{formatPace(q.secondsPerKm)}</td>
                  <td className="is-number">{q.runs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
