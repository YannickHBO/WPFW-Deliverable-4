import { getGitHubActivity } from '../api/github.js';
import { formatDate, formatDayDate, formatWeekday } from '../format.js';
import useApiData from '../hooks/useApiData.js';
import { useT } from '../language.js';

const profileUrl = 'https://github.com/YannickHBO';

/** Colour step of a day: 0 for nothing, otherwise 1 to 4 relative to the busiest day. */
const levelOf = (count, busiest) => (count === 0 ? 0 : Math.ceil((count / busiest) * 4));

/** A calendar of four weeks. It is a real table with the numbers in it, so colour is never the only information. */
function ActivityCalendar({ days }) {
  const t = useT();
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const busiest = Math.max(...days.map((day) => day.count));
  // High contrast has no shades: there, a day at or above the average stands out.
  const average = days.reduce((sum, day) => sum + day.count, 0) / days.length;

  return (
    <table className="activity-calendar">
      <caption className="is-visually-hidden">
        {t('Contributions per day in the last four weeks', 'Bijdragen per dag in de afgelopen vier weken')}
      </caption>
      <thead>
        <tr>
          <th scope="col">
            <span className="is-visually-hidden">{t('Week of', 'Week van')}</span>
          </th>
          {weeks[0].map((day) => (
            <th scope="col" key={day.date}>
              {formatWeekday(day.date)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week[0].date}>
            <th scope="row">{formatDate(week[0].date)}</th>
            {week.map((day) => (
              <td
                key={day.date}
                className={`activity-day activity-day--${levelOf(day.count, busiest)}${
                  day.count > 0 && day.count >= average ? ' is-busy' : ''}`}
                title={`${formatDayDate(day.date)}: ${day.count} ${t('contributions', 'bijdragen')}`}
              >
                {day.count}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** My GitHub activity of the last four weeks, for the home page. */
export default function GitHubActivity() {
  const t = useT();
  const { data: activity, status } = useApiData(getGitHubActivity);

  return (
    <section className="home-panel">
      <h2>{t('GitHub activity', 'GitHub-activiteit')}</h2>

      {status === 'loading' && <p role="status">{t('Loading GitHub activity...', 'GitHub-activiteit laden...')}</p>}
      {status === 'error' && (
        <p role="status">{t('My GitHub activity is not available right now.', 'Mijn GitHub-activiteit is nu niet beschikbaar.')}</p>
      )}
      {status === 'success' && activity.total === 0 && (
        <p>{t('No activity in the last four weeks.', 'Geen activiteit in de afgelopen vier weken.')}</p>
      )}
      {status === 'success' && activity.total > 0 && (
        <>
          <p>
            {t(
              `${activity.total} contributions in the last four weeks: commits, pull requests and reviews, including my work in private repositories.`,
              `${activity.total} bijdragen in de afgelopen vier weken: commits, pull requests en reviews, inclusief mijn werk in privérepository's.`
            )}
          </p>
          {/* Focusable, so keyboard users can scroll it when it is wider than the screen. */}
          <div className="activity-scroll" role="region" aria-label={t('GitHub activity calendar', 'Kalender met GitHub-activiteit')} tabIndex={0}>
            <ActivityCalendar days={activity.days} />
          </div>
        </>
      )}

      <p>
        <a className="text-link" href={profileUrl} target="_blank" rel="noreferrer">
          {t('See my GitHub profile', 'Bekijk mijn GitHub-profiel')} <span aria-hidden="true">↗</span>
          <span className="is-visually-hidden"> {t('(opens in a new tab)', '(opent in een nieuw tabblad)')}</span>
        </a>
      </p>
    </section>
  );
}
