import { getGitHubActivity } from '../api/github.js';
import useApiData from '../hooks/useApiData.js';

const profileUrl = 'https://github.com/YannickHBO';

/** Formats an API date ("2026-11-16") for the calendar, without timezone shifts. */
function formatDay(isoDate, options) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', options);
}

/** Colour step of a day: 0 for nothing, otherwise 1 to 4 relative to the busiest day. */
const levelOf = (count, busiest) => (count === 0 ? 0 : Math.ceil((count / busiest) * 4));

/** A calendar of four weeks. It is a real table with the numbers in it, so colour is never the only information. */
function ActivityCalendar({ days }) {
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const busiest = Math.max(...days.map((day) => day.count));

  return (
    <table className="activity-calendar">
      <caption className="is-visually-hidden">Contributions per day in the last four weeks</caption>
      <thead>
        <tr>
          <th scope="col">
            <span className="is-visually-hidden">Week of</span>
          </th>
          {weeks[0].map((day) => (
            <th scope="col" key={day.date}>
              {formatDay(day.date, { weekday: 'short' })}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week[0].date}>
            <th scope="row">{formatDay(week[0].date, { month: 'short', day: 'numeric' })}</th>
            {week.map((day) => (
              <td
                key={day.date}
                className={`activity-day activity-day--${levelOf(day.count, busiest)}`}
                title={`${formatDay(day.date, { weekday: 'long', month: 'long', day: 'numeric' })}: ${day.count} contributions`}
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
  const { data: activity, status } = useApiData(getGitHubActivity);

  return (
    <section>
      <h2>GitHub activity</h2>

      {status === 'loading' && <p role="status">Loading GitHub activity...</p>}
      {status === 'error' && <p role="status">My GitHub activity is not available right now.</p>}
      {status === 'success' && activity.total === 0 && <p>No activity in the last four weeks.</p>}
      {status === 'success' && activity.total > 0 && (
        <>
          <p>
            {activity.total} contributions in the last four weeks: commits, pull requests and reviews, including my work
            in private repositories.
          </p>
          {/* Focusable, so keyboard users can scroll it when it is wider than the screen. */}
          <div className="activity-scroll" role="region" aria-label="GitHub activity calendar" tabIndex={0}>
            <ActivityCalendar days={activity.days} />
          </div>
        </>
      )}

      <p>
        <a className="text-link" href={profileUrl} target="_blank" rel="noreferrer">
          See my GitHub profile <span aria-hidden="true">↗</span>
          <span className="is-visually-hidden"> (opens in a new tab)</span>
        </a>
      </p>
    </section>
  );
}
