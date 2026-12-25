import { useState } from 'react';
import DemoTour from '../activities/DemoTour.jsx';
import { useDemo } from '../activities/demoState.js';
import RunningNav from '../activities/RunningNav.jsx';
import UploadLog, { describe, explain } from '../activities/UploadLog.jsx';
import { uploadDemoSample } from '../api/demo.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

/**
 * /training/demo/upload: the upload terminal with the demo's own files, like my own Upload page. Each file goes
 * through the real upload (FIT reading, privacy zone, duplicates) on the server, on top of what was uploaded before.
 * The new runs then wait for their day on the calendar.
 */
export default function DemoUploadPage() {
  useDocumentTitle('Upload demo');
  const { start, latest, commit, done, mark } = useDemo();
  const samples = start.samples;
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
    mark('upload');
  }

  const count = (outcome) => results.filter((result) => result.outcome === outcome).length;

  return (
    <main className="page-content training-page">
      <h1>Upload</h1>
      <RunningNav />
      <DemoTour />
      <section className="demo-upload" aria-label="Sample files">
        <button type="button" className={`button${done.has('upload') ? '' : ' is-hinted'}`} disabled={running}
          onClick={uploadAll}>
          Upload {samples.length} files
        </button>
        {(running || results.length > 0) && (
          <>
            <UploadLog results={results} names={samples} running={running} />
            <p role="status" className="is-visually-hidden">
              {running ? '' : `Done: ${count('stored')} stored, ${count('duplicate')} skipped, ${count('refused')} refused.`}
            </p>
          </>
        )}
        {message && <p className="form-message is-error" role="alert">{message}</p>}
      </section>
    </main>
  );
}
