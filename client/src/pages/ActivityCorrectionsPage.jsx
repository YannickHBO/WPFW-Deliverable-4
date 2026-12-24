import { useState } from 'react';
import { formatDistance, formatDuration } from '../activities/activityFormat.js';
import RunningNav from '../activities/RunningNav.jsx';
import { applyCorrections, getCorrectionCandidates, setCorrectedDistance } from '../api/activities.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { formatDate, formatTime } from '../format.js';

const maxKm = 200; // ActivityRules.MaxCorrectedDistanceM in the API

/**
 * /activities/corrections: the real distance of treadmill runs I recorded as normal runs with GPS on. The watch only
 * measured a few hundred metres for those. First the corrections file, then by hand for what is left.
 */
export default function ActivityCorrectionsPage() {
  useDocumentTitle('Distance corrections');
  return (
    <main className="page-content form-page activity-tools">
      <h1>Distance corrections</h1>
      <RunningNav />
      <EditorOnly>
        <Corrections />
      </EditorOnly>
    </main>
  );
}

function Corrections() {
  const candidates = useApiData(getCorrectionCandidates);
  return (
    <>
      <CorrectionsFile onApplied={candidates.reload} />
      <section aria-labelledby="by-hand-title">
        <h2 id="by-hand-title">Runs without a real distance</h2>
        <p>
          Treadmill runs recorded with GPS on, newest first. Until they have a distance, they count for their time but
          not for their distance.
        </p>
        <LoadMessage status={candidates.status} what="runs without a real distance" onRetry={candidates.reload} />
        {candidates.status === 'success' && <CandidateTable runs={candidates.data} onSaved={candidates.reload} />}
      </section>
    </>
  );
}

/**
 * "start_time_utc,distance_km" and one line per run, as scripts/garmin-export.cs writes it.
 * @returns {{lines?: {startTime:string, distanceM:number}[], error?: string}}
 */
function parseCorrections(text) {
  const rows = text.split(/\r?\n/).map((row) => row.trim()).filter(Boolean);
  if (rows[0]?.startsWith('start_time')) rows.shift();
  if (rows.length === 0) return { error: 'The file has no lines with a start time and a distance.' };

  const lines = [];
  for (const [index, row] of rows.entries()) {
    const [startTime, km] = row.split(',');
    const distance = Number(km);
    if (Number.isNaN(Date.parse(startTime)) || !(distance > 0 && distance <= maxKm)) {
      return { error: `Line ${index + 2} is not a start time and a distance in km: "${row}".` };
    }
    lines.push({ startTime, distanceM: Math.round(distance * 1000) });
  }
  return { lines };
}

function CorrectionsFile({ onApplied }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function apply(event) {
    event.preventDefault();
    setError('');
    setResult(null);
    if (!file) {
      setError('Choose corrections.csv first.');
      return;
    }

    const { lines, error: parseError } = parseCorrections(await file.text());
    if (parseError) {
      setError(parseError);
      return;
    }

    setBusy(true);
    try {
      setResult(await applyCorrections(lines));
      onApplied();
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setBusy(false);
    }
  }

  const times = (list) => list.map((time) => `${formatDate(time)} ${formatTime(time)} UTC`).join('; ');

  return (
    <section aria-labelledby="file-title">
      <h2 id="file-title">Corrections file</h2>
      <p>
        <code>scripts/garmin-export.cs</code> writes <code>corrections.csv</code> next to the activity files: the
        distances I entered in Garmin Connect. Upload the activities first, then this file.
      </p>
      <form className="form" onSubmit={apply} noValidate>
        <div className="form-field">
          <label htmlFor="field-corrections">corrections.csv</label>
          <input id="field-corrections" type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files[0] ?? null)} />
        </div>
        <button type="submit" className="button" disabled={busy}>
          {busy ? 'Applying...' : 'Apply'}
        </button>
        <p className="form-message is-error" role="alert">{error}</p>
      </form>
      <div role="status">
        {result && (
          <>
            <p>
              <strong>{result.applied}</strong> {result.applied === 1 ? 'run' : 'runs'} got their distance.
            </p>
            {result.notFound.length > 0 && (
              <p>No activity found for {result.notFound.length}: {times(result.notFound)}. Upload those first.</p>
            )}
            {result.notIndoor.length > 0 && (
              <p>Not indoors, so their own distance stays: {times(result.notIndoor)}.</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function CandidateTable({ runs, onSaved }) {
  return (
    <div className="table-scroll">
      <table className="data-table corrections-table">
        <thead>
          <tr>
            <th scope="col">Started</th>
            <th scope="col">Time</th>
            <th scope="col">Avg. heart rate</th>
            <th scope="col">Watch</th>
            <th scope="col">Real distance</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <CandidateRow key={run.id} run={run} onSaved={onSaved} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CandidateRow({ run, onSaved }) {
  const [km, setKm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const started = `${formatDate(run.localStartTime)} ${formatTime(run.localStartTime)}`;
  const id = `km-${run.id}`;

  async function save(event) {
    event.preventDefault();
    const distance = Number(km.replace(',', '.'));
    if (!(distance > 0 && distance <= maxKm)) {
      setError(`A distance between 0 and ${maxKm} km.`);
      return;
    }
    setError('');
    setBusy(true);
    try {
      await setCorrectedDistance(run.id, Math.round(distance * 1000));
      onSaved();
    } catch (apiError) {
      setError(apiError.message);
      setBusy(false);
    }
  }

  return (
    <tr>
      <td>{started}</td>
      <td>{formatDuration(run.timerSeconds)}</td>
      <td>{run.avgHr ?? '–'}</td>
      <td>{formatDistance(run.distanceM)}</td>
      <td>
        <form className="correction-form" onSubmit={save} noValidate>
          <div className="correction-form__row">
            <label htmlFor={id} className="is-visually-hidden">Real distance of the run of {started}, in km</label>
            <input
              id={id}
              inputMode="decimal"
              value={km}
              onChange={(event) => setKm(event.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={`${id}-error`}
            />
            <span aria-hidden="true">km</span>
            <button type="submit" className="button button--secondary" disabled={busy}>Save</button>
          </div>
          <p className="form-error" id={`${id}-error`} hidden={!error}>{error}</p>
        </form>
      </td>
    </tr>
  );
}
