import { useEffect, useRef } from 'react';
import { formatDate } from '../format.js';
import { formatDistance, sportName } from './activityFormat.js';
import { errorText } from '../api/client.js';
import { both, say, translate, useT } from '../language.js';

/**
 * What one answer of the API means. `stop`: the files after it would fail for the same reason. text: in both languages
 * (both in language.js) or the API's own message.
 */
export function explain(error) {
  switch (error.status) {
    case 409:
      return { outcome: 'duplicate', text: both('Uploaded before', 'Al eerder geüpload') };
    case 400:
    case 413:
      return { outcome: 'refused', text: errorText(error) };
    case 429:
    case 503:
      return { outcome: 'refused', text: errorText(error), stop: true };
    default: // 0 (no connection), 401, 403
      return { outcome: 'refused', text: error.text ?? error.message, stop: true };
  }
}

/** A stored file in a line: "Run on 2026-11-30, 10.2 km". When the log is drawn, so it follows a language switch. */
function describe(activity) {
  const t = translate;
  const parts = [t(
    `${sportName(activity.sport, activity.subSport)} on ${formatDate(activity.startTime)}`,
    `${sportName(activity.sport, activity.subSport)} op ${formatDate(activity.startTime)}`
  )];
  if (activity.isIndoor) parts.push(t('indoors, without positions', 'binnen, zonder posities'));
  else {
    parts.push(formatDistance(activity.distanceM));
    if (!activity.hasRoute) parts.push(t('no route left after the privacy zone', 'geen route over na de privacyzone'));
  }
  return parts.join(', ');
}

const outcomeLabels = {
  stored: ['stored', 'opgeslagen'],
  duplicate: ['skipped', 'overgeslagen'],
  refused: ['refused', 'geweigerd']
};

/**
 * The results as a terminal: a fixed height, scrolling by. It follows the newest line, until I scroll up to read;
 * scrolling back to the bottom follows again. Screen readers get the summary once, at the end, instead of every line.
 */
export default function UploadLog({ results, names, running }) {
  const t = useT();
  const total = names.length;
  const labels = Object.fromEntries(Object.entries(outcomeLabels).map(([key, label]) => [key, t(...label)]));
  const labelWidth = Math.max(...Object.values(labels).map((label) => label.length));
  // Every name as wide as the longest of the batch, known from the start: the columns line up and never shift.
  const nameWidth = Math.max(0, ...names.map((name) => name.length));
  const log = useRef(null);
  const follow = useRef(true);
  const width = String(total).length;

  useEffect(() => {
    if (follow.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [results.length, running]);

  function scrolled() {
    const element = log.current;
    follow.current = element.scrollHeight - element.scrollTop - element.clientHeight < 24;
  }

  return (
    <div ref={log} className="upload-log" tabIndex={0} aria-label={t('Upload log', 'Uploadlog')} onScroll={scrolled}>
      <div className="upload-log__line upload-log__prompt">$ upload {total} {total === 1 ? t('file', 'bestand') : t('files', 'bestanden')}</div>
      {results.map((result, index) => (
        <div key={index} className={`upload-log__line is-${result.outcome}`}>
          <span className="upload-log__count">[{String(index + 1).padStart(width)}/{total}]</span>{' '}
          {result.name.padEnd(nameWidth)}{' '}
          <span className="upload-log__outcome">{labels[result.outcome].padEnd(labelWidth)}</span>{' '}
          {result.activity ? describe(result.activity) : say(result.text)}
        </div>
      ))}
      {running && <div className="upload-log__line"><span className="upload-log__cursor" aria-hidden="true" /></div>}
    </div>
  );
}
