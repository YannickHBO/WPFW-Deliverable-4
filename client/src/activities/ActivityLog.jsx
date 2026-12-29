import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { formatDate, formatDecimal } from '../format.js';
import { useT } from '../language.js';
import { formatDuration, formatSpeed, runTypeCode, runTypeName, sportName } from './activityFormat.js';
import { useDataSource } from './dataSource.js';

/** "2026-06" as the month a separator line names. */
const monthOf = (activity) => activity.date.slice(0, 7);

/** The activities in months, newest first, as they come from the API. */
function byMonth(items) {
  const months = [];
  for (const activity of items) {
    if (months.length === 0 || months[months.length - 1].month !== monthOf(activity)) {
      months.push({ month: monthOf(activity), items: [] });
    }
    months[months.length - 1].items.push(activity);
  }
  return months;
}

/**
 * The activities as a logbook: a pane of fixed height, one line per activity, a line per month, the column names
 * staying on top. The next page loads when the last line comes into view, or with the "more" line itself, like a
 * pager in a terminal.
 * @param onMore loads the next page; busy and error say how that goes
 * @param resetKey a new filter: the pane goes back to the top
 */
export default function ActivityLog({ items, totalCount, canEdit, onMore, busy, error, resetKey }) {
  const t = useT();
  const pane = useRef(null);
  const end = useRef(null);
  const left = totalCount - items.length;
  const columns = canEdit ? 8 : 7;

  useEffect(() => {
    if (pane.current) pane.current.scrollTop = 0;
  }, [resetKey]);

  // Loads the next page a little before the "more" line scrolls into view.
  useEffect(() => {
    if (left <= 0 || busy || error || !end.current) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) onMore(); },
      { root: pane.current, rootMargin: '200px' }
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [left, busy, error, onMore]);

  return (
    <div ref={pane} className="activity-log" tabIndex={0} aria-label={t('Activities, newest first', 'Activiteiten, nieuwste eerst')}>
      <table className="activity-log__table">
        <caption className="is-visually-hidden">
          {t('Activities, newest first, by month', 'Activiteiten, nieuwste eerst, per maand')}
        </caption>
        <thead>
          <tr>
            <th scope="col">{t('Date', 'Datum')}</th>
            <th scope="col">{t('Activity', 'Activiteit')}</th>
            <th scope="col" className="activity-log__type">Type</th>
            <th scope="col" className="is-number">km</th>
            <th scope="col" className="is-number">{t('Time', 'Tijd')}</th>
            <th scope="col" className="is-number activity-log__wide">{t('Pace', 'Tempo')}</th>
            <th scope="col" className="is-number activity-log__wide">{t('HR', 'HS')}</th>
            {canEdit && <th scope="col"><span className="is-visually-hidden">{t('Published', 'Gepubliceerd')}</span></th>}
          </tr>
        </thead>
        {byMonth(items).map(({ month, items: monthItems }) => (
          <tbody key={month}>
            <tr className="activity-log__month">
              <th scope="rowgroup" colSpan={columns}>{month}</th>
            </tr>
            {monthItems.map((activity) => (
              <LogLine key={activity.id} activity={activity} canEdit={canEdit} />
            ))}
          </tbody>
        ))}
        {left > 0 && (
          <tbody>
            <tr className="activity-log__more" ref={end}>
              <td colSpan={columns}>
                <button type="button" onClick={onMore} disabled={busy}>
                  {busy ? t('-- loading --', '-- laden --') : t(`-- more (${left} left) --`, `-- meer (nog ${left}) --`)}
                </button>
                {error && <span className="activity-log__error" role="alert"> {error}</span>}
              </td>
            </tr>
          </tbody>
        )}
      </table>
    </div>
  );
}

function LogLine({ activity, canEdit }) {
  const t = useT();
  const { paths } = useDataSource();
  const pace = formatSpeed(activity.sport, activity.distanceM, activity.timerSeconds);
  const name = activity.title ?? sportName(activity.sport, activity.subSport);
  const hidden = canEdit && !activity.isPublic;

  return (
    <tr className={hidden ? 'is-hidden' : undefined}>
      <td className="activity-log__date">{formatDate(activity.date)}</td>
      <td className="activity-log__name">
        <Link to={paths.activity(activity.id)}>{name}</Link>
      </td>
      <td className="activity-log__type">
        {activity.purpose && (
          <abbr title={`${runTypeName(activity.purpose)}${activity.purposeIsEstimated ? t(', estimated', ', geschat') : ''}`}
            className={activity.purposeIsEstimated ? 'is-estimated' : undefined}>
            {runTypeCode(activity.purpose)}{activity.purposeIsEstimated && '?'}
          </abbr>
        )}
      </td>
      <td className="is-number">{activity.distanceM ? formatDecimal(activity.distanceM / 1000, 1) : '–'}</td>
      <td className="is-number">{formatDuration(activity.timerSeconds)}</td>
      <td className="is-number activity-log__wide">{pace ? pace.replace(' /km', '') : '–'}</td>
      <td className="is-number activity-log__wide">{activity.avgHr ?? '–'}</td>
      {canEdit && (
        <td className="activity-log__flag">
          {!activity.isPublished ? t('draft', 'concept') : !activity.isPublic ? t('private', 'privé') : ''}
        </td>
      )}
    </tr>
  );
}
