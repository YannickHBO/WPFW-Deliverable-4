import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import RunningNav from '../activities/RunningNav.jsx';
import { createPlan } from '../api/plans.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { both, say, translate as t, useT } from '../language.js';

/** One line of a CSV file; a field in double quotes may hold commas ("" is a quote inside it). */
function splitCsvLine(line) {
  const fields = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      fields.push(field);
      field = '';
    } else field += char;
  }
  fields.push(field);
  return fields.map((value) => value.trim());
}

/**
 * The plan file: a first line with the column names (week, day, type, session, km_min, km_max, and optionally
 * block), then one line per day. The API checks the values; this only reads them.
 * @returns {{days?: object[], error?: {en: string, nl: string}}}
 */
function parsePlan(text) {
  const rows = text.split(/\r?\n/).filter((row) => row.trim());
  const header = splitCsvLine(rows.shift() ?? '').map((name) => name.toLowerCase());
  const column = (name) => header.indexOf(name);
  if (['week', 'day', 'type'].some((name) => column(name) < 0)) {
    return {
      error: both('The first line names the columns: week, day, type, session, km_min, km_max.',
        'De eerste regel noemt de kolommen: week, day, type, session, km_min, km_max.')
    };
  }

  const days = [];
  for (const [index, row] of rows.entries()) {
    const fields = splitCsvLine(row);
    const value = (name) => (column(name) >= 0 ? fields[column(name)] ?? '' : '');
    const km = (name) => (value(name) === '' ? null : Number(value(name)));
    const day = {
      week: value('week'),
      day: value('day'),
      type: value('type'),
      session: value('session') || null,
      kmMin: km('km_min'),
      kmMax: km('km_max'),
      block: value('block') || null
    };
    if (Number.isNaN(day.kmMin) || Number.isNaN(day.kmMax)) {
      return { error: both(`Line ${index + 2}: the distances are numbers in km.`, `Regel ${index + 2}: de afstanden zijn getallen in km.`) };
    }
    days.push(day);
  }
  return days.length > 0 ? { days } : { error: both('The file has no days.', 'Het bestand heeft geen dagen.') };
}

/** /training/new: a plan from its CSV file, laid on the calendar from a Monday. It starts unpublished. */
export default function NewTrainingPlanPage() {
  const t = useT();
  useDocumentTitle(t('New plan', 'Nieuw schema'));
  return (
    <main className="page-content form-page">
      <h1>{t('New plan', 'Nieuw schema')}</h1>
      <RunningNav />
      <EditorOnly>
        <NewPlanForm />
      </EditorOnly>
    </main>
  );
}

function NewPlanForm() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [file, setFile] = useState(null);
  const [state, setState] = useState({ busy: false, errors: [] });

  async function submit(event) {
    event.preventDefault();
    if (!file) {
      setState({ busy: false, errors: [both('Choose the plan file.', 'Kies het schemabestand.')] });
      return;
    }
    const { days, error } = parsePlan(await file.text());
    if (error) {
      setState({ busy: false, errors: [error] });
      return;
    }

    setState({ busy: true, errors: [] });
    try {
      const plan = await createPlan({ name: name.trim(), startDate, days });
      navigate(`/training?plan=${plan.id}`);
    } catch (apiError) {
      const messages = Object.values(apiError.errors ?? {}).flat();
      setState({ busy: false, errors: messages.length > 0 ? messages : [apiError.text ?? apiError.message] });
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="form-field">
        <label htmlFor="new-plan-name">{t('Name', 'Naam')}</label>
        <input id="new-plan-name" value={name} maxLength={100} required placeholder={t('Spring 2027', 'Voorjaar 2027')}
          onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="form-field">
        <label htmlFor="new-plan-start">{t('Start (a Monday)', 'Begin (een maandag)')}</label>
        <input id="new-plan-start" type="date" min="2020-01-06" step="7" value={startDate} required
          onChange={(event) => setStartDate(event.target.value)} />
      </div>
      <div className="form-field">
        <label htmlFor="new-plan-file">{t('Plan file (CSV)', 'Schemabestand (CSV)')}</label>
        <input id="new-plan-file" type="file" accept=".csv,text/csv" required
          onChange={(event) => setFile(event.target.files[0] ?? null)} />
      </div>
      <button type="submit" className="button" disabled={state.busy}>{state.busy ? t('Importing...', 'Importeren...') : t('Import', 'Importeren')}</button>
      {state.errors.length > 0 && (
        <div className="form-message is-error" role="alert">
          <ul>{state.errors.map((message) => say(message)).map((text) => <li key={text}>{text}</li>)}</ul>
        </div>
      )}
    </form>
  );
}
