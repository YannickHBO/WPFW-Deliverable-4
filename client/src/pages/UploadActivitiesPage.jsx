import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDistance, sportName } from '../activities/activityFormat.js';
import { uploadActivity } from '../api/activities.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { formatDate } from '../format.js';

/** /activities/upload: one or many FIT files, sent one at a time, with the result per file. */
export default function UploadActivitiesPage() {
  useDocumentTitle('Upload activities');
  return (
    <main className="page-content form-page activity-tools">
      <h1>Upload activities</h1>
      <EditorOnly>
        <Uploader />
      </EditorOnly>
    </main>
  );
}

/** What one answer of the API means. `stop`: the files after it would fail for the same reason. */
function explain(error) {
  switch (error.status) {
    case 409:
      return { outcome: 'duplicate', text: 'Uploaded before' };
    case 400:
    case 413:
      return { outcome: 'refused', text: error.title ?? error.message };
    case 429:
    case 503:
      return { outcome: 'refused', text: error.title ?? error.message, stop: true };
    default: // 0 (no connection), 401, 403
      return { outcome: 'refused', text: error.message, stop: true };
  }
}

function describe(activity) {
  const parts = [`${sportName(activity.sport, activity.subSport)} on ${formatDate(activity.startTime)}`];
  if (activity.isIndoor) parts.push('indoors, without positions');
  else {
    parts.push(formatDistance(activity.distanceM));
    if (!activity.hasRoute) parts.push('no route left after the privacy zone');
  }
  return parts.join(', ');
}

const outcomeLabels = { stored: 'Stored', duplicate: 'Skipped', refused: 'Refused' };

function Uploader() {
  const [files, setFiles] = useState([]);
  const [results, setResults] = useState([]); // { name, outcome, text } per file, in the order sent
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  const stopRequested = useRef(false);

  async function start(event) {
    event.preventDefault();
    if (files.length === 0) {
      setMessage('Choose one or more FIT files first.');
      return;
    }

    setMessage('');
    setResults([]);
    setRunning(true);
    stopRequested.current = false;
    let stoppedBecause = '';

    // One at a time: the server reads every file in full, and the results arrive in order.
    for (const file of files) {
      if (stopRequested.current) {
        stoppedBecause = 'Stopped. Choose the same files again to go on: the ones already stored are skipped.';
        break;
      }
      let result;
      try {
        result = { outcome: 'stored', text: describe(await uploadActivity(file)) };
      } catch (error) {
        result = explain(error);
      }
      setResults((previous) => [...previous, { name: file.name, ...result }]);
      if (result.stop) {
        stoppedBecause = `Stopped: ${result.text} Files already stored are skipped when you send them again.`;
        break;
      }
    }

    setRunning(false);
    setMessage(stoppedBecause);
  }

  const count = (outcome) => results.filter((r) => r.outcome === outcome).length;
  const summary = `${count('stored')} stored, ${count('duplicate')} skipped (uploaded before), ${count('refused')} refused.`;

  return (
    <>
      <p className="activity-tools__intro">
        Choose one or more FIT files: in Garmin Connect, open an activity, choose Export Original and unzip the download.
        For the history, use the files that <code>scripts/garmin-export.cs</code> copied out of the Garmin export. The
        server cuts the privacy zone out of every route before anything is stored.
      </p>

      <form className="form" onSubmit={start} noValidate>
        <div className="form-field">
          <label htmlFor="field-files">FIT files</label>
          <input
            id="field-files"
            type="file"
            accept=".fit"
            multiple
            disabled={running}
            onChange={(event) => setFiles([...event.target.files])}
          />
        </div>
        <div className="actions">
          <button type="submit" className="button" disabled={running}>
            Upload {files.length > 0 && `${files.length} ${files.length === 1 ? 'file' : 'files'}`}
          </button>
          {running && (
            <button type="button" className="button button--secondary" onClick={() => { stopRequested.current = true; }}>
              Stop
            </button>
          )}
        </div>
        <p className="form-message is-error" role="alert">{message}</p>
      </form>

      {(running || results.length > 0) && (
        <section className="upload-results" aria-labelledby="upload-results-title">
          <h2 id="upload-results-title">Results</h2>
          <label className="upload-results__progress">
            {running ? `Uploading ${results.length + 1} of ${files.length}...` : `Done: ${results.length} of ${files.length}.`}
            <progress value={results.length} max={files.length} />
          </label>
          {/* Announced once, at the end: a message per file would drown out everything else. */}
          <p role="status">{running ? '' : summary}</p>
          {!running && count('stored') > 0 && (
            <p>
              Treadmill runs recorded with GPS on still need their real distance:{' '}
              <Link to="/activities/corrections" className="text-link">distance corrections</Link>.
            </p>
          )}

          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">File</th>
                  <th scope="col">Result</th>
                </tr>
              </thead>
              <tbody>
                {results.map((result, index) => (
                  <tr key={index} className={`upload-results__row is-${result.outcome}`}>
                    <td>{result.name}</td>
                    <td>
                      <strong>{outcomeLabels[result.outcome]}</strong>: {result.text}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
