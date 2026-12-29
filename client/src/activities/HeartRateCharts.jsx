import { useEffect, useMemo, useRef, useState } from 'react';
import { runTypeFamily, runTypeName } from './activityFormat.js';
import { useDataSource } from './dataSource.js';
import { useT } from '../language.js';

const AXIS_LOW = 110;
const range = (band) => (band.minBpm === null ? `≤ ${band.maxBpm}` : `${band.minBpm}–${band.maxBpm}`);

/**
 * The heart-rate band of each run type on one bpm axis, the grades' reference. Run types with the same band share a
 * row ("Medium-long, Long"); the rows of the types in `shown` stand out.
 * @param bands [{runType, minBpm, maxBpm}] from easy to hard, as the API sends them
 * @param shown the run types of this day: the day's own and those of runs graded on their own
 */
export function BandChart({ bands, shown }) {
  const t = useT();
  const rows = useMemo(() => {
    const byBand = new Map();
    for (const band of bands) {
      const key = `${band.minBpm}-${band.maxBpm}`;
      if (!byBand.has(key)) byBand.set(key, { ...band, types: [] });
      byBand.get(key).types.push(band.runType);
    }
    return [...byBand.values()];
  }, [bands]);
  if (rows.length === 0) return null;

  const high = Math.ceil(Math.max(...rows.map((row) => row.maxBpm)) / 10) * 10;
  const at = (bpm) => `${((bpm - AXIS_LOW) / (high - AXIS_LOW)) * 100}%`;
  const ticks = [];
  for (let bpm = AXIS_LOW + 10; bpm < high; bpm += 20) ticks.push(bpm);

  return (
    <section className="hr-bands" aria-labelledby="hr-bands-title">
      <h3 id="hr-bands-title">{t('Heart-rate bands', 'Hartslagzones per type')}</h3>
      <table className="hr-bands__table">
        <thead className="is-visually-hidden">
          <tr>
            <th scope="col">{t('Run type', 'Type loop')}</th>
            <th scope="col">{t('Band', 'Zone')}</th>
            <th scope="col">bpm</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            // A speed variant has the band of its base run: the base names the row.
            const names = row.types.filter((type) => !type.endsWith('_speed')).map(runTypeName).join(', ');
            const isShown = row.types.some((type) => shown.has(type));
            return (
              <tr key={row.types[0]} className={isShown ? 'is-shown' : undefined}>
                <th scope="row">{names}</th>
                <td className="hr-bands__track" aria-hidden="true">
                  <span
                    className={`hr-bands__bar plan-type-${runTypeFamily(row.types[0])}${row.minBpm === null ? ' is-open' : ''}`}
                    style={{ left: at(row.minBpm ?? AXIS_LOW), right: `calc(100% - ${at(row.maxBpm)})` }}
                  />
                </td>
                <td className="hr-bands__range">{range(row)}</td>
              </tr>
            );
          })}
          <tr className="hr-bands__axis" aria-hidden="true">
            <th />
            <td className="hr-bands__track">
              {ticks.map((bpm) => <span key={bpm} style={{ left: at(bpm) }}>{bpm}</span>)}
            </td>
            <td>bpm</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}

/** Heart rate per 10 seconds: plenty for an hour on a 600-wide chart, and it calms the watch's jumps. */
const STEP = 10;

function buckets(streams) {
  const { seconds, heartRate } = streams;
  if (!heartRate) return [];
  const sums = new Map();
  seconds.forEach((second, i) => {
    if (heartRate[i] === null) return;
    const key = Math.floor(second / STEP);
    const sum = sums.get(key) ?? [0, 0];
    sums.set(key, [sum[0] + heartRate[i], sum[1] + 1]);
  });
  return [...sums.entries()].sort((a, b) => a[0] - b[0]).map(([key, [total, count]]) => [key * STEP, total / count]);
}

const HEIGHT = 170;
const PAD = { top: 22, right: 40, bottom: 22, left: 8 };
/** The room between two runs of one day, in seconds on the chart. */
const GAP = 120;

/**
 * The heart rate of a day's runs, one after another, against the band they were graded on. The first minutes that
 * an easy run's grade leaves out are greyed. Hovering shows the time and the heart rate there.
 * @param runs the runs graded together (one, or a run day's runs), in the order they were run
 * @param grade their grade: its band and the minutes it left out
 * @param runType what they were graded as: the band's colour and name
 */
export function RunHeartRate({ runs, grade, runType }) {
  const t = useT();
  // Drawn at its real width, so the text stays its size on a phone.
  const figureRef = useRef(null);
  const [width, setWidth] = useState(600);
  const [series, setSeries] = useState(null);
  const [hover, setHover] = useState(null);
  const ids = runs.map((run) => run.id).join(',');
  const { getActivityStreams } = useDataSource();

  useEffect(() => {
    const controller = new AbortController();
    Promise.all(ids.split(',').map((id) => getActivityStreams(controller.signal, id)))
      .then((all) => setSeries(all.map(buckets)))
      .catch((error) => { if (error.name !== 'AbortError') setSeries([]); });
    return () => controller.abort();
  }, [ids, getActivityStreams]);

  useEffect(() => {
    const figure = figureRef.current;
    if (!figure) return undefined;
    const measure = () => {
      const style = getComputedStyle(figure);
      const inner = figure.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      if (inner > 0) setWidth(Math.max(240, Math.round(inner)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(figure);
    return () => observer.disconnect();
  }, [series]);

  const chart = useMemo(() => {
    if (!series || series.every((points) => points.length === 0)) return null;
    // The runs side by side on one time line, with a gap between them.
    let offset = 0;
    const parts = series.map((points) => {
      const placed = points.map(([second, bpm]) => [offset + second, bpm]);
      const start = offset;
      offset += (points.at(-1)?.[0] ?? 0) + GAP;
      return { start, points: placed };
    });
    const end = offset - GAP;
    const values = parts.flatMap((part) => part.points.map(([, bpm]) => bpm));
    const low = Math.floor((Math.min(...values, (grade.bandMinBpm ?? Infinity) - (grade.marginBpm ?? 0)) - 5) / 10) * 10;
    const high = Math.ceil((Math.max(...values, grade.bandMaxBpm ?? -Infinity) + 5) / 10) * 10;
    const x = (second) => PAD.left + (second / end) * (width - PAD.left - PAD.right);
    const y = (bpm) => PAD.top + ((high - bpm) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom);
    return { parts, end, low, high, x, y };
  }, [series, width, grade.bandMinBpm, grade.bandMaxBpm]);

  if (series === null) return <p className="hr-run__note">{t('Loading the heart rate…', 'Hartslag laden…')}</p>;
  if (!chart) return null;

  const { parts, end, low, high, x, y } = chart;
  const hasBand = grade.bandMaxBpm !== null;
  const bandTop = y(grade.bandMaxBpm ?? high);
  const bandBottom = y(grade.bandMinBpm ?? low);
  // A workout's margin under the band: counted too, so drawn as a lighter strip under it.
  const marginBottom = grade.marginBpm > 0 && grade.bandMinBpm !== null ? y(grade.bandMinBpm - grade.marginBpm) : null;
  // Minute marks at least 50 pixels apart.
  const minuteStep = [5, 10, 15, 30, 60].find((step) => (step * 60 / end) * (width - PAD.left - PAD.right) >= 50) ?? 60;
  const minuteTicks = [];
  for (let minute = 0; minute * 60 <= end; minute += minuteStep) minuteTicks.push(minute);
  const bandText = range({ minBpm: grade.bandMinBpm, maxBpm: grade.bandMaxBpm });
  const description = t(
    `Heart rate of ${runs.length > 1 ? `${runs.length} runs` : 'the run'}`
      + (hasBand ? ` against the ${runTypeName(runType).toLowerCase()} band, ${bandText} bpm.` : '.'),
    `Hartslag van ${runs.length > 1 ? `${runs.length} loopjes` : 'het loopje'}`
      + (hasBand ? ` tegenover de zone voor een ${runTypeName(runType).toLowerCase()}, ${bandText} bpm.` : '.')
  );

  function track(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const second = ((event.clientX - box.left) / box.width * width - PAD.left) / (width - PAD.left - PAD.right) * end;
    let best = null;
    for (const part of parts) {
      for (const point of part.points) {
        if (!best || Math.abs(point[0] - second) < Math.abs(best.point[0] - second)) best = { point, part };
      }
    }
    setHover(best && { second: best.point[0], bpm: best.point[1], inRun: best.point[0] - best.part.start });
  }

  return (
    <figure className="hr-run" ref={figureRef}>
      <svg viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={description}
        onPointerMove={track} onPointerLeave={() => setHover(null)}>
        {hasBand && (
          <g className={`hr-run__band plan-type-${runTypeFamily(runType)}`}>
            <rect x={PAD.left} y={bandTop} width={width - PAD.left - PAD.right} height={bandBottom - bandTop} />
            {marginBottom !== null && (
              <rect className="hr-run__margin" x={PAD.left} y={bandBottom} width={width - PAD.left - PAD.right}
                height={marginBottom - bandBottom} />
            )}
          </g>
        )}
        {hasBand && <text className="hr-run__label" x={width - PAD.right + 4} y={bandTop + 4}>{grade.bandMaxBpm}</text>}
        {hasBand && grade.bandMinBpm !== null && <text className="hr-run__label" x={width - PAD.right + 4} y={bandBottom + 4}>{grade.bandMinBpm}</text>}
        <text className="hr-run__label" x={width - PAD.right + 4} y={PAD.top - 8}>bpm</text>
        {grade.skippedSeconds > 0 && (
          <g className="hr-run__skipped">
            <rect x={PAD.left} y={PAD.top} width={x(Math.min(grade.skippedSeconds, end)) - PAD.left} height={HEIGHT - PAD.top - PAD.bottom} />
            <text className="hr-run__label" x={PAD.left + 4} y={PAD.top - 8}>{t('not counted', 'telt niet mee')}</text>
          </g>
        )}
        {parts.slice(1).map((part) => (
          <line key={part.start} className="hr-run__divider" x1={x(part.start - GAP / 2)} x2={x(part.start - GAP / 2)}
            y1={PAD.top} y2={HEIGHT - PAD.bottom} />
        ))}
        {parts.map((part) => (
          <polyline key={part.start} className="hr-run__line"
            points={part.points.map(([second, bpm]) => `${x(second).toFixed(1)},${y(bpm).toFixed(1)}`).join(' ')} />
        ))}
        {minuteTicks.map((minute) => (
          <text key={minute} className="hr-run__label" x={x(minute * 60)} y={HEIGHT - 6} textAnchor="middle">{minute}′</text>
        ))}
        {hover && (
          <g className="hr-run__hover">
            <line x1={x(hover.second)} x2={x(hover.second)} y1={PAD.top} y2={HEIGHT - PAD.bottom} />
            <circle cx={x(hover.second)} cy={y(hover.bpm)} r="4" />
            <text className="hr-run__label hr-run__value" x={Math.min(Math.max(x(hover.second), 60), width - 100)} y={PAD.top - 8}
              textAnchor="middle">
              {`${Math.floor(hover.inRun / 60)}′ · ${Math.round(hover.bpm)} bpm`}
            </text>
          </g>
        )}
      </svg>
      <figcaption className="is-visually-hidden">{description}</figcaption>
    </figure>
  );
}
