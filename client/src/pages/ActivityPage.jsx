import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  activityTitle, dayPartName, formatDuration, formatKilometres, formatPace, formatSpeed, isOnFoot, runTypeName,
  runTypes, sportName
} from '../activities/activityFormat.js';
import PublishSwitch from '../activities/PublishSwitch.jsx';
import RouteMap from '../activities/RouteMap.jsx';
import RunGrade from '../activities/RunGrade.jsx';
import StreamCharts from '../activities/StreamCharts.jsx';
import { buildSeries } from '../activities/streamSeries.js';
import { useDataSource } from '../activities/dataSource.js';
import ZoneBar from '../activities/ZoneBar.jsx';
import DemoTour from '../activities/DemoTour.jsx';
// Editing is only for the real runs (never in the demo), so after a change these read back from the API itself.
import { deleteActivity, getActivity, setPurpose, updateActivity } from '../api/activities.js';
import { useAuth } from '../auth/AuthContext.jsx';
import ConfirmDelete from '../components/ConfirmDelete.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { formatDate, formatDecimal, formatWeekday } from '../format.js';
import { errorText } from '../api/client.js';
import { both, say, translate as t, useLanguage } from '../language.js';

const effortNames = {
  400: ['400 m', '400 m'], 1000: ['1 km', '1 km'], 1609: ['1 mile', '1 mijl'], 5000: ['5 km', '5 km'], 10000: ['10 km', '10 km'],
  21097: ['Half marathon', 'Halve marathon'], 42195: ['Marathon', 'Marathon']
};

/** /activities/:activityId: one activity with its route, charts, zones, splits and best efforts. */
export default function ActivityPage() {
  useLanguage();
  const { activityId } = useParams();
  const { demo, paths, getActivity } = useDataSource();
  const { data: activity, status, reload } = useApiData(getActivity, activityId);
  useDocumentTitle(status === 'success' ? activityTitle(activity.summary) : t('Activity', 'Activiteit'));

  return (
    <main className="page-content detail-page activity-page">
      {demo && <DemoTour />}
      {status === 'success' ? (
        <ActivityDetail activity={activity} />
      ) : (
        <>
          <h1>{t('Activity', 'Activiteit')}</h1>
          <LoadMessage status={status} what="activity" whatNl="de activiteit" onRetry={reload} />
        </>
      )}
      <p className="detail-page__back">
        <Link to={paths.activities} className="text-link">{t('Back to all activities', 'Terug naar alle activiteiten')}</Link>
      </p>
    </main>
  );
}

/** One activity inside another page (the training calendar's panel): no back link, no link to the plan. */
export function ActivityView({ activityId }) {
  useLanguage();
  const { data: activity, status, reload } = useApiData(useDataSource().getActivity, activityId);
  if (status === 'success') return <ActivityDetail activity={activity} inPlan />;
  return <LoadMessage status={status} what="activity" whatNl="de activiteit" onRetry={reload} />;
}

function ActivityDetail({ activity, inPlan = false }) {
  // The demo's runs are made up: nothing there edits a real activity.
  const { demo, paths } = useDataSource();
  const canEdit = useAuth().canEdit && !demo;
  // What an editor changed here, on top of what the API sent: no reload, so the message after saving stays.
  const [changes, setChanges] = useState({});
  const summary = useMemo(() => ({ ...activity.summary, ...changes }), [activity.summary, changes]);
  // The API grades: after a new purpose, the page asks again and keeps the new grade here.
  const [grade, setGrade] = useState(activity.grade);
  const change = (saved) => setChanges((current) => ({ ...current, ...saved }));
  const onFoot = isOnFoot(summary.sport);

  const stats = [
    [t('Distance', 'Afstand'), summary.distanceM ? formatKilometres(summary.distanceM) : '–'],
    [t('Time', 'Tijd'), formatDuration(summary.timerSeconds)],
    [onFoot ? t('Pace', 'Tempo') : t('Speed', 'Snelheid'), formatSpeed(summary.sport, summary.distanceM, summary.timerSeconds) ?? '–'],
    [t('Heart rate', 'Hartslag'), summary.avgHr ? `${summary.avgHr} bpm` : '–'],
    [t('Max heart rate', 'Max. hartslag'), activity.maxHr ? `${activity.maxHr} bpm` : '–'],
    ...(summary.isIndoor ? [] : [[t('Climb', 'Stijging'), summary.ascentM !== null ? `${summary.ascentM} m` : '–']])
  ];

  return (
    <article>
      <h1>{activityTitle(summary)}</h1>
      <p className="activity-page__when">
        {formatDate(summary.date)} · {dayPartName(summary.dayPart)} · {sportName(summary.sport, summary.subSport)}
        {summary.isIndoor && t(' · indoors', ' · binnen')}
        {canEdit && summary.isPublished && !summary.isPublic && <span className="activity-flag">{t('Not public', 'Niet openbaar')}</span>}
      </p>
      {canEdit && (
        <PublishSwitch
          checked={summary.isPublished}
          onToggle={async (isPublished) => {
            await updateActivity(summary.id, { title: summary.title, isPublished });
            // The API decides what is public (published and a public sport), so the page asks instead of guessing.
            const fresh = await getActivity(undefined, summary.id);
            change({ isPublished: fresh.summary.isPublished, isPublic: fresh.summary.isPublic });
          }}
        />
      )}

      <dl className="stat-tiles">
        {stats.map(([label, value]) => (
          <div key={label} className="stat-tile">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {summary.distanceIsCorrected && (
        <p className="activity-page__note">
          {t('The distance comes from Garmin Connect: the watch can\'t measure it on a treadmill.',
            'De afstand komt uit Garmin Connect: op een loopband kan het horloge die niet meten.')}
        </p>
      )}

      {grade && (
        <RunGrade
          purpose={summary.purpose}
          isEstimated={summary.purposeIsEstimated}
          grade={grade}
          control={canEdit && !activity.plan && <PurposeSelect summary={summary} onChanged={change} onGraded={setGrade} />}
          plan={activity.plan && !inPlan && (paths.plan(activity.plan.planId)
            ? (
              <Link to={paths.plan(activity.plan.planId)} className="activity-flag activity-flag--link">
                {planDay(activity.plan)}
              </Link>
            )
            : <span className="activity-flag">{planDay(activity.plan)}</span>
          )}
        />
      )}

      <Measurements summary={activity.summary} />

      {activity.zones.length > 0 && (
        <section className="activity-section">
          <h2>{t('Heart-rate zones', 'Hartslagzones')}</h2>
          <p className="activity-page__note">{t('Zones by heart-rate reserve.', 'Zones op basis van de hartslagreserve.')}</p>
          <ZoneBar zones={activity.zones} />
        </section>
      )}

      {activity.splits.length > 0 && <Splits activity={activity} />}
      {activity.bestEfforts.length > 0 && <BestEfforts efforts={activity.bestEfforts} />}

      {canEdit && <EditorTools summary={summary} onChanged={change} />}
    </article>
  );
}

/** The map and the charts, which share one cursor. Loaded after the rest: they need the measurements. */
/** The plan day a run is on: "Week 2, Tue" or "Race week, Sun" ("Week 2, di", "Raceweek, zo"). */
function planDay(plan) {
  return `${plan.week === 0 ? t('Race week', 'Raceweek') : `Week ${plan.week}`}, ${formatWeekday(plan.date)}`;
}

function Measurements({ summary }) {
  const { data: streams, status, reload } = useApiData(useDataSource().getActivityStreams, summary.id);
  const [hover, setHover] = useState(null);
  // The series carry their labels, in the language of the page.
  const language = useLanguage();
  const data = useMemo(() => (streams ? buildSeries(streams, summary) : null), [streams, summary, language]);

  if (status !== 'success') {
    return <LoadMessage status={status === 'notfound' ? 'error' : status} what="measurements" whatNl="de metingen" onRetry={reload} />;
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
            label={t(
              `Route map of the ${sportName(summary.sport, summary.subSport).toLowerCase()}${distance ? `, ${distance}` : ''}, drawn as a line without a background map.`,
              `Routekaart van de ${sportName(summary.sport, summary.subSport).toLowerCase()}${distance ? `, ${distance}` : ''}, getekend als lijn zonder achtergrondkaart.`
            )}
          />
        </section>
      )}
      {data.series.length > 0 && (
        <section className="activity-section">
          <h2>{t('Along the way', 'Onderweg')}</h2>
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
      <h2>{t('Splits', 'Tussentijden')}</h2>
      <div className="table-scroll">
        <table className="data-table splits-table">
          <thead>
            <tr>
              <th scope="col">Km</th>
              <th scope="col">{t('Time', 'Tijd')}</th>
              <th scope="col">{onFoot ? t('Pace', 'Tempo') : t('Speed', 'Snelheid')}</th>
              <th scope="col">{t('Heart rate', 'Hartslag')}</th>
              <th scope="col">{t('Climb', 'Stijging')}</th>
            </tr>
          </thead>
          <tbody>
            {splits.map((split) => (
              <tr key={split.index}>
                <th scope="row">{split.distanceM < 999 ? formatDecimal(split.distanceM / 1000, 2) : split.index}</th>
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
      <h2>{t('Best efforts', 'Snelste tijden')}</h2>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">{t('Distance', 'Afstand')}</th>
              <th scope="col">{t('Time', 'Tijd')}</th>
              <th scope="col">{t('Pace', 'Tempo')}</th>
              <th scope="col"><span className="is-visually-hidden">Record</span></th>
            </tr>
          </thead>
          <tbody>
            {efforts.map((effort) => (
              <tr key={effort.distanceM}>
                <th scope="row">{effortNames[effort.distanceM] ? t(...effortNames[effort.distanceM]) : `${effort.distanceM} m`}</th>
                <td>{formatDuration(effort.seconds)}</td>
                <td>{formatPace(effort.seconds / (effort.distanceM / 1000))}</td>
                <td>{effort.isRecord && <span className="activity-flag activity-flag--record">{t('My record', 'Mijn record')}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** For an editor: the run type in place of its name. Saves on change; the API grades again. */
function PurposeSelect({ summary, onChanged, onGraded }) {
  const [state, setState] = useState({ busy: false, error: '', saved: false });

  async function choose(event) {
    setState({ busy: true, error: '', saved: false });
    try {
      await setPurpose(summary.id, event.target.value || null);
      const fresh = await getActivity(undefined, summary.id);
      onChanged({ purpose: fresh.summary.purpose, purposeIsEstimated: fresh.summary.purposeIsEstimated });
      onGraded(fresh.grade);
      setState({ busy: false, error: '', saved: true });
    } catch (error) {
      setState({ busy: false, error: errorText(error), saved: false });
    }
  }

  return (
    <>
      <label htmlFor="activity-purpose" className="is-visually-hidden">{t('Purpose', 'Soort loop')}</label>
      <select
        id="activity-purpose"
        className="purpose-select"
        value={summary.purposeIsEstimated ? '' : summary.purpose}
        onChange={choose}
        disabled={state.busy}
      >
        <option value="">{summary.purposeIsEstimated ? `${runTypeName(summary.purpose)} (${t('estimate', 'schatting')})` : t('Estimate', 'Schatting')}</option>
        {runTypes().map(([code, name]) => <option key={code} value={code}>{name}</option>)}
      </select>
      <span className="is-visually-hidden" role="status">{state.saved ? t('Saved.', 'Opgeslagen.') : ''}</span>
      {state.error && <span className="form-message is-error" role="alert">{say(state.error)}</span>}
    </>
  );
}

/** Rename or delete: only for an Editor or Admin. The API checks the role itself. */
function EditorTools({ summary, onChanged }) {
  const [title, setTitle] = useState(summary.title ?? '');
  const [state, setState] = useState({ busy: false, error: '', saved: false });
  const goTo = useGoWithNotice();
  const unchanged = (title.trim() || null) === summary.title;

  async function saveTitle(event) {
    event.preventDefault();
    setState({ busy: true, error: '', saved: false });
    try {
      const saved = { title: title.trim() || null, isPublished: summary.isPublished };
      await updateActivity(summary.id, saved);
      onChanged(saved);
      setState({ busy: false, error: '', saved: true });
    } catch (error) {
      setState({ busy: false, error: error.errors?.Title?.[0] ?? error.text ?? error.message, saved: false });
    }
  }

  async function remove() {
    await deleteActivity(summary.id);
    goTo('/activities', both(`"${activityTitle(summary)}" has been deleted.`, `"${activityTitle(summary)}" is verwijderd.`));
  }

  return (
    <section className="activity-section activity-editor">
      <h2>{t('Edit', 'Bewerken')}</h2>
      <form className="form-field activity-editor__title" onSubmit={saveTitle}>
        <label htmlFor="activity-title">{t('Title', 'Titel')}</label>
        <div className="activity-editor__row">
          <input
            id="activity-title"
            value={title}
            placeholder={activityTitle({ ...summary, title: null })}
            maxLength={100}
            aria-invalid={Boolean(state.error)}
            onChange={(event) => { setTitle(event.target.value); setState({ busy: false, error: '', saved: false }); }}
          />
          <button type="submit" className="button" disabled={state.busy || unchanged}>{t('Save', 'Opslaan')}</button>
        </div>
        <p className={`form-message${state.error ? ' is-error' : ''}`} role={state.error ? 'alert' : 'status'}>
          {say(state.error) || (state.saved ? t('Saved.', 'Opgeslagen.') : '')}
        </p>
      </form>
      <ConfirmDelete what={`"${activityTitle(summary)}"`} onDelete={remove} />
    </section>
  );
}
