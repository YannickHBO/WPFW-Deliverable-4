import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { DataSource } from '../activities/dataSource.js';
import RunningNav from '../activities/RunningNav.jsx';
import { DemoContext, demoPaths, demoSource, savedState, STORAGE_KEY, TOUR_KEY } from '../activities/demoState.js';
import { getDemoPlan, getDemoStart } from '../api/demo.js';
import LoadMessage from '../components/LoadMessage.jsx';
import { useLanguage, useT } from '../language.js';

/**
 * Around every page of the demo (/training/demo/...): loads where the demo starts, and keeps what the visitor did and
 * how far they got in the tour for this tab. The pages are the real ones, reading from the demo's data source. While
 * the demo loads, the navigation is the one outside it, so the way back is there from the start.
 */
export default function DemoLayout() {
  const start = useDemoStart();
  if (start.status !== 'success') {
    return (
      <main className="page-content">
        <h1>Demo</h1>
        <RunningNav />
        {start.data ? (
          <DemoBuilding built={start.data.built} steps={start.data.steps} />
        ) : (
          <LoadMessage status={start.status} what="demo" whatNl="de demo" onRetry={start.reload} />
        )}
      </main>
    );
  }
  return <Demo start={start.data} />;
}

/**
 * Where the demo starts. The first visit after a server start also starts building the demo: until it is built, this
 * asks again every moment, with how far it got.
 */
function useDemoStart() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function ask() {
      try {
        const answer = await getDemoStart(controller.signal);
        setData(answer);
        if (answer.built < answer.steps) timer = setTimeout(ask, 300);
        else setStatus('success');
      } catch {
        if (!controller.signal.aborted) {
          setData(null);
          setStatus('error');
        }
      }
    }
    setData(null);
    setStatus('loading');
    ask();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [attempt]);

  return { data, status, reload: () => setAttempt((current) => current + 1) };
}

function DemoBuilding({ built, steps }) {
  const t = useT();
  return (
    <div className="load-message is-loading">
      <p id="demo-building" role="status">{t('Building the demo...', 'De demo wordt gebouwd...')}</p>
      <div className="demo-building" role="progressbar" aria-labelledby="demo-building" aria-valuemin={0}
        aria-valuemax={steps} aria-valuenow={built}>
        <div className="demo-building__done" style={{ width: `${(100 * built) / steps}%` }} />
      </div>
    </div>
  );
}

function useTour() {
  const [done, setDone] = useState(() => {
    try {
      return new Set(JSON.parse(sessionStorage.getItem(TOUR_KEY)) ?? []);
    } catch {
      return new Set();
    }
  });
  useEffect(() => {
    sessionStorage.setItem(TOUR_KEY, JSON.stringify([...done]));
  }, [done]);
  const mark = useCallback((step) => setDone((current) => (current.has(step) ? current : new Set([...current, step]))), []);
  const clear = useCallback(() => setDone(new Set()), []);
  return { done, mark, clear };
}

function Demo({ start }) {
  const [state, setState] = useState(() => savedState() ?? start.state);
  const [plan, setPlan] = useState(null);
  const [planStatus, setPlanStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const { done, mark, clear } = useTour();
  const navigate = useNavigate();
  // The newest state, also while its plan is still on the way: quick changes build on each other.
  const latest = useRef(state);
  const ticket = useRef(0);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  // The first load, and Retry. Later changes load the plan themselves (commit).
  useEffect(() => {
    const controller = new AbortController();
    setPlanStatus('loading');
    getDemoPlan(latest.current, controller.signal)
      .then((fresh) => {
        setPlan(fresh);
        setPlanStatus('success');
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
        setPlanStatus('error');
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
        setPlanStatus('success');
      }
    } catch (failure) {
      if (latest.current === next) latest.current = previous;
      throw failure;
    }
  }, []);

  // The demo's own texts (plan name, sessions, notes) come from the API in the language of the site: after a switch,
  // the plan is asked again, without the loading message.
  const language = useLanguage();
  const shownLanguage = useRef(language);
  useEffect(() => {
    if (shownLanguage.current === language) return;
    shownLanguage.current = language;
    commit((current) => current).catch(() => {});
  }, [language, commit]);

  const reset = useCallback(async () => {
    clear();
    await commit(() => start.state);
    navigate(demoPaths.activities);
  }, [clear, commit, navigate, start.state]);

  const source = useMemo(() => ({
    ...demoSource(state),
    createEvent: (body) => commit((current) => ({ ...current, events: [...current.events, body] }))
      .then(() => mark('note')),
    // An event's id is its place in the list, from 1.
    updateEvent: (id, body) => commit((current) => ({
      ...current, events: current.events.map((event, index) => (index === id - 1 ? body : event))
    })),
    deleteEvent: (id) => commit((current) => ({
      ...current, events: current.events.filter((_, index) => index !== id - 1)
    })),
    // One note per day: a new one replaces it, an empty one removes it.
    setDayNote: (planId, date, note) => commit((current) => ({
      ...current,
      notes: [...(current.notes ?? []).filter((entry) => entry.date !== date), ...(note ? [{ date, note }] : [])]
    })).then(() => mark('note'))
  }), [state, commit, mark]);

  const demo = useMemo(() => ({
    start, state, latest, plan, planStatus, retryPlan: () => setAttempt((n) => n + 1), commit, done, mark, reset
  }), [start, state, plan, planStatus, commit, done, mark, reset]);

  return (
    <DemoContext.Provider value={demo}>
      <DataSource.Provider value={source}>
        <Outlet />
      </DataSource.Provider>
    </DemoContext.Provider>
  );
}
