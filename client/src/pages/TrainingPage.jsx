import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PlanCalendar from '../activities/PlanCalendar.jsx';
import PlanDayDialog from '../activities/PlanDayDialog.jsx';
import PlanScore from '../activities/PlanScore.jsx';
import NothingYet from '../activities/NothingYet.jsx';
import RunningNav from '../activities/RunningNav.jsx';
import PublishSwitch from '../activities/PublishSwitch.jsx';
import useOpenDay from '../activities/useOpenDay.js';
import { setPlanDay } from '../api/activities.js';
import { acceptSuggestions, deletePlan, getPlan, getPlans, updatePlan } from '../api/plans.js';
import { useAuth } from '../auth/AuthContext.jsx';
import ConfirmDelete from '../components/ConfirmDelete.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { formatDate } from '../format.js';
import { errorText } from '../api/client.js';
import { say, translate as t, useT } from '../language.js';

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
  const t = useT();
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
      <p className="page-intro">
        {t('A marathon plan from Pete Pfitzinger\'s ', 'Een marathonschema uit ')}<span lang="en">Advanced Marathoning</span>{t('.', ' van Pete Pfitzinger.')}
      </p>
      {!canEdit && list.length > 0 && (
        <p className="training-page__try"><Link to="/training/demo/activities" className="button button--secondary">{t('Try it', 'Probeer het')}</Link></p>
      )}

      {list.length > 1 && (
        <form className="activity-filter" onSubmit={(event) => event.preventDefault()}>
          <div className="activity-filter__field">
            <label htmlFor="training-plan">{t('Plan', 'Schema')}</label>
            <select id="training-plan" value={planId} onChange={(event) => setParams({ plan: event.target.value }, { replace: true })}>
              {list.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
            </select>
          </div>
        </form>
      )}

      {plans.status === 'empty'
        ? <NothingYet what={['plans', "schema's"]} />
        : <LoadMessage status={plans.status} what="training plans" whatNl="de trainingsschema's" onRetry={plans.reload} />}
      {planId && (
        <Plan
          key={planId}
          id={planId}
          plans={list}
          canEdit={canEdit}
          onChanged={plans.reload}
          onDeleted={() => { setParams({}, { replace: true }); plans.reload(); }}
        />
      )}

    </main>
  );
}

function Plan({ id, plans, canEdit, onChanged, onDeleted }) {
  const { data, status, reload } = useApiData(getPlan, id);
  const opened = useOpenDay(id);
  // After a change the plan is fetched again in the background: the calendar stays, with its selected day.
  const [fresh, setFresh] = useState(null);
  const [error, setError] = useState('');

  if (status !== 'success') return <LoadMessage status={status} what="training plan" whatNl="het trainingsschema" onRetry={reload} />;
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
      setError(errorText(failure));
    }
    await refresh();
  }

  async function assignSuggested() {
    setError('');
    try {
      await acceptSuggestions(summary.id);
    } catch (failure) {
      setError(errorText(failure));
    }
    await refresh();
  }

  return (
    <section className="training-plan" aria-labelledby="plan-title">
      <h2 id="plan-title">{summary.name}</h2>
      <p className="training-plan__dates">
        {formatDate(summary.startDate)} – {formatDate(summary.endDate)} · {summary.weekCount} {t('weeks', 'weken')}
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
            <button type="button" className="button button--secondary" onClick={assignSuggested}>
              {t(`Assign ${suggested}`, `${suggested} toewijzen`)}
            </button>
          )}
        </div>
      )}
      {summary.score && <PlanScore summary={summary} plans={plans} />}
      {error && <p className="form-message is-error" role="alert">{say(error)}</p>}
      <PlanCalendar plan={plan} canEdit={canEdit} onAssign={assign} openDate={opened.day} onOpenDay={opened.openDay} />
      {opened.day && (
        <PlanDayDialog
          plan={plan}
          date={opened.day}
          runId={opened.run}
          canEdit={canEdit}
          onAssign={assign}
          onOpenRun={opened.openRun}
          onChanged={async () => { await refresh(); onChanged(); }}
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
      setState({ busy: false, error: messages[0] ?? error.text ?? error.message });
    }
  }

  async function remove() {
    await deletePlan(summary.id);
    onDeleted();
  }

  return (
    <section className="activity-section plan-editor">
      <h3>{t('Edit', 'Bewerken')}</h3>
      <form className="plan-editor__form" onSubmit={save}>
        <div className="form-field">
          <label htmlFor="plan-name">{t('Name', 'Naam')}</label>
          <input id="plan-name" value={name} maxLength={100} required onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="plan-start">{t('Start (a Monday)', 'Begin (een maandag)')}</label>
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
        <button type="submit" className="button" disabled={state.busy || unchanged}>{t('Save', 'Opslaan')}</button>
      </form>
      {state.error && <p className="form-message is-error" role="alert">{say(state.error)}</p>}
      <ConfirmDelete what={t(`the plan "${summary.name}"`, `het schema "${summary.name}"`)} onDelete={remove} />
    </section>
  );
}
