import { useEffect, useRef, useState } from 'react';
import { formatDate, formatDayDate, formatNumber, formatWeekday } from '../format.js';
import { say, translate as t, useLanguage } from '../language.js';
import { ActivityView } from '../pages/ActivityPage.jsx';
import { formatDuration, formatKilometres, runTypeBookName, runTypeCode, runTypeName } from './activityFormat.js';
import { useDataSource } from './dataSource.js';
import { EventIcon, eventKinds, eventName, eventsOn, eventTitle, injuryName, injuryTypes, NoteIcon } from './EventIcon.jsx';
import { BandChart, RunHeartRate } from './HeartRateCharts.jsx';
import PublishSwitch from './PublishSwitch.jsx';
import { GradeChecks } from './RunGrade.jsx';

const weekName = (week) => (week === 0 ? t('Race week', 'Raceweek') : `Week ${week}`);
const weekday = (iso) => formatWeekday(iso);

function distance(day) {
  if (day.kmMin === null) return '';
  const km = (value) => formatNumber(value, 1);
  return day.kmMin === day.kmMax ? `${km(day.kmMin)} km` : `${km(day.kmMin)}–${km(day.kmMax)} km`;
}

/**
 * A panel over the calendar for one day: the run type (and for editors the session and where its runs go), and the
 * runs, each of which opens in the same panel. Closing it leaves the calendar as it was.
 * @param runId the run shown, or null for the day itself
 * @param onChanged after an event was added, changed or deleted: () => Promise, fetches the plan again
 * @param hintEvent Add event and Save stand out: the demo's next step is to add a note or an event
 */
export default function PlanDayDialog({ plan, date, runId, canEdit, onAssign, onOpenRun, onChanged, onBack, onClose,
  hintEvent = false }) {
  useLanguage();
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
          {t('Close', 'Sluiten')} <span aria-hidden="true">✕</span>
        </button>
      </div>

      {runId ? (
        <div className="activity-page plan-dialog__activity">
          <ActivityView key={runId} activityId={runId} />
        </div>
      ) : (
        <DayView plan={plan} day={day} canEdit={canEdit} onAssign={onAssign} onOpenRun={onOpenRun} onChanged={onChanged}
          hintEvent={hintEvent} />
      )}
    </dialog>
  );
}

/**
 * The day: what it asked, then the grade first and why (goal → done per check), the heart rate, the runs, and last my
 * note and events. A run day's runs are graded together against the session: one grade above them. A run on a rest
 * day, or without a plan day, is graded on its own run type, under it.
 */
function DayView({ plan, day, canEdit, onAssign, onOpenRun, onChanged, hintEvent }) {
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
      <BookTerm runType={day.runType} />
      {canEdit && day.session && <p>{day.session}</p>}

      {session.length > 0 && (
        <section className="plan-dialog__runs" aria-label={t('Runs for this day', 'Loopjes van deze dag')}>
          <GradeChecks grade={session[0].grade} />
          {session[0].grade && <RunHeartRate runs={session} grade={session[0].grade} runType={day.runType} />}
          <ul className="plan-day-runs">
            {session.map((run) => <RunRow key={run.id} run={run} {...rowProps} />)}
          </ul>
        </section>
      )}
      {others.length > 0 && (
        <section className="plan-dialog__runs" aria-label={isRunDay ? t('Other runs', 'Andere loopjes') : t('Runs', 'Loopjes')}>
          <ul className="plan-day-runs">
            {others.map((run) => (
              <RunRow key={run.id} run={run} {...rowProps}>
                <GradeChecks grade={run.grade} as={runTypeName(run.purpose)} />
                {run.grade && <RunHeartRate runs={[run]} grade={run.grade} runType={run.purpose} />}
              </RunRow>
            ))}
          </ul>
        </section>
      )}

      {canEdit && <DayNote plan={plan} day={day} onChanged={onChanged} hint={hintEvent} />}
      <DayEvents events={eventsOn(plan.events, day.date)} date={day.date} canEdit={canEdit} onChanged={onChanged}
        hint={hintEvent} />

      <BandChart bands={bandsOn(plan, day.date)} shown={new Set([day.runType, ...others.map((run) => run.purpose)])} />
    </div>
  );
}

/** My own note on the day (how it went, why I stopped): shown as written, Note to add one, Edit to change it. */
function DayNote({ plan, day, onChanged, hint }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });
  const { setDayNote } = useDataSource();
  const id = `day-note-${day.date}`;

  function edit() {
    setText(day.note ?? '');
    setState({ busy: false, error: '' });
    setEditing(true);
  }

  async function save(submit) {
    submit.preventDefault();
    setState({ busy: true, error: '' });
    try {
      await setDayNote(plan.summary.id, day.date, text.trim() || null);
      await onChanged();
      setEditing(false);
    } catch (failure) {
      const messages = Object.values(failure.errors ?? {}).flat();
      setState({ busy: false, error: messages[0] ?? failure.text ?? failure.message });
    }
  }

  if (editing) {
    return (
      <form className="day-note day-note--editing" onSubmit={save}>
        <div className="form-field">
          <label htmlFor={id} className="is-visually-hidden">{t('Note', 'Notitie')}</label>
          <textarea id={id} maxLength={500} rows={3} value={text} autoFocus
            onChange={(change) => setText(change.target.value)} />
        </div>
        <div className="event-form__buttons">
          <button type="submit" className={`button${hint ? ' is-hinted' : ''}`} disabled={state.busy}>{t('Save', 'Opslaan')}</button>
          <button type="button" className="button button--secondary" onClick={() => setEditing(false)}>{t('Cancel', 'Annuleren')}</button>
        </div>
        {state.error && <p className="form-message is-error" role="alert">{say(state.error)}</p>}
      </form>
    );
  }

  return day.note ? (
    <div className="day-note">
      <NoteIcon />
      <p className="day-note__text">{day.note}</p>
      <button type="button" className="button button--secondary" onClick={edit}>{t('Edit', 'Bewerken')}</button>
    </div>
  ) : (
    <div className="day-note">
      <button type="button" className="button button--secondary" onClick={edit}>{t('Note', 'Notitie')}</button>
    </div>
  );
}

/** The book's term under the plain name, small, for runners: "Pfitzinger: Lactate threshold". */
function BookTerm({ runType }) {
  const term = runTypeBookName(runType);
  if (!term || runTypeName(runType).toLowerCase().startsWith(term.toLowerCase())) return null;
  return <p className="plan-dialog__book">Pfitzinger: <span lang="en">{term}</span></p>;
}

/** "2026-05-11" for one day, "2026-05-11 – 2026-05-24" for more. */
const eventDates = (event) => (event.from === event.to ? formatDate(event.from)
  : `${formatDate(event.from)} – ${formatDate(event.to)}`);

/**
 * The events on this day (a holiday, an injury): what explains the training around it. Editors add one from this day,
 * change one in place, publish it or delete it.
 */
function DayEvents({ events, date, canEdit, onChanged, hint }) {
  const [editing, setEditing] = useState(null); // null, 'new' or an event's id
  const { demo, updateEvent, deleteEvent } = useDataSource();
  if (events.length === 0 && !canEdit) return null;

  async function saved() {
    setEditing(null);
    await onChanged();
  }

  return (
    <section className="plan-events" aria-label={t('Events', 'Gebeurtenissen')}>
      {events.length > 0 && (
        <ul className="plan-events__list">
          {events.map((event) => (editing === event.id ? (
            <li key={event.id}><EventForm event={event} onSaved={saved} onCancel={() => setEditing(null)} hint={hint} /></li>
          ) : (
            <li key={event.id}>
              <span className="plan-events__kind"><EventIcon kind={event.kind} /> {eventTitle(event)}</span>
              <span className="plan-events__dates">{eventDates(event)}</span>
              {event.note && <span className="plan-events__note">{event.note}</span>}
              {canEdit && (
                <span className="plan-events__tools">
                  {!demo && (
                    <PublishSwitch
                      checked={event.isPublished}
                      onToggle={async (published) => {
                        await updateEvent(event.id, { ...event, isPublished: published });
                        await onChanged();
                      }}
                    />
                  )}
                  <button type="button" className="button button--secondary" onClick={() => setEditing(event.id)}>{t('Edit', 'Bewerken')}</button>
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={async () => { await deleteEvent(event.id); await onChanged(); }}
                  >
                    {t('Delete', 'Verwijderen')}
                  </button>
                </span>
              )}
            </li>
          )))}
        </ul>
      )}
      {canEdit && (editing === 'new' ? (
        <EventForm event={{ kind: 'holiday', from: date, to: date, note: '', isPublished: false }} onSaved={saved}
          onCancel={() => setEditing(null)} hint={hint} />
      ) : (
        <button type="button" className={`button button--secondary${hint ? ' is-hinted' : ''}`}
          onClick={() => setEditing('new')}>
          {t('Add event', 'Gebeurtenis toevoegen')}
        </button>
      ))}
    </section>
  );
}

/**
 * Kind, for an injury its type (optional: it gives the running chart a usual recovery), first and last day (empty: one
 * day; an injury has no last day, as hardly anyone knows when one ends) and a note of my own, which visitors never
 * get. Hint: Save stands out.
 */
function EventForm({ event, onSaved, onCancel, hint = false }) {
  const [kind, setKind] = useState(event.kind);
  const [injuryType, setInjuryType] = useState(event.injuryType ?? '');
  const [from, setFrom] = useState(event.from);
  const [to, setTo] = useState(event.to === event.from ? '' : event.to);
  const [note, setNote] = useState(event.note ?? '');
  const [state, setState] = useState({ busy: false, error: '' });
  const { createEvent, updateEvent } = useDataSource();
  const id = event.id ?? 'new';

  async function save(submit) {
    submit.preventDefault();
    setState({ busy: true, error: '' });
    const body = {
      kind, injuryType: kind === 'injury' && injuryType ? injuryType : null, from, to: kind === 'injury' ? null : to || null,
      note: note.trim() || null, isPublished: event.isPublished
    };
    try {
      if (event.id) await updateEvent(event.id, body); else await createEvent(body);
      await onSaved();
    } catch (failure) {
      const messages = Object.values(failure.errors ?? {}).flat();
      setState({ busy: false, error: messages[0] ?? failure.text ?? failure.message });
    }
  }

  return (
    <form className="event-form" onSubmit={save}>
      <div className="form-field">
        <label htmlFor={`event-kind-${id}`}>{t('Event', 'Gebeurtenis')}</label>
        <select id={`event-kind-${id}`} value={kind} onChange={(change) => setKind(change.target.value)}>
          {eventKinds.map((option) => <option key={option} value={option}>{eventName(option)}</option>)}
        </select>
      </div>
      {kind === 'injury' && (
        <div className="form-field">
          <label htmlFor={`event-type-${id}`}>{t('Type', 'Type')}</label>
          <select id={`event-type-${id}`} value={injuryType} onChange={(change) => setInjuryType(change.target.value)}>
            <option value="">{t('Unknown', 'Onbekend')}</option>
            {injuryTypes.map((option) => <option key={option} value={option}>{injuryName(option)}</option>)}
          </select>
        </div>
      )}
      <div className="form-field">
        <label htmlFor={`event-from-${id}`}>{t('From', 'Van')}</label>
        <input id={`event-from-${id}`} type="date" max="9999-12-31" value={from} required
          onChange={(change) => setFrom(change.target.value)} />
      </div>
      {kind !== 'injury' && (
        <div className="form-field">
          <label htmlFor={`event-to-${id}`}>{t('To', 'Tot en met')}</label>
          <input id={`event-to-${id}`} type="date" max="9999-12-31" min={from} value={to}
            onChange={(change) => setTo(change.target.value)} />
        </div>
      )}
      <div className="form-field event-form__note">
        <label htmlFor={`event-note-${id}`}>{t('Note', 'Notitie')}</label>
        <input id={`event-note-${id}`} maxLength={200} value={note} onChange={(change) => setNote(change.target.value)} />
      </div>
      <div className="event-form__buttons">
        <button type="submit" className={`button${hint ? ' is-hinted' : ''}`} disabled={state.busy}>{t('Save', 'Opslaan')}</button>
        <button type="button" className="button button--secondary" onClick={onCancel}>{t('Cancel', 'Annuleren')}</button>
      </div>
      {state.error && <p className="form-message is-error" role="alert">{say(state.error)}</p>}
    </form>
  );
}

/** The bands that count on this date: my heart rate can change during a plan. */
function bandsOn(plan, date) {
  return plan.bandSets.findLast((set) => set.from <= date)?.bands ?? plan.bandSets[0]?.bands ?? [];
}

/** A run; it opens in the panel. Editors also choose its day, or take the suggested one. */
function RunRow({ plan, run, canEdit, onAssign, onOpenRun, children }) {
  const { demo } = useDataSource();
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
      {canEdit && !run.isPublished && !demo && <span className="activity-flag">{t('Not published', 'Niet gepubliceerd')}</span>}
      {canEdit && (
        <>
          <label htmlFor={`plan-run-${run.id}`} className="is-visually-hidden">{t('Plan day', 'Dag in het schema')}</label>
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
          aria-label={t(`Put on ${formatDayDate(suggested.date)}`, `Op ${formatDayDate(suggested.date)} zetten`)}
          onClick={() => onAssign([run.id], suggested.date)}
        >
          {weekday(suggested.date)}
        </button>
      )}
      {children}
    </li>
  );
}
