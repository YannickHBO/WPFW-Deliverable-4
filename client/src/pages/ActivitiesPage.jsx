import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ActivityLog from '../activities/ActivityLog.jsx';
import { sportName } from '../activities/activityFormat.js';
import RunningNav from '../activities/RunningNav.jsx';
import { useDataSource } from '../activities/dataSource.js';
import DemoTour from '../activities/DemoTour.jsx';
import DemoUpload from '../activities/DemoUpload.jsx';
import { publishAll } from '../api/activities.js';
import { useAuth } from '../auth/AuthContext.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import NothingYet from '../activities/NothingYet.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

const PAGE_SIZE = 30;

/** "1,234.5 km in 112 hours" for the totals line. */
function describeTotals(list) {
  const km = (list.totalDistanceM / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 });
  const hours = Math.round(list.totalSeconds / 3600);
  const count = `${list.totalCount} ${list.totalCount === 1 ? 'activity' : 'activities'}`;
  return `${count} · ${km} km · ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}

/**
 * /activities: my runs, walks and hikes from my Garmin watch, newest first, with a filter on sport and year. The demo
 * shows the same page on its own runs (/training/demo/activities), with the upload on top: that is where its tour
 * starts.
 */
export default function ActivitiesPage() {
  useDocumentTitle('Activities');
  const { demo, getActivities } = useDataSource();
  const canEdit = useAuth().canEdit && !demo;
  // The filter is in the address, so the back button and a shared link keep it.
  const [params, setParams] = useSearchParams();
  const sport = params.get('sport') ?? '';
  const year = params.get('year') ?? '';

  const [list, setList] = useState(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [more, setMore] = useState({ busy: false, error: '' });
  const loading = useRef(false); // The log can ask twice before "busy" has reached it.

  // canEdit: an editor sees more, so the list changes when signing in or out.
  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    getActivities(controller.signal, { sport, year, take: PAGE_SIZE })
      .then((result) => {
        setList(result);
        setStatus(result.totalCount === 0 && !sport && !year ? 'empty' : 'success');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, [sport, year, attempt, canEdit, getActivities]);

  const loadMore = useCallback(async () => {
    if (loading.current || !list) return;
    loading.current = true;
    setMore({ busy: true, error: '' });
    try {
      const next = await getActivities(undefined, { sport, year, skip: list.items.length, take: PAGE_SIZE });
      setList((current) => ({ ...next, items: [...current.items, ...next.items] }));
      setMore({ busy: false, error: '' });
    } catch (error) {
      setMore({ busy: false, error: error.message });
    } finally {
      loading.current = false;
    }
  }, [list, sport, year, getActivities]);

  function setFilter(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }

  return (
    <main className="page-content activities-page">
      <h1>Activities</h1>
      <RunningNav />
      {demo ? <DemoTour /> : <p className="page-intro">My runs, walks and hikes, straight from my Garmin watch.</p>}
      {demo && <DemoUpload />}

      {list && status !== 'empty' && (
        <form className="activity-filter" onSubmit={(event) => event.preventDefault()}>
          <div className="activity-filter__field">
            <label htmlFor="activity-sport">Sport</label>
            <select id="activity-sport" value={sport} onChange={(event) => setFilter('sport', event.target.value)}>
              <option value="">All sports</option>
              {list.sports.map((name) => <option key={name} value={name}>{sportName(name)}</option>)}
            </select>
          </div>
          <div className="activity-filter__field">
            <label htmlFor="activity-year">Year</label>
            <select id="activity-year" value={year} onChange={(event) => setFilter('year', event.target.value)}>
              <option value="">All years</option>
              {list.years.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
        </form>
      )}

      {status === 'empty'
        ? <NothingYet what="activities" />
        : <LoadMessage status={status} what="activities" onRetry={() => setAttempt((n) => n + 1)} />}

      {status === 'success' && (
        <>
          <div className="activity-totals-row">
            <p className="activity-totals" role="status">
              {list.totalCount === 0 ? 'No activities match this filter.' : describeTotals(list)}
            </p>
            {canEdit && list.unpublishedCount > 0 && (
              <PublishAll count={list.unpublishedCount} sport={sport} year={year} onDone={() => setAttempt((n) => n + 1)} />
            )}
          </div>
          {list.totalCount > 0 && (
            <ActivityLog
              items={list.items}
              totalCount={list.totalCount}
              canEdit={canEdit}
              onMore={loadMore}
              busy={more.busy}
              error={more.error}
              resetKey={`${sport}|${year}|${attempt}`}
            />
          )}
        </>
      )}
    </main>
  );
}

/**
 * For an editor: publishes everything in the filter at once, after a confirmation. Nothing is public until it is
 * published, and the history from the Garmin export is about 400 activities.
 */
function PublishAll({ count, sport, year, onDone }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [state, setState] = useState({ busy: false, error: '' });
  const what = `${count} ${count === 1 ? 'activity' : 'activities'}`;

  useEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog.close();
  }, []);

  async function publish() {
    setState({ busy: true, error: '' });
    try {
      await publishAll({ sport, year });
      dialogRef.current.close();
      setState({ busy: false, error: '' });
      onDone();
    } catch (error) {
      setState({ busy: false, error: error.message });
    }
  }

  return (
    <>
      <button
        type="button"
        className="button button--secondary activity-publish-all"
        aria-label={`Publish ${what}`}
        onClick={() => dialogRef.current.showModal()}
      >
        Publish {count}
      </button>
      <dialog ref={dialogRef} className="confirm-dialog" aria-labelledby={titleId}>
        <h2 id={titleId}>Publish {what}?</h2>
        <p>Visitors will see them.</p>
        <p className="form-message is-error" role="alert">{state.error}</p>
        <div className="actions">
          <button type="button" className="button button--secondary" onClick={() => dialogRef.current.close()}>
            Cancel
          </button>
          <button type="button" className="button" onClick={publish} disabled={state.busy}>
            {state.busy ? 'Publishing...' : 'Publish'}
          </button>
        </div>
      </dialog>
    </>
  );
}
