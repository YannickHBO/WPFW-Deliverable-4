import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  activityTitle, dayPartName, formatDuration, formatKilometres, formatPace, formatSpeed, isOnFoot, sportName
} from '../activities/activityFormat.js';
import RouteMap from '../activities/RouteMap.jsx';
import StreamCharts from '../activities/StreamCharts.jsx';
import { buildSeries } from '../activities/streamSeries.js';
import ZoneBar from '../activities/ZoneBar.jsx';
import { deleteActivity, getActivity, getActivityStreams, updateActivity } from '../api/activities.js';
import { useAuth } from '../auth/AuthContext.jsx';
import ConfirmDelete from '../components/ConfirmDelete.jsx';
import FormField from '../components/FormField.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { formatDate } from '../format.js';

const effortNames = {
  400: '400 m', 1000: '1 km', 1609: '1 mile', 5000: '5 km', 10000: '10 km', 21097: 'Half marathon', 42195: 'Marathon'
};

/** /activities/:activityId: one activity with its route, charts, zones, splits and best efforts. */
export default function ActivityPage() {
  const { activityId } = useParams();
  const { data: activity, status, reload } = useApiData(getActivity, activityId);
  useDocumentTitle(status === 'success' ? activityTitle(activity.summary) : 'Activity');

  return (
    <main className="page-content detail-page activity-page">
      {status === 'success' ? (
        <ActivityDetail activity={activity} />
      ) : (
        <>
          <h1>Activity</h1>
          <LoadMessage status={status} what="activity" onRetry={reload} />
        </>
      )}
      <p className="detail-page__back">
        <Link to="/activities" className="text-link">Back to all activities</Link>
      </p>
    </main>
  );
}

function ActivityDetail({ activity }) {
  const { canEdit } = useAuth();
  // What an editor changed here, on top of what the API sent: no reload, so the message after saving stays.
  const [changes, setChanges] = useState({});
  const summary = useMemo(() => ({ ...activity.summary, ...changes }), [activity.summary, changes]);
  const onFoot = isOnFoot(summary.sport);

  const stats = [
    ['Distance', summary.distanceM ? formatKilometres(summary.distanceM) : '–'],
    ['Time', formatDuration(summary.timerSeconds)],
    [onFoot ? 'Pace' : 'Speed', formatSpeed(summary.sport, summary.distanceM, summary.timerSeconds) ?? '–'],
    ['Heart rate', summary.avgHr ? `${summary.avgHr} bpm` : '–'],
    ['Max heart rate', activity.maxHr ? `${activity.maxHr} bpm` : '–'],
    ...(summary.isIndoor ? [] : [['Climb', summary.ascentM !== null ? `${summary.ascentM} m` : '–']])
  ];

  return (
    <article>
      <h1>{activityTitle(summary)}</h1>
      <p className="activity-page__when">
        {formatDate(summary.date)} · {dayPartName(summary.dayPart)} · {sportName(summary.sport, summary.subSport)}
        {summary.isIndoor && ' · indoors'}
        {canEdit && summary.isHidden && <span className="activity-flag">Hidden</span>}
        {canEdit && !summary.isHidden && !summary.isPublic && <span className="activity-flag">Not public</span>}
      </p>

      <dl className="stat-tiles">
        {stats.map(([label, value]) => (
          <div key={label} className="stat-tile">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {summary.distanceIsCorrected && (
        <p className="activity-page__note">The distance comes from Garmin Connect: the watch can't measure it on a treadmill.</p>
      )}

      <Measurements summary={activity.summary} />

      {activity.zones.length > 0 && (
        <section className="activity-section">
          <h2>Heart-rate zones</h2>
          <p className="activity-page__note">Zones by heart-rate reserve.</p>
          <ZoneBar zones={activity.zones} />
        </section>
      )}

      {activity.splits.length > 0 && <Splits activity={activity} />}
      {activity.bestEfforts.length > 0 && <BestEfforts efforts={activity.bestEfforts} />}

      {canEdit && <EditorTools summary={summary} onChanged={(saved) => setChanges((current) => ({ ...current, ...saved }))} />}
    </article>
  );
}

/** The map and the charts, which share one cursor. Loaded after the rest: they need the measurements. */
function Measurements({ summary }) {
  const { data: streams, status, reload } = useApiData(getActivityStreams, summary.id);
  const [hover, setHover] = useState(null);
  const data = useMemo(() => (streams ? buildSeries(streams, summary) : null), [streams, summary]);

  if (status !== 'success') {
    return <LoadMessage status={status === 'notfound' ? 'error' : status} what="measurements" onRetry={reload} />;
  }
  if (data.series.length === 0 && !summary.hasRoute) return null;

  const distance = summary.distanceM ? formatKilometres(summary.distanceM) : '';
  return (
    <>
      {summary.hasRoute && (
        <section className="activity-section">
          <h2>Route</h2>
          <RouteMap
            streams={streams}
            data={data}
            hover={hover}
            onHover={setHover}
            label={`Route map of the ${sportName(summary.sport, summary.subSport).toLowerCase()}${distance ? `, ${distance}` : ''}, drawn as a line without a background map.`}
          />
        </section>
      )}
      {data.series.length > 0 && (
        <section className="activity-section">
          <h2>Along the way</h2>
          <StreamCharts data={data} hover={hover} onHover={setHover} />
        </section>
      )}
    </>
  );
}

function Splits({ activity }) {
  const { summary, splits } = activity;
  const onFoot = isOnFoot(summary.sport);
  return (
    <section className="activity-section">
      <h2>Splits</h2>
      <div className="table-scroll">
        <table className="data-table splits-table">
          <thead>
            <tr>
              <th scope="col">Km</th>
              <th scope="col">Time</th>
              <th scope="col">{onFoot ? 'Pace' : 'Speed'}</th>
              <th scope="col">Heart rate</th>
              <th scope="col">Climb</th>
            </tr>
          </thead>
          <tbody>
            {splits.map((split) => (
              <tr key={split.index}>
                <th scope="row">{split.distanceM < 999 ? (split.distanceM / 1000).toFixed(2) : split.index}</th>
                <td>{formatDuration(split.seconds)}</td>
                <td>{formatSpeed(summary.sport, split.distanceM, split.seconds) ?? '–'}</td>
                <td>{split.avgHr ? `${split.avgHr} bpm` : '–'}</td>
                <td>{split.ascentM !== null ? `${Math.round(split.ascentM)} m` : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BestEfforts({ efforts }) {
  return (
    <section className="activity-section">
      <h2>Best efforts</h2>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Distance</th>
              <th scope="col">Time</th>
              <th scope="col">Pace</th>
              <th scope="col"><span className="is-visually-hidden">Record</span></th>
            </tr>
          </thead>
          <tbody>
            {efforts.map((effort) => (
              <tr key={effort.distanceM}>
                <th scope="row">{effortNames[effort.distanceM] ?? `${effort.distanceM} m`}</th>
                <td>{formatDuration(effort.seconds)}</td>
                <td>{formatPace(effort.seconds / (effort.distanceM / 1000))}</td>
                <td>{effort.isRecord && <span className="activity-flag activity-flag--record">My record</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Rename, hide or delete: only for an Editor or Admin. The API checks the role itself. */
function EditorTools({ summary, onChanged }) {
  const [title, setTitle] = useState(summary.title ?? '');
  const [message, setMessage] = useState({ text: '', isError: false });
  const [busy, setBusy] = useState(false);
  const goTo = useGoWithNotice();

  async function save(changes, done) {
    setBusy(true);
    setMessage({ text: '', isError: false });
    try {
      const saved = { title: title.trim() || null, isHidden: summary.isHidden, ...changes };
      await updateActivity(summary.id, saved);
      setMessage({ text: done, isError: false });
      onChanged(saved);
    } catch (error) {
      setMessage({ text: error.errors?.Title?.[0] ?? error.message, isError: true });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    await deleteActivity(summary.id);
    goTo('/activities', `"${activityTitle(summary)}" has been deleted.`);
  }

  return (
    <section className="activity-section activity-editor">
      <h2>Edit</h2>
      <form onSubmit={(event) => { event.preventDefault(); save({}, 'The title has been saved.'); }}>
        <FormField
          label="Own title"
          name="activity-title"
          hint={`Empty: "${activityTitle({ ...summary, title: null })}".`}
          value={title}
          maxLength={100}
          onChange={(event) => setTitle(event.target.value)}
        />
        <div className="actions">
          <button type="submit" className="button" disabled={busy}>Save title</button>
          <button
            type="button"
            className="button button--secondary"
            disabled={busy}
            onClick={() => save({ isHidden: !summary.isHidden },
              summary.isHidden ? 'The activity is on the public pages again.' : 'The activity is hidden from the public pages.')}
          >
            {summary.isHidden ? 'Show on the public pages' : 'Hide from the public pages'}
          </button>
          <ConfirmDelete what={`"${activityTitle(summary)}"`} onDelete={remove} />
        </div>
        <p className={`form-message${message.isError ? ' is-error' : ''}`} role={message.isError ? 'alert' : 'status'}>
          {message.text}
        </p>
      </form>
    </section>
  );
}
