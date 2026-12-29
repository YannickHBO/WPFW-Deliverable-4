import { formatNumber } from '../format.js';
import { translate, useT } from '../language.js';
import { useId, useState } from 'react';
import { formatDuration, formatPace } from './activityFormat.js';
import { niceStep } from './streamSeries.js';
import useWidth from './useWidth.js';

// One chart along the distance (outdoors) or the time (indoors), with a checkbox per measurement: pace, heart rate,
// elevation and cadence, alone or on top of each other. They have different units, so one chart never gets two
// scales: with one line on, the y-axis shows its real values; with more, every line is drawn from its own lowest to
// its own highest value, and the line above the chart reads out the real values at the cursor. The map shows the
// same spot. Each measurement keeps its own colour (styles.css, --series-*); elevation is also a filled area.

const PLOT_HEIGHT = 220;
const TOP = 8;
const AXIS_HEIGHT = 22;
const RIGHT = 10;
const LEFT_WITH_AXIS = 52;
const LEFT_WITHOUT_AXIS = 10;

/** Drawn back to front: the elevation area at the back, heart rate on top. */
const DRAW_ORDER = ['altitude', 'cadence', 'speed', 'pace', 'heartRate'];

/** Steps for a time axis or a pace axis, in seconds: round minutes, not 20 or 50 seconds. */
const TIME_STEPS = [10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200];
const timeStep = (span, wanted) => TIME_STEPS.find((step) => step >= span / wanted) ?? 7200;

function yTicks(series) {
  const [low, high] = series.domain;
  const step = series.key === 'pace' ? timeStep(high - low, 4) : niceStep(high - low, 4);
  const ticks = [];
  for (let v = Math.ceil(low / step) * step; v <= high; v += step) ticks.push(v);
  return ticks;
}

const tickLabel = (series, value) => (series.key === 'pace' ? formatPace(value).replace(' /km', '') : String(Math.round(value)));

/** The stretches without an empty bucket, as lists of [x, y]. A line breaks where the privacy zone was cut out. */
function runs(values, x, y) {
  const result = [];
  let current = [];
  values.forEach((value, i) => {
    if (value === null) {
      if (current.length > 0) result.push(current);
      current = [];
      return;
    }
    current.push([x(i), y(value)]);
  });
  if (current.length > 0) result.push(current);
  return result;
}

const linePath = (stretches) =>
  stretches.map((points) => points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join('')).join('');

const areaPath = (stretches, bottom) =>
  stretches.map((points) => `${linePath([points])}L${points.at(-1)[0].toFixed(1)},${bottom}L${points[0][0].toFixed(1)},${bottom}Z`).join('');

/** "from 4:48 to 6:10 /km, 5:21 on average" for a screen reader. */
function describe(series) {
  const t = translate;
  const values = series.values.filter((v) => v !== null);
  if (values.length === 0) return t(`${series.label}: no measurements.`, `${series.label}: geen metingen.`);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const [fastest, slowest] = series.inverted ? [low, high] : [high, low];
  return t(
    `${series.label}: from ${series.format(slowest)} to ${series.format(fastest)}, ${series.format(mean)} on average.`,
    `${series.label}: van ${series.format(slowest)} tot ${series.format(fastest)}, gemiddeld ${series.format(mean)}.`
  );
}

/** A dot in the colour of a measurement, next to its name or value. */
function Dot({ seriesKey }) {
  return (
    <svg width="10" height="10" aria-hidden="true" className="stream-charts__dot">
      <circle className={`stream-chart__dot series-${seriesKey}`} cx="5" cy="5" r="4.5" />
    </svg>
  );
}

/** Rows for the table view: one per kilometre (or half) outdoors, one per few minutes indoors. */
function tableRows(data) {
  const step = data.axis === 'distance'
    ? (data.end > 30 ? 2 : data.end > 12 ? 1 : 0.5)
    : timeStep(data.end, 30);
  const width = data.end / data.buckets.length;
  const rows = [];
  for (let x = step; x <= data.end + step / 2; x += step) {
    const bucket = Math.min(data.buckets.length - 1, Math.max(0, Math.round(Math.min(x, data.end) / width - 0.5)));
    rows.push({ x: Math.min(x, data.end), bucket });
  }
  return rows;
}

/**
 * @param data from buildSeries
 * @param hover the bucket under the pointer or keyboard cursor, or null
 * @param onHover (bucket | null) => void
 */
export default function StreamCharts({ data, hover, onHover }) {
  const t = useT();
  const [ref, width] = useWidth();
  const readoutId = useId();
  // Pace (or speed) and heart rate to start with: four lines at once is a lot to read. The others are a click away.
  const [shown, setShown] = useState(() => {
    const start = data.series.filter((s) => ['pace', 'speed', 'heartRate'].includes(s.key)).map((s) => s.key);
    return new Set(start.length > 0 ? start : data.series.slice(0, 1).map((s) => s.key));
  });

  const visible = data.series.filter((s) => shown.has(s.key));
  const single = visible.length === 1 ? visible[0] : null;
  const left = single ? LEFT_WITH_AXIS : LEFT_WITHOUT_AXIS;
  const count = data.buckets.length;
  const height = TOP + PLOT_HEIGHT + AXIS_HEIGHT;
  const bottom = TOP + PLOT_HEIGHT;
  const xOf = (bucket) => left + ((bucket + 0.5) / count) * (width - left - RIGHT);
  const xPixel = (x) => left + (x / (data.end || 1)) * (width - left - RIGHT);

  /** Every line from its own lowest to its own highest value. Pace: faster is lower, and drawn higher up. */
  const yOf = (series) => (value) => {
    const [low, high] = series.domain;
    const share = (Math.min(high, Math.max(low, value)) - low) / (high - low);
    return TOP + (series.inverted ? share : 1 - share) * PLOT_HEIGHT;
  };

  function toggle(key) {
    setShown((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function bucketAt(clientX) {
    const box = ref.current.getBoundingClientRect();
    const share = (clientX - box.left - left) / (width - left - RIGHT);
    return Math.min(count - 1, Math.max(0, Math.floor(share * count)));
  }

  function handleKey(event) {
    const step = event.shiftKey ? Math.max(1, Math.round(count / 20)) : 1;
    const next = {
      ArrowRight: Math.min(count - 1, (hover ?? -1) + step),
      ArrowLeft: Math.max(0, (hover ?? count) - step),
      Home: 0,
      End: count - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onHover(next);
  }

  const xTicks = [];
  const xStep = data.axis === 'distance'
    ? niceStep(data.end, Math.max(2, Math.floor(width / 90)))
    : timeStep(data.end, Math.max(2, Math.floor(width / 90)));
  for (let x = 0; x <= data.end; x += xStep) xTicks.push(x);

  const drawn = [...visible].sort((a, b) => DRAW_ORDER.indexOf(a.key) - DRAW_ORDER.indexOf(b.key));

  return (
    <div className="stream-charts">
      {/* One button per measurement: pressed = on the chart. The last one stays on: an empty chart says nothing. */}
      <div className="stream-charts__choice" role="group" aria-label={t('Lines on the chart', 'Lijnen in de grafiek')}>
        {data.series.map((series) => {
          const on = shown.has(series.key);
          return (
            <button
              key={series.key}
              type="button"
              className="stream-charts__toggle"
              aria-pressed={on}
              disabled={on && shown.size === 1}
              onClick={() => toggle(series.key)}
            >
              <Dot seriesKey={series.key} /> {series.label}
            </button>
          );
        })}
      </div>

      {/* Only while the cursor is on the chart: the values at that spot, a dot and a unit per line. */}
      <p className="stream-charts__readout" aria-live="polite" id={readoutId}>
        {hover !== null && (
          <>
            <strong>{data.formatX(data.buckets[hover].x)}</strong>
            {visible.map((s) => (
              <span key={s.key} className="stream-charts__value">
                <Dot seriesKey={s.key} />
                <span className="is-visually-hidden">{s.label}</span>
                {s.values[hover] === null ? '–' : s.format(s.values[hover])}
              </span>
            ))}
          </>
        )}
      </p>

      <div
        ref={ref}
        className="stream-charts__plots"
        tabIndex={0}
        role="group"
        aria-label={t(
          `Chart along the ${data.axis === 'distance' ? 'distance' : 'time'}.${single ? '' : ' Every line has its own scale, from its lowest to its highest value; for pace, faster is higher.'} Arrow keys move the cursor and read out the values, Shift moves faster, Home and End go to the start and the end.`,
          `Grafiek langs de ${data.axis === 'distance' ? 'afstand' : 'tijd'}.${single ? '' : ' Elke lijn heeft een eigen schaal, van de laagste tot de hoogste waarde; bij tempo is sneller hoger.'} Met de pijltjestoetsen beweeg je de cursor en hoor je de waarden, Shift gaat sneller, Home en End gaan naar het begin en het eind.`
        )}
        aria-describedby={readoutId}
        onPointerMove={(event) => onHover(bucketAt(event.clientX))}
        onPointerLeave={() => onHover(null)}
        onKeyDown={handleKey}
        onBlur={() => onHover(null)}
      >
        <svg width={width} height={height} role="img" aria-label={visible.map(describe).join(' ')} className="stream-chart__svg">
          {single
            ? yTicks(single).map((tick) => (
              <g key={tick}>
                <line className="stream-chart__grid" x1={left} x2={width - RIGHT} y1={yOf(single)(tick)} y2={yOf(single)(tick)} />
                <text className="stream-chart__tick" x={left - 6} y={yOf(single)(tick)} dy="0.32em" textAnchor="end">
                  {tickLabel(single, tick)}
                </text>
              </g>
            ))
            : [0.25, 0.5, 0.75].map((share) => (
              <line key={share} className="stream-chart__grid" x1={left} x2={width - RIGHT} y1={TOP + share * PLOT_HEIGHT} y2={TOP + share * PLOT_HEIGHT} />
            ))}

          {drawn.map((series) => {
            const stretches = runs(series.values, xOf, yOf(series));
            return (
              <g key={series.key}>
                {series.key === 'altitude' && <path className="stream-chart__area series-altitude" d={areaPath(stretches, bottom)} />}
                <path className={`stream-chart__line series-${series.key}`} d={linePath(stretches)} />
              </g>
            );
          })}

          <line className="stream-chart__axis" x1={left} x2={width - RIGHT} y1={bottom} y2={bottom} />
          {xTicks.map((tick) => (
            // Without a y-axis the first label starts at the edge: centred, it would be cut off.
            <text key={tick} className="stream-chart__tick" x={xPixel(tick)} y={bottom + 16} textAnchor={xPixel(tick) < 30 ? 'start' : 'middle'}>
              {data.axis === 'distance' ? `${formatNumber(tick, 2)} km` : formatDuration(tick)}
            </text>
          ))}

          {hover !== null && (
            <g>
              <line className="stream-chart__crosshair" x1={xOf(hover)} x2={xOf(hover)} y1={TOP} y2={bottom} />
              {drawn.map((series) => series.values[hover] !== null && (
                <circle key={series.key} className={`stream-chart__dot series-${series.key}`} cx={xOf(hover)} cy={yOf(series)(series.values[hover])} r="4" />
              ))}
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
                <th scope="col">{data.axis === 'distance' ? t('Distance', 'Afstand') : t('Time', 'Tijd')}</th>
                {data.series.map((s) => <th key={s.key} scope="col">{s.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {tableRows(data).map((row) => (
                <tr key={row.x}>
                  <th scope="row">{data.formatX(row.x)}</th>
                  {data.series.map((s) => (
                    <td key={s.key}>{s.values[row.bucket] === null ? '–' : s.format(s.values[row.bucket])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
