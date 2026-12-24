import { useMemo, useState } from 'react';
import { formatDate } from '../format.js';
import { runTypeCode, runTypeFamily, runTypeName } from './activityFormat.js';
import { VerdictMark, verdictLabel } from './RunGrade.jsx';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const weekdayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dragType = 'application/x-plan-runs';

// The grades in the key, as the calendar marks them.
const grades = [['on_target', 'heart rate on target'], ['partly', 'partly'], ['off_target', 'off target'],
  ['not_judged', 'not graded']];

// The key under the calendar, from easy to race.
const legend = ['recovery', 'general_aerobic', 'medium_long', 'long', 'marathon_pace', 'dress_rehearsal',
  'lactate_threshold', 'vo2max', 'tune_up_race', 'race'];

/** "2026-02-23" as a local date, without time zones moving it a day. */
function toDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

const daysBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / 86_400_000);
const weekName = (week) => (week === 0 ? 'Race week' : `Week ${week}`);

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

const hasDistance = (runs) => runs.every((run) => run.distanceM !== null);

/** "10.2" (km), or the minutes when a treadmill run has no distance yet. */
function amount(runs) {
  if (hasDistance(runs)) return (runs.reduce((sum, run) => sum + run.distanceM, 0) / 1000).toFixed(1);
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
 */
export default function PlanCalendar({ plan, canEdit, onAssign, openDate, onOpenDay }) {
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
    () => groupRuns(plan.runs, new Set(plan.days.filter((day) => day.runType === 'rest').map((day) => day.date))),
    [plan.runs, plan.days]
  );
  const shown = block ? weeks.filter((row) => row.block === block) : weeks;
  const shownDays = shown.flatMap((row) => row.days.filter(Boolean));

  // The key names what this block has. A day "with speed" is the base run plus strides: "+S" is explained once.
  const used = new Set(shownDays.map((day) => day.runType.replace(/_speed$/, '')));
  const withSpeed = shownDays.some((day) => day.runType.endsWith('_speed'));

  function dropProps(day) {
    if (!canEdit || day === null) return {};
    return {
      onDragOver: (event) => {
        if (!event.dataTransfer.types.includes(dragType)) return;
        event.preventDefault();
        setDropTarget(day.date);
      },
      onDragLeave: () => setDropTarget((current) => (current === day.date ? null : current)),
      onDrop: (event) => {
        event.preventDefault();
        setDropTarget(null);
        const ids = JSON.parse(event.dataTransfer.getData(dragType) || '[]');
        if (ids.length > 0) onAssign(ids, day.date);
      }
    };
  }

  return (
    <div className="plan-calendar">
      {blocks.length > 1 && (
        <div className="plan-blocks" role="group" aria-label="Block">
          {blocks.map((name) => (
            <button key={name} type="button" className="plan-blocks__button" aria-pressed={name === block}
              onClick={() => setBlock(name)}>
              {name}
            </button>
          ))}
        </div>
      )}
      <div className="table-scroll">
        <table className="plan-calendar__table">
          <caption className="is-visually-hidden">
            {plan.summary.name}{block ? `, ${block}` : ''}: the run type per day, week by week up to the race, with the runs and their grades.
          </caption>
          <thead>
            <tr>
              <th scope="col"><span className="is-visually-hidden">Week</span></th>
              {weekdays.map((name, index) => (
                <th key={name} scope="col"><abbr title={weekdayNames[index]}>{name}</abbr></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => {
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
                        dayOfMonth={date.getDate()}
                        groups={groups}
                        canEdit={canEdit}
                        isToday={iso === today}
                        isSelected={day !== null && iso === openDate}
                        isDropTarget={day !== null && iso === dropTarget}
                        onSelect={day && (canEdit || groups.length > 0) ? () => onOpenDay(iso) : null}
                        dropProps={dropProps(day)}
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
        {legend.filter((code) => used.has(code)).map((code) => (
          <div key={code}>
            <dt><span className={`plan-legend__swatch plan-type-${runTypeFamily(code)}`} aria-hidden="true" />{runTypeCode(code)}</dt>
            <dd>{runTypeName(code)}</dd>
          </div>
        ))}
        {withSpeed && (
          <div>
            <dt>+S</dt>
            <dd>with strides or hill sprints</dd>
          </div>
        )}
      </dl>
      {shownDays.some((day) => runsByCell.has(day.date)) && (
        <dl className="plan-legend">
          {grades.map(([verdict, label]) => (
            <div key={verdict}>
              <dt><VerdictMark verdict={verdict} /><span className="is-visually-hidden">{verdictLabel(verdict)}</span></dt>
              <dd>{label}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function PlanDayCell({ day, dayOfMonth, groups, canEdit, isToday, isSelected, isDropTarget, onSelect, dropProps }) {
  const family = day ? runTypeFamily(day.runType) : 'rest';
  const label = (
    <>
      <span className="plan-day__date" aria-hidden="true">{dayOfMonth}</span>
      {day && (
        <>
          <span className="plan-day__type" aria-hidden="true">{runTypeCode(day.runType)}</span>
          <span className="is-visually-hidden">{formatDate(day.date)}: {runTypeName(day.runType)}{isToday ? ', today' : ''}</span>
        </>
      )}
    </>
  );
  const classes = ['plan-day', `plan-type-${family}`, isToday && 'is-today', isSelected && 'is-selected',
    isDropTarget && 'is-drop-target'];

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
    </td>
  );
}

/**
 * The runs of one day (or one run without a plan day) as only the grade's icon; the distance is in the day's panel.
 * Editors drag it onto another day.
 */
function RunChip({ group, canEdit, onSelect }) {
  const count = group.runs.length > 1 ? `${group.runs.length} runs` : 'Run';
  const unit = hasDistance(group.runs) ? ' km' : ' minutes';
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
      <VerdictMark verdict={group.verdict ?? 'not_judged'} />
      <span className="is-visually-hidden">{what}{group.verdict ? `: ${verdictLabel(group.verdict)}` : ''}.</span>
    </span>
  );
}
