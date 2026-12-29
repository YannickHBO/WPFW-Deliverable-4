import { useMemo, useState } from 'react';
import { formatDate, formatDecimal } from '../format.js';
import { translate as t, useLanguage } from '../language.js';
import { runTypeBookName, runTypeCode, runTypeFamily, runTypeName } from './activityFormat.js';
import { EventIcon, eventKinds, eventName, eventsOn, NoteIcon } from './EventIcon.jsx';
import { VerdictMark, verdictLabel } from './RunGrade.jsx';

const weekdays = { en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], nl: ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'] };
const weekdayNames = {
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  nl: ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag']
};
const monthNames = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  nl: ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
};
const dragType = 'application/x-plan-runs';

// The grades in the key, as the calendar marks them.
const grades = [['on_target', ['heart rate on target', 'hartslag op schema']], ['partly', ['partly', 'deels']],
  ['off_target', ['off target', 'niet op schema']], ['not_judged', ['not graded', 'niet beoordeeld']]];

// The key under the calendar, from easy to race.
const legend = ['recovery', 'general_aerobic', 'medium_long', 'long', 'marathon_pace', 'dress_rehearsal',
  'lactate_threshold', 'vo2max', 'tune_up_race', 'race'];

/** "2026-02-23" as a local date, without time zones moving it a day. */
function toDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

const daysBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / 86_400_000);
const weekName = (week) => (week === 0 ? t('Race week', 'Raceweek') : `Week ${week}`);

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

const hasDistance = (runs) => runs.every((run) => run.distanceM !== null);

/** "10.2" (km, "10,2" in Dutch), or the minutes when a treadmill run has no distance yet. */
function amount(runs) {
  if (hasDistance(runs)) return formatDecimal(runs.reduce((sum, run) => sum + run.distanceM, 0) / 1000, 1);
  return `${Math.round(runs.reduce((sum, run) => sum + run.timerSeconds, 0) / 60)}′`;
}

/**
 * The runs per cell: the runs of a plan day together (one session, one grade) on that day; runs on a rest day one by
 * one (each has its own grade); runs without a day on the date they were run, together per date and suggestion.
 */
function groupRuns(runs, restDates) {
  const groups = new Map();
  for (const run of runs) {
    const key = !run.planDate ? `extra:${run.date}:${run.suggestedDate ?? ''}`
      : restDates.has(run.planDate) ? `rest:${run.id}`
        : `day:${run.planDate}`;
    if (!groups.has(key)) groups.set(key, { key, cell: run.planDate ?? run.date, runs: [] });
    groups.get(key).runs.push(run);
  }
  const byCell = new Map();
  for (const group of groups.values()) {
    // A day's runs share one grade; extra runs show the grade of the longest.
    group.verdict = [...group.runs].sort((a, b) => b.timerSeconds - a.timerSeconds)[0].grade?.verdict;
    if (!byCell.has(group.cell)) byCell.set(group.cell, []);
    byCell.get(group.cell).push(group);
  }
  return byCell;
}

/** The block to open on: the one with today in it while the plan runs, otherwise the first. */
function startBlock(plan, blocks, today) {
  if (blocks.length === 0) return null;
  return plan.days.find((day) => day.date === today)?.block ?? blocks[0];
}

/**
 * A plan as weeks of Monday to Sunday, counting down to the race, with the run type per day and the runs on it. A
 * plan with blocks shows one block at a time, as the book does. A day opens (onOpenDay) for its runs and, for an
 * editor, its session; editors also drag runs onto another day. Visitors never get the session from the API.
 * @param onAssign for editors: (runIds, planDate or null) => Promise, puts runs on a day or takes them off
 * @param openDate the day that is open, framed in the calendar
 * @param tray the runs without a plan day in a row above the calendar instead of on their date (the demo): dragged
 *   from there onto a day, and back to take them off
 * @param hintDate this day stands out: the demo's next step is to open a day
 * @param trayAction a button at the end of the tray (Assign)
 */
export default function PlanCalendar({ plan, canEdit, onAssign, openDate, onOpenDay, tray = false, hintDate = null,
  trayAction = null }) {
  const language = useLanguage();
  const today = todayIso();
  const blocks = useMemo(() => [...new Set(plan.days.map((day) => day.block).filter(Boolean))], [plan.days]);
  const [block, setBlock] = useState(() => startBlock(plan, blocks, today));
  const [dropTarget, setDropTarget] = useState(null);

  // Week rows from the start date; a day the file doesn't have stays empty.
  const weeks = useMemo(() => {
    const rows = Array.from({ length: plan.summary.weekCount }, (_, index) => ({ index, week: null, days: Array(7).fill(null) }));
    for (const day of plan.days) {
      const offset = daysBetween(plan.summary.startDate, day.date);
      const row = rows[Math.floor(offset / 7)];
      row.days[offset % 7] = day;
      row.week = day.week;
      row.block = day.block;
    }
    return rows;
  }, [plan]);
  const runsByCell = useMemo(
    () => groupRuns(tray ? plan.runs.filter((run) => run.planDate) : plan.runs,
      new Set(plan.days.filter((day) => day.runType === 'rest').map((day) => day.date))),
    [plan.runs, plan.days, tray]
  );
  const waiting = useMemo(
    () => (tray ? [...groupRuns(plan.runs.filter((run) => !run.planDate), new Set()).values()].flat() : []),
    [plan.runs, tray]
  );
  const shown = block ? weeks.filter((row) => row.block === block) : weeks;
  const shownDays = shown.flatMap((row) => row.days.filter(Boolean));

  // The key names what this block has. A day "with speed" is the base run plus sprints: "+" is explained once.
  const used = new Set(shownDays.map((day) => day.runType.replace(/_speed$/, '')));
  const withSpeed = shownDays.some((day) => day.runType.endsWith('_speed'));
  const shownKinds = new Set(shownDays.flatMap((day) => eventsOn(plan.events, day.date).map((event) => event.kind)));
  const hasNotes = shownDays.some((day) => day.note);

  /** A day (or the tray: date null) that takes dragged runs. */
  function dropProps(date) {
    const target = date ?? 'tray';
    return {
      onDragOver: (event) => {
        if (!event.dataTransfer.types.includes(dragType)) return;
        event.preventDefault();
        setDropTarget(target);
      },
      onDragLeave: () => setDropTarget((current) => (current === target ? null : current)),
      onDrop: (event) => {
        event.preventDefault();
        setDropTarget(null);
        const ids = JSON.parse(event.dataTransfer.getData(dragType) || '[]');
        if (ids.length > 0) onAssign(ids, date);
      }
    };
  }

  return (
    <div className="plan-calendar">
      {blocks.length > 1 && (
        <div className="plan-blocks" role="group" aria-label={t('Block', 'Blok')}>
          {blocks.map((name) => (
            <button key={name} type="button" className="plan-blocks__button" aria-pressed={name === block}
              onClick={() => setBlock(name)}>
              {name}
            </button>
          ))}
        </div>
      )}
      {tray && (
        <div
          className={['plan-tray', dropTarget === 'tray' && 'is-drop-target'].filter(Boolean).join(' ')}
          {...(canEdit ? dropProps(null) : {})}
        >
          <span className="plan-tray__label">{t('Not on a day', 'Niet op een dag')}</span>
          {waiting.map((group) => (
            <RunChip key={group.key} group={group} date={group.runs[0].date} canEdit={canEdit}
              onSelect={() => onOpenDay(group.runs[0].date)} />
          ))}
          {trayAction && <span className="plan-tray__action">{trayAction}</span>}
        </div>
      )}
      <div className="table-scroll">
        <table className="plan-calendar__table">
          <caption className="is-visually-hidden">
            {plan.summary.name}{block ? `, ${block}` : ''}: {t('the run type per day, week by week up to the race, with the runs and their grades.',
              'het soort loop per dag, week na week tot de wedstrijd, met de loopjes en hun beoordeling.')}
          </caption>
          <thead>
            <tr>
              <th scope="col"><span className="is-visually-hidden">Week</span></th>
              {weekdays[language].map((name, index) => (
                <th key={name} scope="col"><abbr title={weekdayNames[language][index]}>{name}</abbr></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, rowIndex) => {
              const monday = toDate(plan.summary.startDate);
              monday.setDate(monday.getDate() + row.index * 7);
              return (
                <tr key={row.index}>
                  <th scope="row" className="plan-calendar__week">
                    <span className="is-visually-hidden">{row.week === null ? '' : weekName(row.week)}</span>
                    <span aria-hidden="true">{row.week === 0 ? 'Race' : row.week}</span>
                  </th>
                  {row.days.map((day, index) => {
                    const date = new Date(monday);
                    date.setDate(date.getDate() + index);
                    const iso = day?.date;
                    const groups = (iso && runsByCell.get(iso)) ?? [];
                    return (
                      <PlanDayCell
                        key={index}
                        day={day}
                        // Like a paper calendar: the month on the first day shown and on every 1st.
                        dayOfMonth={(rowIndex === 0 && index === 0) || date.getDate() === 1
                          ? (language === 'nl' ? `${date.getDate()} ${monthNames.nl[date.getMonth()]}`
                          : `${monthNames.en[date.getMonth()]} ${date.getDate()}`) : date.getDate()}
                        groups={groups}
                        events={iso ? eventsOn(plan.events, iso) : []}
                        canEdit={canEdit}
                        isToday={iso === today}
                        isSelected={day !== null && iso === openDate}
                        isHinted={day !== null && iso === hintDate}
                        isDropTarget={day !== null && iso === dropTarget}
                        onSelect={day && (canEdit || groups.length > 0) ? () => onOpenDay(iso) : null}
                        dropProps={canEdit && day ? dropProps(day.date) : {}}
                      />
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* The key folds away: the codes and marks are learned once, and the day's panel names everything. */}
      <details className="plan-key">
        <summary>{t('Key', 'Legenda')}</summary>
        <dl className="plan-legend">
          {legend.filter((code) => used.has(code)).map((code) => (
            <div key={code}>
              <dt><span className={`plan-legend__swatch plan-type-${runTypeFamily(code)}`} aria-hidden="true" />{runTypeCode(code)}</dt>
              {/* The book's terms in English; in Dutch the Dutch names. */}
              <dd>{language === 'nl' ? runTypeName(code) : runTypeBookName(code)}</dd>
            </div>
          ))}
          {withSpeed && (
            <div>
              <dt>+</dt>
              <dd>{t('with short sprints', 'met korte sprints')}</dd>
            </div>
          )}
        </dl>
        {shownDays.some((day) => runsByCell.has(day.date)) && (
          <dl className="plan-legend">
            {grades.map(([verdict, label]) => (
              <div key={verdict}>
                <dt><VerdictMark verdict={verdict} /><span className="is-visually-hidden">{verdictLabel(verdict)}</span></dt>
                <dd>{t(...label)}</dd>
              </div>
            ))}
          </dl>
        )}
        {(shownKinds.size > 0 || hasNotes) && (
          <dl className="plan-legend">
            {eventKinds.filter((kind) => shownKinds.has(kind)).map((kind) => (
              <div key={kind}>
                <dt><EventIcon kind={kind} /></dt>
                <dd>{eventName(kind)}</dd>
              </div>
            ))}
            {hasNotes && (
              <div>
                <dt><NoteIcon /></dt>
                <dd>{t('Note', 'Notitie')}</dd>
              </div>
            )}
          </dl>
        )}
      </details>
    </div>
  );
}

function PlanDayCell({ day, dayOfMonth, groups, events, canEdit, isToday, isSelected, isHinted, isDropTarget, onSelect,
  dropProps }) {
  const kinds = [...new Set(events.map((event) => event.kind))];
  const family = day ? runTypeFamily(day.runType) : 'rest';
  const label = (
    <>
      <span className="plan-day__date" aria-hidden="true">{dayOfMonth}</span>
      {day && (
        <>
          <span className="plan-day__type" aria-hidden="true">{runTypeCode(day.runType)}</span>
          <span className="is-visually-hidden">
            {formatDate(day.date)}: {runTypeName(day.runType)}{isToday ? t(', today', ', vandaag') : ''}
            {kinds.map((kind) => `, ${eventName(kind).toLowerCase()}`).join('')}
            {day.note ? t(', note', ', notitie') : ''}
          </span>
        </>
      )}
    </>
  );
  const classes = ['plan-day', `plan-type-${family}`, isToday && 'is-today', isSelected && 'is-selected', isHinted && 'is-hinted',
    isDropTarget && 'is-drop-target', (kinds.length > 0 || day?.note) && 'has-events'];

  return (
    <td className={classes.filter(Boolean).join(' ')} {...dropProps}>
      {onSelect ? (
        <button type="button" className="plan-day__button" aria-haspopup="dialog" onClick={onSelect}>{label}</button>
      ) : label}
      {groups.length > 0 && (
        <span className="plan-day__runs">
          {groups.map((group) => <RunChip key={group.key} group={group} canEdit={canEdit} onSelect={onSelect} />)}
        </span>
      )}
      {(kinds.length > 0 || day?.note) && (
        <span className="plan-day__events">
          {kinds.map((kind) => <EventIcon key={kind} kind={kind} />)}
          {day?.note && <NoteIcon />}
        </span>
      )}
    </td>
  );
}

/**
 * The runs of one day (or one run without a plan day) as a pill: the distance (or minutes) and the grade's mark.
 * Editors drag it onto another day.
 * @param date shown in front, in the tray, where the run isn't on its date
 */
function RunChip({ group, canEdit, onSelect, date = null }) {
  const count = group.runs.length > 1 ? t(`${group.runs.length} runs`, `${group.runs.length} loopjes`) : t('Run', 'Loopje');
  const unit = hasDistance(group.runs) ? ' km' : t(' minutes', ' minuten');
  const what = `${count}, ${amount(group.runs).replace('′', '')}${unit}`;
  const editorProps = canEdit ? {
    draggable: true,
    onDragStart: (event) => {
      event.dataTransfer.setData(dragType, JSON.stringify(group.runs.map((run) => run.id)));
      event.dataTransfer.effectAllowed = 'move';
    }
  } : {};

  return (
    <span className="plan-run" onClick={onSelect ?? undefined} {...editorProps}>
      <span className="plan-run__amount" aria-hidden="true">{date && `${formatDate(date)} · `}{amount(group.runs)}</span>
      <VerdictMark verdict={group.verdict ?? 'not_judged'} size={12} />
      <span className="is-visually-hidden">
        {date && `${formatDate(date)}: `}{what}{group.verdict ? `: ${verdictLabel(group.verdict)}` : ''}.
      </span>
    </span>
  );
}
