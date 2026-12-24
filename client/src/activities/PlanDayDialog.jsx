import { useEffect, useRef } from 'react';
import { formatDate, formatDayDate } from '../format.js';
import { ActivityView } from '../pages/ActivityPage.jsx';
import { formatDuration, formatKilometres, runTypeCode, runTypeName } from './activityFormat.js';
import { BandChart, RunHeartRate } from './HeartRateCharts.jsx';
import { explainGrade, Verdict } from './RunGrade.jsx';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const weekName = (week) => (week === 0 ? 'Race week' : `Week ${week}`);

function weekday(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return weekdays[(new Date(year, month - 1, day).getDay() + 6) % 7];
}

function distance(day) {
  if (day.kmMin === null) return '';
  return day.kmMin === day.kmMax ? `${day.kmMin} km` : `${day.kmMin}–${day.kmMax} km`;
}

/**
 * A panel over the calendar for one day: the run type (and for editors the session and where its runs go), and the
 * runs, each of which opens in the same panel. Closing it leaves the calendar as it was.
 * @param runId the run shown, or null for the day itself
 */
export default function PlanDayDialog({ plan, date, runId, canEdit, onAssign, onOpenRun, onBack, onClose }) {
  const dialogRef = useRef(null);
  const day = plan.days.find((candidate) => candidate.date === date);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // From the day to a run and back: the panel starts at the top, with the focus on its first button.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.scrollTop = 0;
    dialog.querySelector('.plan-dialog__button')?.focus();
  }, [runId, date]);

  if (!day) return null;

  return (
    <dialog
      ref={dialogRef}
      className="plan-dialog"
      aria-label={formatDayDate(date)}
      onClose={onClose}
      // A click on the dark backdrop (the dialog element itself) closes the panel.
      onClick={(event) => {
        if (event.target === dialogRef.current) dialogRef.current.close();
      }}
    >
      <div className="plan-dialog__bar">
        {runId && (
          <button type="button" className="plan-dialog__button" onClick={onBack}>
            <span aria-hidden="true">←</span> {weekday(date)} {formatDate(date)}
          </button>
        )}
        <button type="button" className="plan-dialog__button plan-dialog__close" onClick={() => dialogRef.current.close()}>
          Close <span aria-hidden="true">✕</span>
        </button>
      </div>

      {runId ? (
        <div className="activity-page plan-dialog__activity">
          <ActivityView key={runId} activityId={runId} />
        </div>
      ) : (
        <DayView plan={plan} day={day} canEdit={canEdit} onAssign={onAssign} onOpenRun={onOpenRun} />
      )}
    </dialog>
  );
}

/**
 * The day, and why its runs got their grade. A run day's runs are graded together against the session: one grade and
 * its reason above them. A run on a rest day, or without a plan day, is graded on its own run type, under it.
 */
function DayView({ plan, day, canEdit, onAssign, onOpenRun }) {
  const runs = plan.runs.filter((run) => run.planDate === day.date || (!run.planDate && run.date === day.date));
  const isRunDay = day.runType !== 'rest';
  const session = runs.filter((run) => isRunDay && run.planDate === day.date);
  const others = runs.filter((run) => !session.includes(run));
  const details = [weekName(day.week), canEdit && distance(day)].filter(Boolean).join(' · ');
  const rowProps = { plan, canEdit, onAssign, onOpenRun };

  return (
    <div className="plan-dialog__day">
      <h2>{formatDayDate(day.date)}</h2>
      <p className="plan-dialog__meta">{details}</p>
      <p className="plan-dialog__type">{runTypeName(day.runType)}</p>
      {canEdit && day.session && <p>{day.session}</p>}

      {session.length > 0 && (
        <section className="plan-dialog__runs" aria-label="Runs for this day">
          <GradeReason grade={session[0].grade} />
          {session[0].grade && <RunHeartRate runs={session} grade={session[0].grade} runType={day.runType} />}
          <ul className="plan-day-runs">
            {session.map((run) => <RunRow key={run.id} run={run} {...rowProps} />)}
          </ul>
        </section>
      )}
      {others.length > 0 && (
        <section className="plan-dialog__runs" aria-label={isRunDay ? 'Other runs' : 'Runs'}>
          <ul className="plan-day-runs">
            {others.map((run) => (
              <RunRow key={run.id} run={run} {...rowProps}>
                <GradeReason grade={run.grade} as={runTypeName(run.purpose)} />
                {run.grade && <RunHeartRate runs={[run]} grade={run.grade} runType={run.purpose} />}
              </RunRow>
            ))}
          </ul>
        </section>
      )}

      <BandChart bands={bandsOn(plan, day.date)} shown={new Set([day.runType, ...others.map((run) => run.purpose)])} />
    </div>
  );
}

/** The bands that count on this date: my heart rate can change during a plan. */
function bandsOn(plan, date) {
  return plan.bandSets.findLast((set) => set.from <= date)?.bands ?? plan.bandSets[0]?.bands ?? [];
}

/** The verdict in words, with the numbers behind it; "as" names the run type a run on its own was graded as. */
function GradeReason({ grade, as }) {
  if (!grade) return <p className="plan-grade">No heart rate to grade it by.</p>;
  return (
    <div className="plan-grade">
      <Verdict verdict={grade.verdict} />
      <p>{as && <strong>{as}: </strong>}{explainGrade(grade)}</p>
    </div>
  );
}

/** A run; it opens in the panel. Editors also choose its day, or take the suggested one. */
function RunRow({ plan, run, canEdit, onAssign, onOpenRun, children }) {
  const suggested = canEdit && !run.planDate && run.suggestedDate
    ? plan.days.find((day) => day.date === run.suggestedDate) : null;
  const dayLabel = (day) =>
    `${day.week === 0 ? 'Race' : `W${day.week}`} ${weekday(day.date)} · ${runTypeCode(day.runType) || runTypeName(day.runType)}`;

  return (
    <li>
      <button type="button" className="text-link plan-day-runs__open" onClick={() => onOpenRun(run.id)}>
        {run.distanceM !== null ? formatKilometres(run.distanceM) : formatDuration(run.timerSeconds)}
      </button>
      {run.planDate && run.date !== run.planDate && <span className="plan-day-runs__note">{formatDate(run.date)}</span>}
      {canEdit && !run.isPublished && <span className="activity-flag">Not published</span>}
      {canEdit && (
        <>
          <label htmlFor={`plan-run-${run.id}`} className="is-visually-hidden">Plan day</label>
          <select
            id={`plan-run-${run.id}`}
            className="purpose-select"
            value={run.planDate ?? ''}
            onChange={(event) => onAssign([run.id], event.target.value || null)}
          >
            <option value="">Extra</option>
            {plan.days.map((day) => <option key={day.date} value={day.date}>{dayLabel(day)}</option>)}
          </select>
        </>
      )}
      {suggested && (
        <button
          type="button"
          className="button button--secondary"
          aria-label={`Put on ${formatDayDate(suggested.date)}`}
          onClick={() => onAssign([run.id], suggested.date)}
        >
          {weekday(suggested.date)}
        </button>
      )}
      {children}
    </li>
  );
}
