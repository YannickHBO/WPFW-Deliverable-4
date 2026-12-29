import RunningNav from '../activities/RunningNav.jsx';
import { FitnessChart, PaceChart } from '../activities/TrendCharts.jsx';
import { getRunningTrends } from '../api/running.js';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useT } from '../language.js';

/**
 * The works the charts rest on, in reference-list order: by author, then year. Each has an id the citations link to.
 * Titles stay in their own language.
 */
const SOURCES = [
  { id: 'allen-2010', text: <>Allen, H., &amp; Coggan, A. (2010). <i>Training and Racing with a Power Meter</i> (2nd ed.). VeloPress.</> },
  { id: 'banister-1991', text: <>Banister, E. W. (1991). Modeling elite athletic performance. In J. D. MacDougall, H. A. Wenger, &amp; H. J. Green (Eds.), <i>Physiological Testing of the High-Performance Athlete</i> (2nd ed., pp. 403–424). Human Kinetics.</> },
  { id: 'banister-1975', text: <>Banister, E. W., Calvert, T. W., Savage, M. V., &amp; Bach, T. (1975). A systems model of training for athletic performance. <i>Australian Journal of Sports Medicine</i>, 7, 57–61.</> },
  { id: 'karvonen-1957', text: <>Karvonen, M. J., Kentala, E., &amp; Mustala, O. (1957). The effects of training on heart rate: a longitudinal study. <i>Annales Medicinae Experimentalis et Biologiae Fenniae</i>, 35(3), 307–315.</> },
  { id: 'morton-1990', text: <>Morton, R. H., Fitz-Clarke, J. R., &amp; Banister, E. W. (1990). Modeling human performance in running. <i>Journal of Applied Physiology</i>, 69(3), 1171–1177.</> },
  { id: 'swain-1997', text: <>Swain, D. P., &amp; Leutholtz, B. C. (1997). Heart rate reserve is equivalent to %VO2 reserve, not to %VO2max. <i>Medicine &amp; Science in Sports &amp; Exercise</i>, 29(3), 410–414.</> },
];

/** A citation in the text, written out as author and year, that links to its entry in the sources. */
function Cite({ source, children }) {
  return <a href={`#source-${source}`}>{children}</a>;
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
                'How much training my body was carrying, week by week. Every run adds load, weighed by how long and how hard my heart worked, and older runs count less and less. The line climbs while I train steadily and sinks when I rest; its unit is arbitrary, so only its course matters.',
                'Hoeveel training mijn lichaam week na week met zich meedroeg. Elk loopje voegt belasting toe, gewogen naar hoe lang en hoe hard mijn hart werkte, en oudere loopjes tellen steeds minder mee. De lijn stijgt als ik vast train en daalt als ik rust; de eenheid is willekeurig, dus alleen het verloop telt.'
              )}
            </p>
            <FitnessChart weeks={data.weeks} marathons={data.marathons} injuries={data.injuries} />
            <p className="running-method">
              {t(
                <>The load per day is the training impulse (TRIMP) (<Cite source="morton-1990">Morton et al., 1990</Cite>; <Cite source="banister-1991">Banister, 1991</Cite>). The line is its exponentially weighted average with a time constant of {data.fitnessDays} days: the fitness term of the impulse–response model (<Cite source="banister-1975">Banister et al., 1975</Cite>), named CTL by <Cite source="allen-2010">Allen and Coggan (2010)</Cite>. It starts at my first recorded run.</>,
                <>De belasting per dag is de trainingsimpuls (TRIMP) (<Cite source="morton-1990">Morton e.a., 1990</Cite>; <Cite source="banister-1991">Banister, 1991</Cite>). De lijn is daarvan het exponentieel gewogen gemiddelde met een tijdconstante van {data.fitnessDays} dagen: de fitheidsterm van het impuls-responsmodel (<Cite source="banister-1975">Banister e.a., 1975</Cite>), door <Cite source="allen-2010">Allen en Coggan (2010)</Cite> CTL genoemd. Hij begint bij mijn eerste opgenomen loopje.</>
              )}
            </p>
          </section>

          <section className="running-trend" aria-labelledby="pace-title">
            <h2 id="pace-title">{t(`Pace at a fixed submaximal heart rate (${data.referenceBpm} bpm)`, `Tempo bij een vaste submaximale hartslag (${data.referenceBpm} bpm)`)}</h2>
            <p>
              {t(
                `How fast I ran at the same effort. Every easy treadmill run is converted to the pace I would have run at ${data.referenceBpm} bpm, and each point is the median of a quarter. A treadmill has no wind, hills or GPS errors, so a faster pace here means I got fitter.`,
                `Hoe snel ik liep bij dezelfde inspanning. Elk rustig loopje op de loopband is omgerekend naar het tempo dat ik bij ${data.referenceBpm} bpm zou lopen, en elk punt is de mediaan van een kwartaal. Een loopband heeft geen wind, heuvels of gps-fouten, dus een sneller tempo betekent hier dat ik fitter werd.`
              )}
            </p>
            {data.quarters.length > 0
              ? <PaceChart quarters={data.quarters} referenceBpm={data.referenceBpm} />
              : <p role="status">{t('No easy treadmill runs yet.', 'Nog geen rustige loopjes op de loopband.')}</p>}
            <p className="running-method">
              {t(
                <>The conversion goes through the share of the heart rate reserve (<Cite source="karvonen-1957">Karvonen et al., 1957</Cite>), which rises in step with oxygen uptake (<Cite source="swain-1997">Swain &amp; Leutholtz, 1997</Cite>).</>,
                <>De omrekening gaat via het aandeel van de hartslagreserve (<Cite source="karvonen-1957">Karvonen e.a., 1957</Cite>), dat gelijk oploopt met het zuurstofverbruik (<Cite source="swain-1997">Swain &amp; Leutholtz, 1997</Cite>).</>
              )}
            </p>
          </section>

          <section className="running-trend running-sources" aria-labelledby="sources-title">
            <h2 id="sources-title">{t('Sources', 'Bronnen')}</h2>
            <ul>
              {SOURCES.map(source => <li key={source.id} id={`source-${source.id}`}>{source.text}</li>)}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
