import { useT } from '../language.js';
import { useMemo } from 'react';
import { routeSegments } from './streamSeries.js';
import useWidth from './useWidth.js';

// The route as a line, without map tiles: no tile server learns which area is looked at, and nothing loads from
// elsewhere. The privacy zone is not in the data at all (the API cut it out before storing); the page doesn't point
// it out either.

const PADDING = 18;
const SCALE_LENGTHS = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];
const METRES_PER_DEGREE = 111320;

/** Every this many km a marker on the route, so the map doesn't fill up on a long run. */
const markerStep = (km) => (km <= 12 ? 1 : km <= 30 ? 5 : 10);

/**
 * @param streams the columns from /streams (outdoors, so with positions)
 * @param data from buildSeries: for the bucket under the cursor
 * @param hover the bucket under the cursor of the charts, or null
 * @param onHover (bucket | null) => void
 * @param label what the map shows, for a screen reader
 */
export default function RouteMap({ streams, data, hover, onHover, label }) {
  const t = useT();
  const [ref, width] = useWidth();
  const segments = useMemo(() => routeSegments(streams), [streams]);

  const map = useMemo(() => {
    const points = segments.flat();
    if (points.length === 0) return null;
    const middle = points.reduce((sum, p) => sum + p.latitude, 0) / points.length;
    const shrink = Math.cos((middle * Math.PI) / 180); // A degree of longitude is shorter away from the equator.
    const xs = points.map((p) => p.longitude * shrink);
    const ys = points.map((p) => -p.latitude);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const spanX = Math.max(maxX - minX, 1e-6);
    const spanY = Math.max(maxY - minY, 1e-6);
    const height = Math.round(Math.min(480, Math.max(220, (width * spanY) / spanX)));
    const scale = Math.min((width - 2 * PADDING) / spanX, (height - 2 * PADDING) / spanY);
    const offsetX = (width - spanX * scale) / 2;
    const offsetY = (height - spanY * scale) / 2;
    const project = (p) => [
      offsetX + (p.longitude * shrink - minX) * scale,
      offsetY + (-p.latitude - minY) * scale
    ];
    return { height, scale, project };
  }, [segments, width]);

  if (!map) return null;
  const { height, scale, project } = map;

  // Leave out points less than a pixel and a half apart: the same line, far fewer points.
  const paths = segments.map((segment) => {
    let path = '';
    let last = null;
    segment.forEach((point, i) => {
      const [x, y] = project(point);
      if (last && i < segment.length - 1 && Math.hypot(x - last[0], y - last[1]) < 1.5) return;
      path += `${path ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
      last = [x, y];
    });
    return path;
  });

  // Kilometre markers, only where the route is drawn: not across a gap.
  const markers = [];
  if (streams.distance) {
    const drawn = new Set(segments.flat().map((p) => p.index));
    const totalKm = Math.max(...streams.distance.filter((d) => d !== null)) / 1000;
    const step = markerStep(totalKm);
    for (let km = step; km < totalKm; km += step) {
      const index = streams.distance.findIndex((d) => d !== null && d >= km * 1000);
      if (index >= 0 && drawn.has(index) && streams.distance[index] < km * 1000 + 100) {
        const [x, y] = project({ latitude: streams.latitude[index], longitude: streams.longitude[index] });
        markers.push({ km, x, y });
      }
    }
  }

  const first = segments[0][0];
  const last = segments.at(-1).at(-1);
  const [startX, startY] = project(first);
  const [finishX, finishY] = project(last);

  const metresPerPixel = METRES_PER_DEGREE / scale;
  const scaleMetres = [...SCALE_LENGTHS].reverse().find((m) => m / metresPerPixel <= width * 0.3) ?? SCALE_LENGTHS[0];
  const scalePixels = scaleMetres / metresPerPixel;

  const hoverBucket = hover === null ? null : data.buckets[hover];
  const hoverPoint = hoverBucket?.latitude != null ? project(hoverBucket) : null;

  /** The nearest drawn point to the pointer, within 24 pixels, to the charts' cursor. */
  function handlePointer(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - box.left;
    const py = event.clientY - box.top;
    let best = null;
    let bestDistance = 24;
    for (const segment of segments) {
      for (const point of segment) {
        const [x, y] = project(point);
        const distance = Math.hypot(x - px, y - py);
        if (distance < bestDistance) {
          best = point;
          bestDistance = distance;
        }
      }
    }
    const bucket = best ? data.pointBucket[best.index] : -1;
    onHover(bucket >= 0 ? bucket : null);
  }

  return (
    <figure className="route-map" ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={label}
        onPointerMove={handlePointer}
        onPointerLeave={() => onHover(null)}
      >
        {paths.map((path, i) => <path key={i} className="route-map__line" d={path} />)}
        {markers.map((marker) => (
          <g key={marker.km} className="route-map__marker">
            <circle cx={marker.x} cy={marker.y} r="9" />
            <text x={marker.x} y={marker.y} dy="0.35em" textAnchor="middle">{marker.km}</text>
          </g>
        ))}
        <circle className="route-map__start" cx={startX} cy={startY} r="6" />
        <rect className="route-map__finish" x={finishX - 5} y={finishY - 5} width="10" height="10" />
        {hoverPoint && <circle className="route-map__cursor" cx={hoverPoint[0]} cy={hoverPoint[1]} r="6" />}
        <g className="route-map__scale" transform={`translate(${PADDING}, ${height - 12})`}>
          <line x1="0" x2={scalePixels} y1="0" y2="0" />
          <line x1="0" x2="0" y1="-4" y2="0" />
          <line x1={scalePixels} x2={scalePixels} y1="-4" y2="0" />
          <text x={scalePixels + 6} y="0" dy="0.32em">
            {scaleMetres >= 1000 ? `${scaleMetres / 1000} km` : `${scaleMetres} m`}
          </text>
        </g>
      </svg>
      <figcaption className="route-map__legend">
        <span><svg width="14" height="14" aria-hidden="true"><circle className="route-map__start" cx="7" cy="7" r="5" /></svg> {t('Start of the line', 'Begin van de lijn')}</span>
        <span><svg width="14" height="14" aria-hidden="true"><rect className="route-map__finish" x="2" y="2" width="10" height="10" /></svg> {t('End of the line', 'Eind van de lijn')}</span>
      </figcaption>
    </figure>
  );
}
