import { useState } from 'react';
import RunningNav from '../activities/RunningNav.jsx';
import { deleteHeartRate, getHeartRate, setHeartRate } from '../api/heartRate.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { formatDate } from '../format.js';
import { say, translate as t, useT } from '../language.js';

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/**
 * /activities/heart-rate: my resting and maximum heart rate, changed from a date on. Fitness lowers the resting heart
 * rate, and a test can show another maximum; the zones, bands and grades of every run use the values of its date.
 */
export default function HeartRatePage() {
  const t = useT();
  useDocumentTitle(t('Heart rate', 'Hartslag'));
  return (
    <main className="page-content form-page activity-tools">
      <h1>{t('Heart rate', 'Hartslag')}</h1>
      <RunningNav />
      <EditorOnly>
        <HeartRateSettings />
      </EditorOnly>
    </main>
  );
}

function HeartRateSettings() {
  const { data, status, reload } = useApiData(getHeartRate);
  const [error, setError] = useState('');
  if (status !== 'success') return <LoadMessage status={status} what="heart rate" whatNl="de hartslag" onRetry={reload} />;

  async function remove(from) {
    setError('');
    try {
      await deleteHeartRate(from);
    } catch (failure) {
      setError(failure.text ?? failure.message);
    }
    reload();
  }

  return (
    <section aria-label={t('Heart rate from a date on', 'Hartslag vanaf een datum')}>
      <div className="table-scroll">
        <table className="data-table heart-rate-table">
          <thead>
            <tr>
              <th scope="col">{t('From', 'Vanaf')}</th>
              <th scope="col">{t('Rest', 'Rust')}</th>
              <th scope="col">Max</th>
              <th scope="col"><span className="is-visually-hidden">{t('Delete', 'Verwijderen')}</span></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{t('Start', 'Begin')}</td>
              <td>{data.defaultRestBpm}</td>
              <td>{data.defaultMaxBpm}</td>
              <td />
            </tr>
            {data.periods.map((period) => (
              <tr key={period.from}>
                <td>{formatDate(period.from)}</td>
                <td>{period.restBpm}</td>
                <td>{period.maxBpm}</td>
                <td>
                  <button type="button" className="button button--secondary" onClick={() => remove(period.from)}
                    aria-label={t(`Delete the values from ${formatDate(period.from)}`, `De waarden vanaf ${formatDate(period.from)} verwijderen`)}>
                    {t('Delete', 'Verwijderen')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && <p className="form-message is-error" role="alert">{say(error)}</p>}
      <PeriodForm current={data.periods.at(-1) ?? { restBpm: data.defaultRestBpm, maxBpm: data.defaultMaxBpm }} onSaved={reload} />
    </section>
  );
}

/** New values from a date on, filled in with today and the latest values. */
function PeriodForm({ current, onSaved }) {
  const [from, setFrom] = useState(todayIso);
  const [rest, setRest] = useState(String(current.restBpm));
  const [max, setMax] = useState(String(current.maxBpm));
  const [state, setState] = useState({ busy: false, error: '' });

  async function save(event) {
    event.preventDefault();
    setState({ busy: true, error: '' });
    try {
      await setHeartRate(from, Number(rest), Number(max));
      setState({ busy: false, error: '' });
      onSaved();
    } catch (failure) {
      const messages = Object.values(failure.errors ?? {}).flat();
      setState({ busy: false, error: messages[0] ?? failure.text ?? failure.message });
    }
  }

  return (
    <form className="heart-rate-form" onSubmit={save}>
      <div className="form-field">
        <label htmlFor="hr-from">{t('From', 'Vanaf')}</label>
        <input id="hr-from" type="date" max="9999-12-31" value={from} required onChange={(event) => setFrom(event.target.value)} />
      </div>
      <div className="form-field">
        <label htmlFor="hr-rest">{t('Rest', 'Rust')}</label>
        <input id="hr-rest" type="number" inputMode="numeric" min="30" max="100" value={rest} required
          onChange={(event) => setRest(event.target.value)} />
      </div>
      <div className="form-field">
        <label htmlFor="hr-max">Max</label>
        <input id="hr-max" type="number" inputMode="numeric" min="140" max="230" value={max} required
          onChange={(event) => setMax(event.target.value)} />
      </div>
      <button type="submit" className="button" disabled={state.busy}>{t('Save', 'Opslaan')}</button>
      {state.error && <p className="form-message is-error" role="alert">{say(state.error)}</p>}
    </form>
  );
}
