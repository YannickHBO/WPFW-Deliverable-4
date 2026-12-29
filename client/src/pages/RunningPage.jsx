import { Link } from 'react-router-dom';
import RunningNav from '../activities/RunningNav.jsx';
import { FitnessChart, PaceChart } from '../activities/TrendCharts.jsx';
import { getRunningTrends } from '../api/running.js';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useT } from '../language.js';

/**
 * /running: the front page of the running project, for everyone. How my running developed, from all my runs: only
 * totals per week and per quarter, no routes or single runs. The demo, with made-up runs, is one click away.
 */
export default function RunningPage() {
  const t = useT();
  useDocumentTitle(t('Running', 'Hardlopen'));
  const { data, status, reload } = useApiData(getRunningTrends);

  return (
    <main className="page-content running-page">
      <h1>{t('Running', 'Hardlopen')}</h1>
      <RunningNav />
      <p className="page-intro">
        {t(
          'How my running developed, worked out from every run my watch recorded: only totals, no routes or single runs.',
          'Hoe mijn hardlopen zich ontwikkelde, berekend uit elk loopje dat mijn horloge opnam: alleen totalen, geen routes of losse loopjes.'
        )}
      </p>
      <p>
        <Link to="/training/demo/activities" className="button button--secondary">{t('Try the demo', 'Probeer de demo')}</Link>
      </p>

      <LoadMessage status={status} what="trends" whatNl="de trends" onRetry={reload} />
      {status === 'success' && data.weeks.length === 0 && (
        <p role="status">{t('No runs yet.', 'Nog geen loopjes.')}</p>
      )}
      {status === 'success' && data.weeks.length > 0 && (
        <>
          <section className="running-trend" aria-labelledby="fitness-title">
            <h2 id="fitness-title">{t('Fitness', 'Fitheid')}</h2>
            <p>
              {t(
                `Every point is my training load of the ${Math.round(data.fitnessDays / 7)} weeks before it: every run adds to it, hard minutes far more than easy ones, and it fades when I rest.`,
                `Elk punt is mijn trainingsbelasting van de ${Math.round(data.fitnessDays / 7)} weken ervoor: elk loopje telt mee, zware minuten veel meer dan rustige, en ze zakt weg als ik rust.`
              )}
            </p>
            <FitnessChart weeks={data.weeks} />
          </section>

          <section className="running-trend" aria-labelledby="pace-title">
            <h2 id="pace-title">{t(`Pace at ${data.referenceBpm} bpm`, `Tempo bij ${data.referenceBpm} bpm`)}</h2>
            <p>
              {t(
                `My pace on the treadmill at the same easy heart rate, per quarter. No wind, hills or GPS errors there, so faster means fitter.`,
                `Mijn tempo op de loopband bij dezelfde rustige hartslag, per kwartaal. Daar zijn geen wind, heuvels of gps-fouten, dus sneller betekent fitter.`
              )}
            </p>
            {data.quarters.length > 0
              ? <PaceChart quarters={data.quarters} referenceBpm={data.referenceBpm} />
              : <p role="status">{t('No easy treadmill runs yet.', 'Nog geen rustige loopjes op de loopband.')}</p>}
          </section>
        </>
      )}
    </main>
  );
}
