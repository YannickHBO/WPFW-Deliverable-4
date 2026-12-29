import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import RunningNav from '../activities/RunningNav.jsx';
import UploadLog, { explain } from '../activities/UploadLog.jsx';
import { uploadActivity } from '../api/activities.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { both, say, textIn, useT } from '../language.js';

/** /activities/upload: one or many FIT files, sent one at a time, with the result per file. */
export default function UploadActivitiesPage() {
  const t = useT();
  useDocumentTitle(t('Upload activities', 'Activiteiten uploaden'));
  return (
    <main className="page-content form-page activity-tools">
      <h1>{t('Upload activities', 'Activiteiten uploaden')}</h1>
      <RunningNav />
      <EditorOnly>
        <Uploader />
      </EditorOnly>
    </main>
  );
}

function Uploader() {
  const t = useT();
  const [files, setFiles] = useState([]);
  const [results, setResults] = useState([]); // { name, outcome, activity or text } per file, in the order sent
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState('');
  const stopRequested = useRef(false);

  async function start(event) {
    event.preventDefault();
    if (files.length === 0) {
      setMessage(both('Choose one or more FIT files first.', 'Kies eerst een of meer FIT-bestanden.'));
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
        stoppedBecause = both('Stopped. Choose the same files again to go on: the ones already stored are skipped.',
          'Gestopt. Kies dezelfde bestanden opnieuw om verder te gaan: wat al is opgeslagen, wordt overgeslagen.');
        break;
      }
      let result;
      try {
        result = { outcome: 'stored', activity: await uploadActivity(file) };
      } catch (error) {
        result = explain(error);
      }
      setResults((previous) => [...previous, { name: file.name, ...result }]);
      if (result.stop) {
        stoppedBecause = both(`Stopped: ${textIn(result.text, 'en')} Files already stored are skipped when you send them again.`,
          `Gestopt: ${textIn(result.text, 'nl')} Bestanden die al zijn opgeslagen, worden bij opnieuw versturen overgeslagen.`);
        break;
      }
    }

    setRunning(false);
    setMessage(stoppedBecause);
  }

  const count = (outcome) => results.filter((r) => r.outcome === outcome).length;
  const summary = t(
    `Done: ${count('stored')} stored, ${count('duplicate')} skipped (uploaded before), ${count('refused')} refused.`,
    `Klaar: ${count('stored')} opgeslagen, ${count('duplicate')} overgeslagen (al eerder geüpload), ${count('refused')} geweigerd.`
  );

  return (
    <>
      <p className="activity-tools__intro">
        {t('Choose one or more FIT files: in Garmin Connect, open an activity, choose Export Original and unzip the download. For the history, use the files that ',
          'Kies een of meer FIT-bestanden: open in Garmin Connect een activiteit, kies Export Original en pak de download uit. Gebruik voor de geschiedenis de bestanden die ')}
        <code>scripts/garmin-export.cs</code>
        {t(' copied out of the Garmin export. The server cuts the privacy zone out of every route before anything is stored.',
          ' uit de Garmin-export heeft gekopieerd. De server knipt de privacyzone uit elke route voordat er iets wordt opgeslagen.')}
      </p>

      <form className="form" onSubmit={start} noValidate>
        <div className="form-field">
          <label htmlFor="field-files">{t('FIT files', 'FIT-bestanden')}</label>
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
            {files.length === 0 ? t('Upload', 'Uploaden')
              : t(`Upload ${files.length} ${files.length === 1 ? 'file' : 'files'}`,
                `${files.length} ${files.length === 1 ? 'bestand' : 'bestanden'} uploaden`)}
          </button>
          {running && (
            <button type="button" className="button button--secondary" onClick={() => { stopRequested.current = true; }}>
              {t('Stop', 'Stoppen')}
            </button>
          )}
        </div>
        <p className="form-message is-error" role="alert">{say(message)}</p>
      </form>

      {(running || results.length > 0) && (
        <section className="upload-results" aria-labelledby="upload-results-title">
          <h2 id="upload-results-title" className="is-visually-hidden">{t('Results', 'Resultaten')}</h2>
          <UploadLog results={results} names={files.map((file) => file.name)} running={running} />
          {/* Announced once, at the end: a message per file would drown out everything else. */}
          <p role="status" className="upload-results__summary">{running ? '' : summary}</p>
          {!running && count('stored') > 0 && (
            <p>
              {t('Treadmill runs recorded with GPS on still need their real distance:', 'Loopbandloopjes die met gps aan zijn opgenomen, hebben nog hun echte afstand nodig:')}{' '}
              <Link to="/activities/corrections" className="text-link">{t('distance corrections', 'afstandscorrecties')}</Link>.
            </p>
          )}

        </section>
      )}
    </>
  );
}
