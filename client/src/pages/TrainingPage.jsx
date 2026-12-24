import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import PlanCalendar from '../activities/PlanCalendar.jsx';
import PlanDayDialog from '../activities/PlanDayDialog.jsx';
import RunningNav from '../activities/RunningNav.jsx';
import PublishSwitch from '../activities/PublishSwitch.jsx';
import { setPlanDay } from '../api/activities.js';
import { acceptSuggestions, deletePlan, getPlan, getPlans, updatePlan } from '../api/plans.js';
import { useAuth } from '../auth/AuthContext.jsx';
import ConfirmDelete from '../components/ConfirmDelete.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { formatDate } from '../format.js';

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** The plan I'm in now, otherwise the next one, otherwise the latest. The list comes newest start first. */
function currentPlan(plans) {
  const today = todayIso();
  return plans.find((plan) => plan.startDate <= today && today <= plan.endDate)
    ?? [...plans].reverse().find((plan) => plan.startDate > today)
    ?? plans[0];
}

/** /training: the marathon plan I follow, as a calendar. More than one round of it: a select picks the plan. */
export default function TrainingPage() {
  useDocumentTitle('Training');
  const { canEdit } = useAuth();
  const [params, setParams] = useSearchParams();
  // canEdit as the "id": an editor also gets the plans that aren't published, so the list loads again on sign-in.
  const plans = useApiData(getPlans, canEdit);
  const list = plans.status === 'success' ? plans.data : [];
  const planId = params.get('plan') ?? (list.length > 0 ? String(currentPlan(list).id) : null);

  return (
    <main className="page-content training-page">
      <h1>Training</h1>
      <RunningNav />
      <p className="page-intro">A marathon plan from Pete Pfitzinger's Advanced Marathoning.</p>

      {list.length > 1 && (
        <form className="activity-filter" onSubmit={(event) => event.preventDefault()}>
          <div className="activity-filter__field">
            <label htmlFor="training-plan">Plan</label>
            <select id="training-plan" value={planId} onChange={(event) => setParams({ plan: event.target.value }, { replace: true })}>
              {list.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
            </select>
          </div>
        </form>
      )}

      <LoadMessage status={plans.status} what="training plans" onRetry={plans.reload} />
      {planId && (
        <Plan
          key={planId}
          id={planId}
          canEdit={canEdit}
          onChanged={plans.reload}
          onDeleted={() => { setParams({}, { replace: true }); plans.reload(); }}
        />
      )}

      {canEdit && <p className="training-page__new"><Link to="/training/new" className="text-link">New plan</Link></p>}
    </main>
  );
}

/**
 * The open day and run are in the address (?day=…&run=…), so the browser's Back closes them too. Each step opened from
 * the calendar remembers how deep it is, so Close goes back past all of them; an address opened as it is gets replaced.
 */
function useOpenDay(planId) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const depth = useLocation().state?.planDepth ?? 0;

  function open(day, run) {
    const next = new URLSearchParams(params);
    next.set('plan', planId);
    next.set('day', day);
    if (run) next.set('run', run); else next.delete('run');
    setParams(next, { state: { planDepth: depth + 1 } });
  }

  function close() {
    if (depth > 0) {
      navigate(-depth);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('day');
    next.delete('run');
    setParams(next, { replace: true });
  }

  return {
    day: params.get('day'),
    run: params.get('run'),
    openDay: (day) => open(day, null),
    openRun: (run) => open(params.get('day'), run),
    back: () => (depth > 1 ? navigate(-1) : open(params.get('day'), null)),
    close
  };
}

function Plan({ id, canEdit, onChanged, onDeleted }) {
  const { data, status, reload } = useApiData(getPlan, id);
  const opened = useOpenDay(id);
  // After a change the plan is fetched again in the background: the calendar stays, with its selected day.
  const [fresh, setFresh] = useState(null);
  const [error, setError] = useState('');

  if (status !== 'success') return <LoadMessage status={status} what="training plan" onRetry={reload} />;
  const plan = fresh ?? data;
  const summary = plan.summary;
  const suggested = plan.runs.filter((run) => run.suggestedDate).length;

  async function refresh() {
    setFresh(await getPlan(undefined, id));
  }

  /** Puts runs on a day (date null: takes them off), then shows the new grades. */
  async function assign(runIds, date) {
    setError('');
    try {
      await Promise.all(runIds.map((runId) => setPlanDay(runId, date ? summary.id : null, date)));
    } catch (failure) {
      setError(failure.title ?? failure.message);
    }
    await refresh();
  }

  async function assignSuggested() {
    setError('');
    try {
      await acceptSuggestions(summary.id);
    } catch (failure) {
      setError(failure.title ?? failure.message);
    }
    await refresh();
  }

  return (
    <section className="training-plan" aria-labelledby="plan-title">
      <h2 id="plan-title">{summary.name}</h2>
      <p className="training-plan__dates">
        {formatDate(summary.startDate)} – {formatDate(summary.endDate)} · {summary.weekCount} weeks
      </p>
      {canEdit && (
        <div className="training-plan__tools">
          <PublishSwitch
            checked={summary.isPublished}
            onToggle={async (published) => {
              await updatePlan(id, { name: summary.name, startDate: summary.startDate, isPublished: published });
              await refresh();
              onChanged();
            }}
          />
          {suggested > 0 && (
            <button type="button" className="button button--secondary" onClick={assignSuggested}>Assign {suggested}</button>
          )}
        </div>
      )}
      {error && <p className="form-message is-error" role="alert">{error}</p>}
      <PlanCalendar plan={plan} canEdit={canEdit} onAssign={assign} openDate={opened.day} onOpenDay={opened.openDay} />
      {opened.day && (
        <PlanDayDialog
          plan={plan}
          date={opened.day}
          runId={opened.run}
          canEdit={canEdit}
          onAssign={assign}
          onOpenRun={opened.openRun}
          onBack={() => { opened.back(); refresh(); }}
          // A run may have been changed in the panel (its purpose, published): the calendar asks again.
          onClose={() => { opened.close(); if (opened.run) refresh(); }}
        />
      )}
      {canEdit && (
        <PlanEditor
          summary={summary}
          onSaved={async () => { await refresh(); onChanged(); }}
          onDeleted={onDeleted}
        />
      )}
    </section>
  );
}

/** Name and start date in one line; a new start date moves the whole plan. Then Delete. */
function PlanEditor({ summary, onSaved, onDeleted }) {
  const [name, setName] = useState(summary.name);
  const [startDate, setStartDate] = useState(summary.startDate);
  const [state, setState] = useState({ busy: false, error: '' });
  const unchanged = name.trim() === summary.name && startDate === summary.startDate;

  async function save(event) {
    event.preventDefault();
    setState({ busy: true, error: '' });
    try {
      await updatePlan(summary.id, { name: name.trim(), startDate, isPublished: summary.isPublished });
      setState({ busy: false, error: '' });
      onSaved();
    } catch (error) {
      const messages = Object.values(error.errors ?? {}).flat();
      setState({ busy: false, error: messages[0] ?? error.message });
    }
  }

  async function remove() {
    await deletePlan(summary.id);
    onDeleted();
  }

  return (
    <section className="activity-section plan-editor">
      <h3>Edit</h3>
      <form className="plan-editor__form" onSubmit={save}>
        <div className="form-field">
          <label htmlFor="plan-name">Name</label>
          <input id="plan-name" value={name} maxLength={100} required onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="plan-start">Start (a Monday)</label>
          <input
            id="plan-start"
            type="date"
            min="2020-01-06"
            step="7"
            value={startDate}
            required
            onChange={(event) => setStartDate(event.target.value)}
          />
        </div>
        <button type="submit" className="button" disabled={state.busy || unchanged}>Save</button>
      </form>
      {state.error && <p className="form-message is-error" role="alert">{state.error}</p>}
      <ConfirmDelete what={`the plan "${summary.name}"`} onDelete={remove} />
    </section>
  );
}
