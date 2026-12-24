import { useMemo, useState } from 'react';
import { runTypeCode, runTypeLevel, runTypeName } from './activityFormat.js';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const weekdayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// The key under the calendar: the short names by how hard the day is, as the shading shows it.
const legend = [
  [1, ['recovery', 'general_aerobic']],
  [2, ['medium_long', 'long']],
  [3, ['marathon_pace', 'lactate_threshold', 'vo2max', 'dress_rehearsal']],
  [4, ['tune_up_race', 'race']]
];

/** "2026-02-23" as a local date, without time zones moving it a day. */
function toDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

const daysBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / 86_400_000);
const shortDate = (iso) => toDate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const longDate = (iso) => toDate(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function distance(day) {
  if (day.kmMin === null) return '';
  return day.kmMin === day.kmMax ? `${day.kmMin} km` : `${day.kmMin}–${day.kmMax} km`;
}

/**
 * A plan as weeks of Monday to Sunday, counting down to the race, with the run type per day. An editor can select a
 * day to read the session; visitors never get the session from the API.
 */
export default function PlanCalendar({ plan, canEdit }) {
  const [selected, setSelected] = useState(null);
  const today = todayIso();

  // Week rows from the start date; a day the file doesn't have stays empty.
  const weeks = useMemo(() => {
    const rows = Array.from({ length: plan.summary.weekCount }, (_, index) => ({ index, week: null, days: Array(7).fill(null) }));
    for (const day of plan.days) {
      const offset = daysBetween(plan.summary.startDate, day.date);
      const row = rows[Math.floor(offset / 7)];
      row.days[offset % 7] = day;
      row.week = day.week;
    }
    return rows;
  }, [plan]);

  // A day "with speed" is the base run plus strides: the key names the base run and explains "+S" once.
  const used = new Set(plan.days.map((day) => day.runType.replace(/_speed$/, '')));
  const withSpeed = plan.days.some((day) => day.runType.endsWith('_speed'));
  const chosen = plan.days.find((day) => day.date === selected);

  return (
    <div className="plan-calendar">
      <div className="table-scroll">
        <table className="plan-calendar__table">
          <caption className="is-visually-hidden">{plan.summary.name}: the run type per day, week by week up to the race.</caption>
          <thead>
            <tr>
              <th scope="col"><span className="is-visually-hidden">Week</span></th>
              {weekdays.map((name, index) => (
                <th key={name} scope="col"><abbr title={weekdayNames[index]}>{name}</abbr></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((row) => {
              const monday = toDate(plan.summary.startDate);
              monday.setDate(monday.getDate() + row.index * 7);
              return (
                <tr key={row.index}>
                  <th scope="row" className="plan-calendar__week">
                    <span className="is-visually-hidden">{row.week === 0 ? 'Race week' : `Week ${row.week}`}</span>
                    <span aria-hidden="true">{row.week === 0 ? 'Race' : row.week}</span>
                  </th>
                  {row.days.map((day, index) => {
                    const date = new Date(monday);
                    date.setDate(date.getDate() + index);
                    return (
                      <PlanDayCell
                        key={index}
                        day={day}
                        dayOfMonth={date.getDate()}
                        isToday={day?.date === today}
                        isSelected={day !== null && day.date === selected}
                        onSelect={canEdit && day ? () => setSelected(day.date === selected ? null : day.date) : null}
                      />
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <dl className="plan-legend">
        {legend.flatMap(([level, codes]) => codes.filter((code) => used.has(code)).map((code) => (
          <div key={code}>
            <dt><span className={`plan-legend__swatch plan-level-${level}`} aria-hidden="true" />{runTypeCode(code)}</dt>
            <dd>{runTypeName(code)}</dd>
          </div>
        )))}
        {withSpeed && (
          <div>
            <dt>+S</dt>
            <dd>with strides or hill sprints</dd>
          </div>
        )}
      </dl>

      {canEdit && (
        <div className="plan-day-detail" aria-live="polite">
          {chosen && (
            <>
              <p className="plan-day-detail__when">
                {longDate(chosen.date)} · {chosen.week === 0 ? 'Race week' : `Week ${chosen.week}`}
                {distance(chosen) && ` · ${distance(chosen)}`}
              </p>
              <p>{chosen.session ?? runTypeName(chosen.runType)}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function PlanDayCell({ day, dayOfMonth, isToday, isSelected, onSelect }) {
  const level = day ? runTypeLevel(day.runType) : 0;
  const content = (
    <>
      <span className="plan-day__date" aria-hidden="true">{dayOfMonth}</span>
      {day && (
        <>
          <span className="plan-day__type" aria-hidden="true">{runTypeCode(day.runType)}</span>
          <span className="is-visually-hidden">{shortDate(day.date)}: {runTypeName(day.runType)}{isToday ? ', today' : ''}</span>
        </>
      )}
    </>
  );

  return (
    <td className={`plan-day plan-level-${level}${isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}`}>
      {onSelect ? (
        <button type="button" className="plan-day__button" aria-pressed={isSelected} onClick={onSelect}>{content}</button>
      ) : content}
    </td>
  );
}
