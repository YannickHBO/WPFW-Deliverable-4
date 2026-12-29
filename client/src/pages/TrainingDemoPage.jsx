import { useEffect, useState } from 'react';
import DemoTour from '../activities/DemoTour.jsx';
import { tourSteps, useDemo } from '../activities/demoState.js';
import PlanCalendar from '../activities/PlanCalendar.jsx';
import PlanDayDialog from '../activities/PlanDayDialog.jsx';
import PlanScore from '../activities/PlanScore.jsx';
import RunningNav from '../activities/RunningNav.jsx';
import useOpenDay from '../activities/useOpenDay.js';
import LoadMessage from '../components/LoadMessage.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { formatDate } from '../format.js';
import { errorText } from '../api/client.js';
import { say, translate as t, useT } from '../language.js';

/** Beyond this many moves, only a run's last one is kept: the request carries them all. */
const MAX_MOVES = 200;

/** Every run's last move only, in the order of those last moves. */
function compact(moves) {
  const last = new Map(moves.map((move, index) => [move.runId, index]));
  return moves.filter((move, index) => last.get(move.runId) === index);
}

/**
 * /training/demo: the training calendar for anyone to try, on a made-up plan and made-up runs. The grading, the
 * suggestions and the score are the real ones on the server; what the visitor changes stays in this tab (DemoLayout).
 */
export default function TrainingDemoPage() {
  const t = useT();
  useDocumentTitle(t('Training demo', 'Trainingsdemo'));
  const { plan, planStatus, retryPlan, commit, done, mark } = useDemo();
  const [error, setError] = useState('');
  const opened = useOpenDay(null);

  useEffect(() => {
    if (opened.day) mark('open');
  }, [opened.day, mark]);

  /** Runs onto days (date null: off them), like the real calendar does it one run at a time. */
  async function move(added) {
    setError('');
    try {
      await commit((current) => {
        const moves = [...current.moves, ...added];
        return { ...current, moves: moves.length > MAX_MOVES ? compact(moves) : moves };
      });
      mark('assign');
    } catch (failure) {
      setError(errorText(failure));
    }
  }

  const assign = (runIds, date) => move(runIds.map((runId) => ({ runId, date })));

  // Where the tour points next: a day to open (the last one a run was put on, so it has a grade to show), and once a
  // day is open, Add event in it.
  const next = tourSteps.find((step) => !done.has(step.key))?.key;
  const lastRunDay = plan?.runs.map((run) => run.planDate).filter(Boolean).sort().at(-1) ?? null;
  const hintDate = (next === 'open' || next === 'note') && !opened.day ? lastRunDay : null;

  return (
    <main className="page-content training-page">
      <h1>Training</h1>
      <RunningNav />
      <DemoTour />
      {planStatus !== 'success' ? (
        <LoadMessage status={planStatus} what="demo" whatNl="de demo" onRetry={retryPlan} />
      ) : (
        <section className="training-plan" aria-labelledby="plan-title">
          <h2 id="plan-title">{plan.summary.name}</h2>
          <p className="training-plan__dates">
            {formatDate(plan.summary.startDate)} – {formatDate(plan.summary.endDate)} · {plan.summary.weekCount} {t('weeks', 'weken')}
          </p>
          {plan.summary.score && <PlanScore summary={plan.summary} plans={[]} />}
          {error && <p className="form-message is-error" role="alert">{say(error)}</p>}
          <PlanCalendar
            plan={plan}
            canEdit
            tray
            hintDate={hintDate}
            trayAction={<AssignButton runs={plan.runs} onAssign={move} hinted={next === 'assign'} />}
            onAssign={assign}
            openDate={opened.day}
            onOpenDay={opened.openDay}
          />
          {opened.day && (
            <PlanDayDialog
              plan={plan}
              date={opened.day}
              runId={opened.run}
              canEdit
              onAssign={assign}
              onOpenRun={opened.openRun}
              onChanged={async () => {}}
              onBack={opened.back}
              onClose={opened.close}
              hintEvent={next === 'note'}
            />
          )}
        </section>
      )}
    </main>
  );
}

/** Every waiting run onto the day its date suggests, at once: what I do after an upload. Hinted: the tour's next step. */
function AssignButton({ runs, onAssign, hinted }) {
  const suggested = runs.filter((run) => run.suggestedDate);
  if (suggested.length === 0) return null;
  return (
    <button
      type="button"
      className={`button button--secondary${hinted ? ' is-hinted' : ''}`}
      onClick={() => onAssign(suggested.map((run) => ({ runId: run.id, date: run.suggestedDate })))}
    >
      {t(`Assign ${suggested.length}`, `${suggested.length} toewijzen`)}
    </button>
  );
}
