import { formatDuration } from './activityFormat.js';
import useWidth from './useWidth.js';
import { translate, useT } from '../language.js';

// The time per heart-rate zone as one bar of segments, light to dark blue for zone 1 to 5 and grey below zone 1.
// The table under it is the legend and the exact numbers at once. The colours are in styles.css (--zone-0 to
// --zone-5), with their own steps for dark mode.

const HEIGHT = 28;
const GAP = 2;

const zoneTexts = [
  ['Below zone 1', 'Onder zone 1'],
  ['Zone 1 · Warm up', 'Zone 1 · Opwarmen'],
  ['Zone 2 · Easy', 'Zone 2 · Rustig'],
  ['Zone 3 · Aerobic', 'Zone 3 · Aeroob'],
  ['Zone 4 · Threshold', 'Zone 4 · Drempel'],
  ['Zone 5 · Maximum', 'Zone 5 · Maximaal']
];
const zoneName = (zone) => translate(...zoneTexts[zone]);

function bpmRange(zone) {
  if (zone.minBpm === null) return translate(`under ${zone.maxBpm}`, `onder ${zone.maxBpm}`);
  if (zone.maxBpm === null) return translate(`${zone.minBpm} and up`, `${zone.minBpm} en hoger`);
  return `${zone.minBpm}–${zone.maxBpm - 1}`;
}

const percent = (share) => `${Math.round(share * 100)}%`;

function Swatch({ zone }) {
  return (
    <svg width="14" height="14" aria-hidden="true" className="zone-bar__swatch">
      <rect className={`zone-bar__segment zone-${zone}`} width="14" height="14" rx="3" />
    </svg>
  );
}

/** @param zones from the API: zone 0 to 5 with their bpm range and seconds */
export default function ZoneBar({ zones }) {
  const t = useT();
  const [ref, width] = useWidth();
  const total = zones.reduce((sum, z) => sum + z.seconds, 0);
  if (total === 0) return null;

  const shown = zones.filter((z) => z.seconds > 0);
  const room = width - GAP * (shown.length - 1);
  let x = 0;
  const segments = shown.map((zone) => {
    const segmentWidth = (zone.seconds / total) * room;
    const segment = { zone, x, width: segmentWidth };
    x += segmentWidth + GAP;
    return segment;
  });
  const main = shown.reduce((a, b) => (b.seconds > a.seconds ? b : a));

  return (
    <div className="zone-bar">
      <div ref={ref}>
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={t(
            `Time per heart-rate zone. Most time in ${zoneName(main.zone).toLowerCase()}: ${percent(main.seconds / total)}. The table below has every zone.`,
            `Tijd per hartslagzone. De meeste tijd in ${zoneName(main.zone).toLowerCase()}: ${percent(main.seconds / total)}. De tabel hieronder heeft elke zone.`
          )}
        >
          {segments.map(({ zone, x: left, width: segmentWidth }) => {
            const label = percent(zone.seconds / total);
            // A label only where it fits; the table has all of them.
            const fits = segmentWidth >= label.length * 8 + 12;
            return (
              <g key={zone.zone}>
                <rect className={`zone-bar__segment zone-${zone.zone}`} x={left} width={Math.max(1, segmentWidth)} height={HEIGHT} rx="4" />
                {fits && (
                  <text className={`zone-bar__label zone-${zone.zone}`} x={left + segmentWidth / 2} y={HEIGHT / 2} dy="0.35em" textAnchor="middle">
                    {label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="table-scroll">
        <table className="data-table zone-table">
          <thead>
            <tr>
              <th scope="col">Zone</th>
              <th scope="col">{t('Heart rate (bpm)', 'Hartslag (bpm)')}</th>
              <th scope="col">{t('Time', 'Tijd')}</th>
              <th scope="col">{t('Share', 'Aandeel')}</th>
            </tr>
          </thead>
          <tbody>
            {zones.map((zone) => (
              <tr key={zone.zone}>
                <th scope="row"><Swatch zone={zone.zone} /> {zoneName(zone.zone)}</th>
                <td>{bpmRange(zone)}</td>
                <td>{formatDuration(zone.seconds)}</td>
                <td>{percent(zone.seconds / total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
