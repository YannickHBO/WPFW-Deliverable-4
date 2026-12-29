import RunningNav from '../activities/RunningNav.jsx';
import { FitnessChart, PaceChart } from '../activities/TrendCharts.jsx';
import { getRunningTrends } from '../api/running.js';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useT } from '../language.js';

/** The works the charts rest on, numbered in the order the text cites them. Titles stay in their own language. */
const SOURCES = [
  <>Banister, E. W., Calvert, T. W., Savage, M. V., &amp; Bach, T. (1975). A systems model of training for athletic performance. <i>Australian Journal of Sports Medicine</i>, 7, 57–61.</>,
  <>Morton, R. H., Fitz-Clarke, J. R., &amp; Banister, E. W. (1990). Modeling human performance in running. <i>Journal of Applied Physiology</i>, 69(3), 1171–1177.</>,
  <>Banister, E. W. (1991). Modeling elite athletic performance. In J. D. MacDougall, H. A. Wenger, &amp; H. J. Green (Eds.), <i>Physiological Testing of the High-Performance Athlete</i> (2nd ed., pp. 403–424). Human Kinetics.</>,
  <>Allen, H., &amp; Coggan, A. (2010). <i>Training and Racing with a Power Meter</i> (2nd ed.). VeloPress.</>,
  <>Karvonen, M. J., Kentala, E., &amp; Mustala, O. (1957). The effects of training on heart rate: a longitudinal study. <i>Annales Medicinae Experimentalis et Biologiae Fenniae</i>, 35(3), 307–315.</>,
  <>Swain, D. P., &amp; Leutholtz, B. C. (1997). Heart rate reserve is equivalent to %VO2 reserve, not to %VO2max. <i>Medicine &amp; Science in Sports &amp; Exercise</i>, 29(3), 410–414.</>,
];

/** A citation in the text, [2, 3], each number a link to its source at the bottom of the page. */
function Cite({ sources }) {
  return (
    <>
      [{sources.map((n, i) => (
        <span key={n}>{i > 0 && ', '}<a href={`#source-${n}`}>{n}</a></span>
      ))}]
    </>
  );
}

/**
 * /running: the front page of the running project, for everyone. How my running developed, from all my runs: only
 * totals per week and per quarter, no routes or single runs. The demo, with made-up runs, is a tab of the navigation.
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

      <LoadMessage status={status} what="trends" whatNl="de trends" onRetry={reload} />
      {status === 'success' && data.weeks.length === 0 && (
        <p role="status">{t('No runs yet.', 'Nog geen loopjes.')}</p>
      )}
      {status === 'success' && data.weeks.length > 0 && (
        <>
          <section className="running-trend" aria-labelledby="fitness-title">
            <h2 id="fitness-title">{t('Chronic training load (CTL)', 'Chronische trainingsbelasting (CTL)')}</h2>
            <p>
              {t(
                <>My training impulse (TRIMP) per day, from heart rate and duration <Cite sources={[2, 3]} />, as an exponentially weighted average with a time constant of {data.fitnessDays} days <Cite sources={[1, 4]} />. A minute at a high heart rate counts far more than an easy one. The unit is arbitrary, so the line has no numbers: what matters is where it rises and falls. It starts with my first recorded run; training before it does not count.</>,
                <>Mijn trainingsimpuls (TRIMP) per dag, uit hartslag en duur <Cite sources={[2, 3]} />, als exponentieel gewogen gemiddelde met een tijdconstante van {data.fitnessDays} dagen <Cite sources={[1, 4]} />. Een minuut op een hoge hartslag telt veel zwaarder dan een rustige. De eenheid is willekeurig, dus de lijn heeft geen getallen: het gaat om waar hij stijgt en daalt. Hij begint bij mijn eerste opgenomen loopje; training daarvoor telt niet mee.</>
              )}
            </p>
            <FitnessChart weeks={data.weeks} marathons={data.marathons} injuries={data.injuries} />
          </section>

          <section className="running-trend" aria-labelledby="pace-title">
            <h2 id="pace-title">{t(`Pace at a fixed submaximal heart rate (${data.referenceBpm} bpm)`, `Tempo bij een vaste submaximale hartslag (${data.referenceBpm} bpm)`)}</h2>
            <p>
              {t(
                <>From my easy treadmill runs. Each run is converted to {data.referenceBpm} bpm through its share of the heart rate reserve <Cite sources={[5]} />, which rises in step with oxygen uptake <Cite sources={[6]} />; each point is the median of a quarter. No wind, hills or GPS errors on the treadmill, so faster means fitter.</>,
                <>Uit mijn rustige loopjes op de loopband. Elk loopje is omgerekend naar {data.referenceBpm} bpm via het aandeel van de hartslagreserve <Cite sources={[5]} />, dat gelijk oploopt met het zuurstofverbruik <Cite sources={[6]} />; elk punt is de mediaan van een kwartaal. Op de loopband zijn geen wind, heuvels of gps-fouten, dus sneller betekent fitter.</>
              )}
            </p>
            {data.quarters.length > 0
              ? <PaceChart quarters={data.quarters} referenceBpm={data.referenceBpm} />
              : <p role="status">{t('No easy treadmill runs yet.', 'Nog geen rustige loopjes op de loopband.')}</p>}
          </section>

          <section className="running-trend running-sources" aria-labelledby="sources-title">
            <h2 id="sources-title">{t('Sources', 'Bronnen')}</h2>
            <ol>
              {SOURCES.map((source, i) => <li key={i} id={`source-${i + 1}`}>{source}</li>)}
            </ol>
          </section>
        </>
      )}
    </main>
  );
}
