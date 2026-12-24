import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DataSource } from '../activities/dataSource.js';
import PlanCalendar from '../activities/PlanCalendar.jsx';
import PlanDayDialog from '../activities/PlanDayDialog.jsx';
import PlanScore from '../activities/PlanScore.jsx';
import RunningNav from '../activities/RunningNav.jsx';
import { VerdictMark } from '../activities/RunGrade.jsx';
import UploadLog, { describe, explain } from '../activities/UploadLog.jsx';
import useOpenDay from '../activities/useOpenDay.js';
import { getDemoPlan, getDemoRun, getDemoStart, getDemoStreams, uploadDemoSample } from '../api/demo.js';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { formatDate } from '../format.js';

// What the visitor changed, for this tab only: the server keeps nothing.
const STORAGE_KEY = 'training-demo';

/** What a visitor can try, ticked off once done (also kept for this tab). */
const steps = [['move', 'Move a run'], ['open', 'Open a day'], ['event', 'Add an event'], ['upload', 'Upload']];
const STEPS_KEY = 'training-demo-steps';

function useSteps() {
  const [done, setDone] = useState(() => {
    try {
      return new Set(JSON.parse(sessionStorage.getItem(STEPS_KEY)) ?? []);
    } catch {
      return new Set();
    }
  });
  useEffect(() => {
    sessionStorage.setItem(STEPS_KEY, JSON.stringify([...done]));
  }, [done]);
  const mark = useCallback((step) => setDone((current) => (current.has(step) ? current : new Set([...current, step]))), []);
  return { done, mark, clear: () => setDone(new Set()) };
}

function Steps({ done }) {
  return (
    <ol className="demo-steps" aria-label="Things to try">
      {steps.map(([key, label]) => (
        <li key={key} className={done.has(key) ? 'is-done' : undefined}>
          <VerdictMark verdict={done.has(key) ? 'on_target' : 'not_judged'} />
          {label}
          {done.has(key) && <span className="is-visually-hidden">, done</span>}
        </li>
      ))}
    </ol>
  );
}

/** Beyond this many moves, only a run's last one is kept: the request carries them all. */
const MAX_MOVES = 200;

function savedState() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

/** Every run's last move only, in the order of those last moves. */
function compact(moves) {
  const last = new Map(moves.map((move, index) => [move.runId, index]));
  return moves.filter((move, index) => last.get(move.runId) === index);
}

/**
 * /training/demo: the training calendar for anyone to try, on a made-up plan and made-up runs. The grading, the
 * suggestions, the score and the upload are the real ones on the server; what the visitor changes stays in this tab.
 */
export default function TrainingDemoPage() {
  useDocumentTitle('Training demo');
  const start = useApiData(getDemoStart);

  return (
    <main className="page-content training-page">
      <h1>Training</h1>
      <RunningNav />
      {start.status === 'success'
        ? <Demo start={start.data} />
        : <LoadMessage status={start.status} what="demo" onRetry={start.reload} />}
    </main>
  );
}

function Demo({ start }) {
  const [state, setState] = useState(() => savedState() ?? start.state);
  const [plan, setPlan] = useState(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const opened = useOpenDay(null);
  const { done, mark, clear } = useSteps();
  // The newest state, also while its plan is still on the way: quick changes build on each other.
  const latest = useRef(state);
  const ticket = useRef(0);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    if (opened.day) mark('open');
  }, [opened.day, mark]);

  // The first load, and Retry. Later changes load the plan themselves (commit).
  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    getDemoPlan(latest.current, controller.signal)
      .then((fresh) => {
        setPlan(fresh);
        setStatus('success');
      })
      .catch((failure) => {
        if (controller.signal.aborted) return;
        // A saved state this version of the demo doesn't take: start over.
        if (failure.status === 400 && latest.current !== start.state) {
          latest.current = start.state;
          setState(start.state);
          setAttempt((current) => current + 1);
          return;
        }
        setStatus('error');
      });
    return () => controller.abort();
  }, [attempt, start.state]);

  /** Applies a change on the server; only the answer to the newest change is shown. Throws when it is refused. */
  const commit = useCallback(async (change) => {
    const previous = latest.current;
    const next = change(previous);
    latest.current = next;
    const mine = ++ticket.current;
    try {
      const fresh = await getDemoPlan(next);
      if (mine === ticket.current) {
        setState(next);
        setPlan(fresh);
      }
    } catch (failure) {
      if (latest.current === next) latest.current = previous;
      throw failure;
    }
  }, []);

  const source = useMemo(() => ({
    demo: true,
    getActivity: (signal, id) => getDemoRun(state, id, signal),
    getActivityStreams: (signal, id) => getDemoStreams(state, id, signal),
    createEvent: (body) => commit((current) => ({ ...current, events: [...current.events, body] }))
      .then(() => mark('event')),
    // An event's id is its place in the list, from 1.
    updateEvent: (id, body) => commit((current) => ({
      ...current, events: current.events.map((event, index) => (index === id - 1 ? body : event))
    })),
    deleteEvent: (id) => commit((current) => ({
      ...current, events: current.events.filter((_, index) => index !== id - 1)
    }))
  }), [state, commit, mark]);

  /** Runs onto days (date null: off them), like the real calendar does it one run at a time. */
  async function move(added) {
    setError('');
    try {
      await commit((current) => {
        const moves = [...current.moves, ...added];
        return { ...current, moves: moves.length > MAX_MOVES ? compact(moves) : moves };
      });
      mark('move');
    } catch (failure) {
      setError(failure.title ?? failure.message);
    }
  }

  const assign = (runIds, date) => move(runIds.map((runId) => ({ runId, date })));

  async function reset() {
    setError('');
    clear();
    try {
      await commit(() => start.state);
    } catch (failure) {
      setError(failure.title ?? failure.message);
    }
  }

  if (status !== 'success') return <LoadMessage status={status} what="demo" onRetry={() => setAttempt((n) => n + 1)} />;
  const summary = plan.summary;
  const suggested = plan.runs.filter((run) => run.suggestedDate);

  return (
    <DataSource.Provider value={source}>
      <p className="demo-bar">
        <span>Demo · made-up data · nothing is saved</span>
        <button type="button" className="button button--secondary" onClick={reset}>Reset</button>
      </p>
      <Steps done={done} />

      <section className="training-plan" aria-labelledby="plan-title">
        <h2 id="plan-title">{summary.name}</h2>
        <p className="training-plan__dates">
          {formatDate(summary.startDate)} – {formatDate(summary.endDate)} · {summary.weekCount} weeks
        </p>
        {suggested.length > 0 && (
          <div className="training-plan__tools">
            <button
              type="button"
              className="button button--secondary"
              onClick={() => move(suggested.map((run) => ({ runId: run.id, date: run.suggestedDate })))}
            >
              Assign {suggested.length}
            </button>
          </div>
        )}
        {summary.score && <PlanScore summary={summary} plans={[]} />}
        {error && <p className="form-message is-error" role="alert">{error}</p>}
        <PlanCalendar plan={plan} canEdit tray onAssign={assign} openDate={opened.day} onOpenDay={opened.openDay} />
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
          />
        )}
      </section>

      <SampleUpload samples={start.samples} latest={latest} commit={commit} onDone={() => mark('upload')} />
    </DataSource.Provider>
  );
}

/**
 * The upload terminal with the demo's own files: each goes through the real upload (FIT reading, privacy zone,
 * duplicates) on the server, on top of what was uploaded before. The new runs then wait for their day in the plan.
 */
function SampleUpload({ samples, latest, commit, onDone }) {
  const [results, setResults] = useState([]);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');

  async function uploadAll() {
    setResults([]);
    setMessage('');
    setRunning(true);
    let uploads = latest.current.uploads;
    for (const name of samples) {
      let result;
      try {
        const uploaded = await uploadDemoSample({ ...latest.current, uploads }, name);
        uploads = [...uploads, name];
        result = { outcome: 'stored', text: describe(uploaded) };
      } catch (error) {
        result = explain(error);
      }
      setResults((previous) => [...previous, { name, ...result }]);
      if (result.stop) {
        setMessage(`Stopped: ${result.text}`);
        break;
      }
    }
    if (uploads !== latest.current.uploads) {
      await commit((current) => ({ ...current, uploads })).catch((error) => setMessage(error.title ?? error.message));
    }
    setRunning(false);
    onDone();
  }

  const count = (outcome) => results.filter((result) => result.outcome === outcome).length;

  return (
    <section className="activity-section demo-upload" aria-labelledby="demo-upload-title">
      <h2 id="demo-upload-title">Upload</h2>
      <button type="button" className="button" disabled={running} onClick={uploadAll}>
        Upload {samples.length} files
      </button>
      {(running || results.length > 0) && (
        <>
          <UploadLog results={results} names={samples} running={running} />
          <p role="status" className="upload-results__summary">
            {running ? '' : `Done: ${count('stored')} stored, ${count('duplicate')} skipped, ${count('refused')} refused.`}
          </p>
        </>
      )}
      {message && <p className="form-message is-error" role="alert">{message}</p>}
    </section>
  );
}
