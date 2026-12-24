import { useEffect, useRef } from 'react';
import { formatDate } from '../format.js';
import { formatDistance, sportName } from './activityFormat.js';

/** What one answer of the API means. `stop`: the files after it would fail for the same reason. */
export function explain(error) {
  switch (error.status) {
    case 409:
      return { outcome: 'duplicate', text: 'Uploaded before' };
    case 400:
    case 413:
      return { outcome: 'refused', text: error.title ?? error.message };
    case 429:
    case 503:
      return { outcome: 'refused', text: error.title ?? error.message, stop: true };
    default: // 0 (no connection), 401, 403
      return { outcome: 'refused', text: error.message, stop: true };
  }
}

export function describe(activity) {
  const parts = [`${sportName(activity.sport, activity.subSport)} on ${formatDate(activity.startTime)}`];
  if (activity.isIndoor) parts.push('indoors, without positions');
  else {
    parts.push(formatDistance(activity.distanceM));
    if (!activity.hasRoute) parts.push('no route left after the privacy zone');
  }
  return parts.join(', ');
}

const outcomeLabels = { stored: 'stored', duplicate: 'skipped', refused: 'refused' };

/**
 * The results as a terminal: a fixed height, scrolling by. It follows the newest line, until I scroll up to read;
 * scrolling back to the bottom follows again. Screen readers get the summary once, at the end, instead of every line.
 */
export default function UploadLog({ results, names, running }) {
  const total = names.length;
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
    <div ref={log} className="upload-log" tabIndex={0} aria-label="Upload log" onScroll={scrolled}>
      <div className="upload-log__line upload-log__prompt">$ upload {total} {total === 1 ? 'file' : 'files'}</div>
      {results.map((result, index) => (
        <div key={index} className={`upload-log__line is-${result.outcome}`}>
          <span className="upload-log__count">[{String(index + 1).padStart(width)}/{total}]</span>{' '}
          {result.name.padEnd(nameWidth)}{' '}
          <span className="upload-log__outcome">{outcomeLabels[result.outcome].padEnd(7)}</span>{' '}
          {result.text}
        </div>
      ))}
      {running && <div className="upload-log__line"><span className="upload-log__cursor" aria-hidden="true" /></div>}
    </div>
  );
}
