import { useId, useState } from 'react';
import { formatDecimal, formatNumber } from '../format.js';
import { useT } from '../language.js';
import { formatPace } from './activityFormat.js';
import { niceStep } from './streamSeries.js';
import useWidth from './useWidth.js';

// The two charts of the running page. Each has its own scale: fitness and kilometres are two plots one above the other
// on the same weeks, never one chart with two y-axes. As on the activity page: the cursor (mouse or arrow keys)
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

/** The week (index) a day falls in, or -1 when it is outside the chart. Weeks start on Monday: "2026-10-26". */
function weekOf(weeks, day) {
  const index = weeks.findLastIndex((w) => w.week <= day);
  if (index < 0) return -1;
  const end = new Date(`${weeks[index].week}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 7);
  return day < end.toISOString().slice(0, 10) ? index : -1;
}

const FITNESS_HEIGHT = 170;
const GAP = 30;
const KM_HEIGHT = 80;

/**
 * Fitness as a line over the weeks, with the kilometres per week as bars below it, and an upright line at every
 * marathon: the goal the training was for.
 * @param weeks [{week: "2026-05-04", fitness, km}] from the API, oldest first
 * @param marathons ["2026-11-01"]: the days I ran a marathon
 */
export function FitnessChart({ weeks, marathons = [] }) {
  const t = useT();
  const [ref, width] = useWidth();
  const readoutId = useId();
  const count = weeks.length;
  const cursor = useCursor(count);
  const { hover } = cursor;

  const plotWidth = width - LEFT - RIGHT;
  const column = plotWidth / count;
  const xOf = (index) => LEFT + (index + 0.5) * column;
  const fitnessTicks = ticksUpTo(Math.max(...weeks.map((w) => w.fitness)), 4);
  const fitnessHigh = fitnessTicks.at(-1);
  const yFitness = (value) => TOP + (1 - value / fitnessHigh) * FITNESS_HEIGHT;
  const kmTop = TOP + FITNESS_HEIGHT + GAP;
  const kmTicks = ticksUpTo(Math.max(...weeks.map((w) => w.km)), 2);
  const kmHigh = kmTicks.at(-1);
  const yKm = (value) => kmTop + (1 - value / kmHigh) * KM_HEIGHT;
  const bottom = kmTop + KM_HEIGHT;
  const height = bottom + AXIS_HEIGHT;

  const line = weeks.map((w, i) => `${i ? 'L' : 'M'}${xOf(i).toFixed(1)},${yFitness(w.fitness).toFixed(1)}`).join('');
  const area = `${line}L${xOf(count - 1).toFixed(1)},${yFitness(0)}L${xOf(0).toFixed(1)},${yFitness(0)}Z`;
  const barWidth = Math.max(1, column - 2); // A 2px gap between the bars.

  // A label at the first week of a quarter, as many as fit: "2026-04".
  const quarterStarts = weeks
    .map((w, index) => ({ index, month: w.week.slice(0, 7), previous: weeks[index - 1]?.week.slice(5, 7) }))
    .filter(({ month, previous }) => ['01', '04', '07', '10'].includes(month.slice(5)) && previous !== month.slice(5));
  const every = Math.max(1, Math.ceil(quarterStarts.length / Math.max(1, Math.floor(plotWidth / 70))));
  const labels = quarterStarts.filter((_, i) => i % every === 0);

  const peak = weeks.reduce((best, w) => (w.fitness > best.fitness ? w : best), weeks[0]);
  // A fitness week ends on Sunday, so a marathon on a Sunday sits exactly on its point.
  const races = marathons.map((day) => ({ day, index: weekOf(weeks, day) })).filter((race) => race.index >= 0);
  const raceIn = (index) => races.find((race) => race.index === index);

  return (
    <div className="stream-charts trend-chart">
      <p className="stream-charts__readout" aria-live="polite" id={readoutId}>
        {hover === null ? (
          <>
            <span className="stream-charts__value"><Swatch className="trend-chart__swatch series-fitness" />{t('CTL (TRIMP per day)', 'CTL (TRIMP per dag)')}</span>
            <span className="stream-charts__value"><Swatch className="trend-chart__swatch trend-chart__swatch--km" />{t('km per week', 'km per week')}</span>
            {races.length > 0 && <span className="stream-charts__value"><MarathonSwatch />{t('Marathon', 'Marathon')}</span>}
          </>
        ) : (
          <>
            <strong>{t(`Week of ${weeks[hover].week}`, `Week van ${weeks[hover].week}`)}</strong>
            <span className="stream-charts__value">
              <Swatch className="trend-chart__swatch series-fitness" />CTL {formatDecimal(weeks[hover].fitness, 1)}
            </span>
            <span className="stream-charts__value">
              <Swatch className="trend-chart__swatch trend-chart__swatch--km" />{formatDecimal(weeks[hover].km, 1)} km
            </span>
            {raceIn(hover) && (
              <span className="stream-charts__value"><MarathonSwatch />{t(`marathon on ${raceIn(hover).day}`, `marathon op ${raceIn(hover).day}`)}</span>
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
          'Chronic training load (CTL) per week, with the kilometres per week below it. Arrow keys move the cursor and read out the values, Shift moves faster, Home and End go to the first and the last week.',
          'Chronische trainingsbelasting (CTL) per week, met de kilometers per week eronder. Met de pijltjestoetsen beweeg je de cursor en hoor je de waarden, Shift gaat sneller, Home en End gaan naar de eerste en de laatste week.'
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
            `Chronic training load from ${weeks[0].week} to ${weeks.at(-1).week}, highest in the week of ${peak.week}: ${formatDecimal(peak.fitness, 1)}.`
              + races.map((race) => ` Marathon on ${race.day}: ${formatDecimal(weeks[race.index].fitness, 1)}.`).join(''),
            `Chronische trainingsbelasting van ${weeks[0].week} tot ${weeks.at(-1).week}, het hoogst in de week van ${peak.week}: ${formatDecimal(peak.fitness, 1)}.`
              + races.map((race) => ` Marathon op ${race.day}: ${formatDecimal(weeks[race.index].fitness, 1)}.`).join('')
          )}
          className="stream-chart__svg"
        >
          {fitnessTicks.map((tick) => (
            <g key={`f${tick}`}>
              <line className="stream-chart__grid" x1={LEFT} x2={width - RIGHT} y1={yFitness(tick)} y2={yFitness(tick)} />
              <text className="stream-chart__tick" x={LEFT - 6} y={yFitness(tick)} dy="0.32em" textAnchor="end">{formatNumber(tick, 0)}</text>
            </g>
          ))}
          <path className="stream-chart__area series-fitness" d={area} />
          <path className="stream-chart__line series-fitness" d={line} />

          {kmTicks.map((tick) => (
            <g key={`k${tick}`}>
              <line className="stream-chart__grid" x1={LEFT} x2={width - RIGHT} y1={yKm(tick)} y2={yKm(tick)} />
              <text className="stream-chart__tick" x={LEFT - 6} y={yKm(tick)} dy="0.32em" textAnchor="end">{formatNumber(tick, 0)}</text>
            </g>
          ))}
          {weeks.map((w, i) => w.km > 0 && (
            <rect key={w.week} className={`trend-chart__bar${i === hover ? ' is-hovered' : ''}`}
              x={xOf(i) - barWidth / 2} y={yKm(w.km)} width={barWidth} height={bottom - yKm(w.km)} />
          ))}

          <line className="stream-chart__axis" x1={LEFT} x2={width - RIGHT} y1={bottom} y2={bottom} />
          {labels.map(({ index, month }) => (
            <text key={month} className="stream-chart__tick" x={xOf(index)} y={bottom + 16} textAnchor="middle">
              {month}
            </text>
          ))}

          {races.map((race) => {
            const x = xOf(race.index);
            const left = x > LEFT + plotWidth / 2; // The name on the side with the most room.
            return (
              <g key={race.day}>
                <line className="trend-chart__marathon" x1={x} x2={x} y1={TOP} y2={bottom} />
                <circle className="trend-chart__marathon-dot" cx={x} cy={yFitness(weeks[race.index].fitness)} r="4" />
                <text className="trend-chart__label" x={left ? x - 6 : x + 6} y={TOP + 10} textAnchor={left ? 'end' : 'start'}>
                  {t('Marathon', 'Marathon')}
                </text>
              </g>
            );
          })}

          {hover !== null && (
            <g>
              <line className="stream-chart__crosshair" x1={xOf(hover)} x2={xOf(hover)} y1={TOP} y2={bottom} />
              <circle className="stream-chart__dot series-fitness" cx={xOf(hover)} cy={yFitness(weeks[hover].fitness)} r="4" />
            </g>
          )}
        </svg>
      </div>

      <details className="stream-charts__table">
        <summary>{t('Show the chart as a table', 'Toon de grafiek als tabel')}</summary>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">{t('Week of', 'Week van')}</th>
                <th scope="col">{t('CTL (TRIMP per day)', 'CTL (TRIMP per dag)')}</th>
                <th scope="col">km</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w, i) => (
                <tr key={w.week}>
                  <th scope="row">{w.week}{raceIn(i) && t(` (marathon on ${raceIn(i).day})`, ` (marathon op ${raceIn(i).day})`)}</th>
                  <td className="is-number">{formatDecimal(w.fitness, 1)}</td>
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
