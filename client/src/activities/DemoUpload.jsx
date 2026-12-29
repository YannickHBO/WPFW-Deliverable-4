import { useState } from 'react';
import { useDemo } from './demoState.js';
import UploadLog, { explain } from './UploadLog.jsx';
import { uploadDemoSample } from '../api/demo.js';
import { errorText } from '../api/client.js';
import { both, say, textIn, useT } from '../language.js';

/**
 * On the demo's activities page, where the tour starts: the upload terminal with the demo's own files, like my own
 * Upload page. Each file goes through the real upload (FIT reading, privacy zone, duplicates) on the server, on top of
 * what was uploaded before. The new runs then appear in the list below and wait for their day on the calendar.
 */
export default function DemoUpload() {
  const t = useT();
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
        result = { outcome: 'stored', activity: uploaded };
      } catch (error) {
        result = explain(error);
      }
      setResults((previous) => [...previous, { name, ...result }]);
      if (result.stop) {
        setMessage(both(`Stopped: ${textIn(result.text, 'en')}`, `Gestopt: ${textIn(result.text, 'nl')}`));
        break;
      }
    }
    if (uploads !== latest.current.uploads) {
      await commit((current) => ({ ...current, uploads })).catch((error) => setMessage(errorText(error)));
    }
    setRunning(false);
    mark('upload');
  }

  const count = (outcome) => results.filter((result) => result.outcome === outcome).length;

  return (
    <section className="demo-upload" aria-label={t('Sample files', 'Voorbeeldbestanden')}>
      <button type="button" className={`button${done.has('upload') ? '' : ' is-hinted'}`} disabled={running}
        onClick={uploadAll}>
        {t(`Upload ${samples.length} files`, `Upload ${samples.length} bestanden`)}
      </button>
      {(running || results.length > 0) && (
        <>
          <UploadLog results={results} names={samples} running={running} />
          <p role="status" className="is-visually-hidden">
            {running ? '' : t(
              `Done: ${count('stored')} stored, ${count('duplicate')} skipped, ${count('refused')} refused.`,
              `Klaar: ${count('stored')} opgeslagen, ${count('duplicate')} overgeslagen, ${count('refused')} geweigerd.`
            )}
          </p>
        </>
      )}
      {message && <p className="form-message is-error" role="alert">{say(message)}</p>}
    </section>
  );
}
