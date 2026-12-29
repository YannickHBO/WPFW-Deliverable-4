import { formatDecimal } from '../format.js';
import { translate as t } from '../language.js';
import { formatDuration, formatPace, isOnFoot } from './activityFormat.js';

// Turns the measurements of an activity (one per second or so, thousands of them) into what the charts draw: about
// 300 buckets along the distance (outdoors) or the time (indoors), each with the average of every measurement in it,
// then smoothed: GPS pace and cadence jump around from second to second, and on one chart that reads as noise.
// A bucket without measurements stays empty, so a line breaks where the privacy zone was cut out.

const BUCKETS = 300;

/** Cadence under this share of its usual value is standing still (a traffic light): no cadence. */
const STANDING_CADENCE = 0.6;

/** Slower than this (m/s) counts as standing still: no pace. */
const STANDING_SPEED = 0.5;

/** A route line breaks where two stored points lie further apart than this, in metres or seconds. */
const ROUTE_GAP_METRES = 50;
const ROUTE_GAP_SECONDS = 60;

const average = (values) => (values.length === 0 ? null : values.reduce((sum, v) => sum + v, 0) / values.length);

/** The average of each bucket and its neighbours (radius buckets on each side), skipping empty ones. */
function smooth(values, radius) {
  return values.map((value, i) => {
    if (value === null) return null;
    const near = values.slice(Math.max(0, i - radius), i + radius + 1).filter((v) => v !== null);
    return average(near);
  });
}

/** The middle value of each bucket and its neighbours: takes out single spikes without flattening real changes. */
function median(values, radius) {
  return values.map((value, i) => {
    if (value === null) return null;
    const near = values.slice(Math.max(0, i - radius), i + radius + 1).filter((v) => v !== null).sort((a, b) => a - b);
    return near[Math.floor(near.length / 2)];
  });
}

/** A value at a given share of the sorted values (0.02 = the 2nd percentile). */
function percentile(sorted, share) {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(share * (sorted.length - 1))))];
}

/**
 * The y-range of a chart: from the 2nd to the 98th percentile, so one GPS hiccup doesn't flatten the rest, with a
 * little room above and below.
 */
function domain(values, minimumSpan) {
  const sorted = values.filter((v) => v !== null).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  let low = percentile(sorted, 0.02);
  let high = percentile(sorted, 0.98);
  if (high - low < minimumSpan) {
    const middle = (low + high) / 2;
    low = middle - minimumSpan / 2;
    high = middle + minimumSpan / 2;
  }
  const pad = (high - low) * 0.08;
  return [low - pad, high + pad];
}

const formatKm = (km) => `${formatDecimal(km, km < 10 ? 2 : 1)} km`;

/**
 * Everything the charts and the map need.
 * @param streams the columns from GET /api/activities/{id}/streams
 * @param activity the summary: sport and whether it was indoors
 * @returns {{axis:'distance'|'time', buckets:{x:number, latitude:number|null, longitude:number|null}[], end:number,
 *   formatX:(x:number) => string, series:{key:string, label:string, unit:string, values:(number|null)[],
 *   domain:[number, number], inverted:boolean, format:(v:number) => string}[], pointBucket:Int32Array}}
 *   x: kilometres outdoors, seconds indoors; pointBucket: the bucket of every measurement (-1 = none)
 */
export function buildSeries(streams, activity) {
  const seconds = streams.seconds ?? [];
  const useDistance = !activity.isIndoor && streams.distance?.some((d) => d !== null);
  const xs = useDistance ? streams.distance.map((d) => (d === null ? null : d / 1000)) : seconds;
  const end = Math.max(0, ...xs.filter((x) => x !== null));
  const count = Math.max(1, Math.min(BUCKETS, seconds.length));
  const width = end / count || 1;

  const pointBucket = new Int32Array(seconds.length).fill(-1);
  const members = Array.from({ length: count }, () => []);
  xs.forEach((x, i) => {
    if (x === null) return;
    const bucket = Math.min(count - 1, Math.floor(x / width));
    pointBucket[i] = bucket;
    members[bucket].push(i);
  });

  const column = (values, transform = (v) => v) =>
    members.map((indexes) =>
      average(indexes.map((i) => values[i]).filter((v) => v !== null && v !== undefined).map(transform)));

  const buckets = members.map((indexes, b) => {
    const placed = indexes.find((i) => streams.latitude?.[i] != null && streams.longitude?.[i] != null);
    return {
      x: (b + 0.5) * width,
      latitude: placed === undefined ? null : streams.latitude[placed],
      longitude: placed === undefined ? null : streams.longitude[placed]
    };
  });

  const onFoot = isOnFoot(activity.sport);
  const series = [];

  if (streams.speed) {
    const speed = smooth(median(column(streams.speed), 3), 2);
    if (onFoot) {
      const pace = speed.map((v) => (v === null || v < STANDING_SPEED ? null : 1000 / v));
      series.push({ key: 'pace', label: t('Pace', 'Tempo'), unit: '/km', values: pace, inverted: true,
        domain: domain(pace, 60), format: (v) => formatPace(v) });
    } else {
      const kmh = speed.map((v) => (v === null ? null : v * 3.6));
      series.push({ key: 'speed', label: t('Speed', 'Snelheid'), unit: 'km/h', values: kmh, inverted: false,
        domain: domain(kmh, 5), format: (v) => `${formatDecimal(v, 1)} km/h` });
    }
  }
  if (streams.heartRate) {
    const values = smooth(column(streams.heartRate), 1);
    series.push({ key: 'heartRate', label: t('Heart rate', 'Hartslag'), unit: 'bpm', values, inverted: false,
      domain: domain(values, 20), format: (v) => `${Math.round(v)} bpm` });
  }
  if (streams.altitude) {
    const values = smooth(column(streams.altitude), 2);
    series.push({ key: 'altitude', label: t('Elevation', 'Hoogte'), unit: 'm', values, inverted: false,
      domain: domain(values, 10), format: (v) => `${Math.round(v)} m` });
  }
  if (streams.cadence) {
    // The watch counts one foot; steps per minute count both.
    const raw = column(streams.cadence, (v) => (onFoot ? v * 2 : v));
    const usual = [...raw].filter((v) => v !== null && v > 0).sort((a, b) => a - b);
    const floor = usual.length > 0 ? usual[Math.floor(usual.length / 2)] * STANDING_CADENCE : 0;
    const values = smooth(median(raw.map((v) => (v === null || v < floor ? null : v)), 3), 2);
    const unit = onFoot ? 'spm' : 'rpm';
    series.push({ key: 'cadence', label: t('Cadence', 'Cadans'), unit, values, inverted: false,
      domain: domain(values, 10), format: (v) => `${Math.round(v)} ${unit}` });
  }

  return {
    axis: useDistance ? 'distance' : 'time',
    buckets,
    end,
    formatX: useDistance ? formatKm : (x) => formatDuration(x),
    series: series.filter((s) => s.domain !== null),
    pointBucket
  };
}

/**
 * The route as separate lines: a new line starts where points lie far apart (where the privacy zone was cut out
 * halfway, for example). Each point keeps its index in the streams.
 * @returns {{latitude:number, longitude:number, index:number}[][]}
 */
export function routeSegments(streams) {
  const segments = [];
  let current = [];
  let previous = null;
  for (let i = 0; i < (streams.seconds?.length ?? 0); i += 1) {
    const latitude = streams.latitude?.[i];
    const longitude = streams.longitude?.[i];
    if (latitude == null || longitude == null) continue;
    const point = { latitude, longitude, index: i };
    if (previous) {
      const apart = metresBetween(previous, point) > ROUTE_GAP_METRES
        || streams.seconds[i] - streams.seconds[previous.index] > ROUTE_GAP_SECONDS;
      if (apart && current.length > 0) {
        segments.push(current);
        current = [];
      }
    }
    current.push(point);
    previous = point;
  }
  if (current.length > 0) segments.push(current);
  return segments.filter((segment) => segment.length > 1);
}

/** Distance between two points in metres; close enough for the short steps of a route. */
export function metresBetween(a, b) {
  const toRadians = Math.PI / 180;
  const x = (b.longitude - a.longitude) * toRadians * Math.cos(((a.latitude + b.latitude) / 2) * toRadians);
  const y = (b.latitude - a.latitude) * toRadians;
  return Math.sqrt(x * x + y * y) * 6371000;
}

/** "Nice" round values for gridlines and the scale bar: 1, 2 or 5 times a power of ten. */
export function niceStep(span, wanted) {
  const raw = span / wanted;
  const power = 10 ** Math.floor(Math.log10(raw));
  const [step] = [1, 2, 5, 10].map((m) => m * power).filter((s) => s >= raw);
  return step;
}
