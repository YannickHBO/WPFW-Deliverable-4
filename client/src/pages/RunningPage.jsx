import RunningNav from '../activities/RunningNav.jsx';
import { FitnessChart, PaceChart } from '../activities/TrendCharts.jsx';
import { getRunningTrends } from '../api/running.js';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { formatDate } from '../format.js';
import { useT } from '../language.js';

/**
 * The works the charts rest on, in reference-list order: by author, then year. Each has an id the citations link to.
 * Titles stay in their own language. The recovery ones only count when an injury has a type, and so a band.
 */
const SOURCES = [
  { id: 'allen-2010', text: <>Allen, H., &amp; Coggan, A. (2010). <i>Training and Racing with a Power Meter</i> (2nd ed.). VeloPress.</> },
  { id: 'banister-1991', text: <>Banister, E. W. (1991). Modeling elite athletic performance. In J. D. MacDougall, H. A. Wenger, &amp; H. J. Green (Eds.), <i>Physiological Testing of the High-Performance Athlete</i> (2nd ed., pp. 403–424). Human Kinetics.</> },
  { id: 'banister-1975', text: <>Banister, E. W., Calvert, T. W., Savage, M. V., &amp; Bach, T. (1975). A systems model of training for athletic performance. <i>Australian Journal of Sports Medicine</i>, 7, 57–61.</> },
  { id: 'dhooghe-2020', recovery: true, text: <>D'Hooghe, P., Cruz, F., &amp; Alkhelaifi, K. (2020). Return to play after a lateral ligament ankle sprain. <i>Current Reviews in Musculoskeletal Medicine</i>, 13, 281–288. https://doi.org/10.1007/s12178-020-09631-1</> },
  { id: 'hoenig-2023', recovery: true, text: <>Hoenig, T., Eissele, J., Strahl, A., Popp, K. L., Stürznickel, J., Ackerman, K. E., Hollander, K., Warden, S. J., Frosch, K.-H., Tenforde, A. S., &amp; Rolvien, T. (2023). Return to sport following low-risk and high-risk bone stress injuries: a systematic review and meta-analysis. <i>British Journal of Sports Medicine</i>, 57(7), 427–432. https://doi.org/10.1136/bjsports-2022-106328</> },
  { id: 'karvonen-1957', text: <>Karvonen, M. J., Kentala, E., &amp; Mustala, O. (1957). The effects of training on heart rate: a longitudinal study. <i>Annales Medicinae Experimentalis et Biologiae Fenniae</i>, 35(3), 307–315.</> },
  { id: 'morton-1990', text: <>Morton, R. H., Fitz-Clarke, J. R., &amp; Banister, E. W. (1990). Modeling human performance in running. <i>Journal of Applied Physiology</i>, 69(3), 1171–1177.</> },
  { id: 'mulvad-2018', recovery: true, text: <>Mulvad, B., Nielsen, R. O., Lind, M., &amp; Ramskov, D. (2018). Diagnoses and time to recovery among injured recreational runners in the RUN CLEVER trial. <i>PLoS ONE</i>, 13(10), e0204742. https://doi.org/10.1371/journal.pone.0204742</> },
  { id: 'swain-1997', text: <>Swain, D. P., &amp; Leutholtz, B. C. (1997). Heart rate reserve is equivalent to %VO2 reserve, not to %VO2max. <i>Medicine &amp; Science in Sports &amp; Exercise</i>, 29(3), 410–414.</> },
];

/**
 * A citation in the text, written out as author and year, that links to its entry in the sources. The list starts
 * closed: a citation opens it first, so the link has somewhere to land.
 */
function Cite({ source, children }) {
  const open = () => {
    const list = document.getElementById('running-sources');
    if (list) list.open = true;
  };
  return <a href={`#source-${source}`} onClick={open}>{children}</a>;
}

/**
 * /running: the front page of the running project, for everyone. How my running developed, from all my runs: only
 * totals per week and per quarter, no routes or single runs. The demo, with made-up runs, is a tab of the navigation.
 */
export default function RunningPage() {
  const t = useT();
  useDocumentTitle(t('Running', 'Hardlopen'));
  const { data, status, reload } = useApiData(getRunningTrends);
  const recovery = status === 'success' && data.injuries.some((injury) => injury.type);
  // The weeks run on until today: the last one with kilometres says how far my last export reached, without the date
  // of a single run.
  const lastRun = status === 'success' ? data.weeks.findLast((week) => week.km > 0) : null;

  return (
    <main className="page-content running-page">
      <h1>{t('Running', 'Hardlopen')}</h1>
      <RunningNav />
      <p className="page-intro">
        {t(
          'How my running developed, from every run my watch recorded.',
          'Hoe mijn hardlopen zich ontwikkelde, uit elk opgenomen loopje.'
        )}
      </p>
      {lastRun && (
        <p className="page-intro">
          {t(
            `Not live (no Garmin developer licence), up to ${formatDate(lastRun.week)}.`,
            `Niet live (geen Garmin-ontwikkelaarslicentie), tot ${formatDate(lastRun.week)}.`
          )}
        </p>
      )}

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
                'How much training my body was carrying. Every run counts by how long and how hard my heart worked; older runs count less and less.',
                'Hoeveel training mijn lichaam met zich meedroeg. Elk loopje telt mee naar hoe lang en hoe hard mijn hart werkte; oudere loopjes tellen steeds minder.'
              )}
            </p>
            <FitnessChart weeks={data.weeks} marathons={data.marathons} injuries={data.injuries} holidays={data.holidays} />
            <p className="running-method">
              {t(
                <>TRIMP (<Cite source="morton-1990">Morton et al., 1990</Cite>; <Cite source="banister-1991">Banister, 1991</Cite>), averaged over {data.fitnessDays} days (<Cite source="banister-1975">Banister et al., 1975</Cite>; <Cite source="allen-2010">Allen &amp; Coggan, 2010</Cite>).</>,
                <>TRIMP (<Cite source="morton-1990">Morton e.a., 1990</Cite>; <Cite source="banister-1991">Banister, 1991</Cite>), gemiddeld over {data.fitnessDays} dagen (<Cite source="banister-1975">Banister e.a., 1975</Cite>; <Cite source="allen-2010">Allen &amp; Coggan, 2010</Cite>).</>
              )}
              {recovery && ' '}
              {recovery && t(
                <>Recovery: <Cite source="dhooghe-2020">D'Hooghe et al., 2020</Cite>; <Cite source="hoenig-2023">Hoenig et al., 2023</Cite>; <Cite source="mulvad-2018">Mulvad et al., 2018</Cite>.</>,
                <>Herstel: <Cite source="dhooghe-2020">D'Hooghe e.a., 2020</Cite>; <Cite source="hoenig-2023">Hoenig e.a., 2023</Cite>; <Cite source="mulvad-2018">Mulvad e.a., 2018</Cite>.</>
              )}
            </p>
          </section>

          <section className="running-trend" aria-labelledby="pace-title">
            <h2 id="pace-title">{t(`Pace at a fixed submaximal heart rate (${data.referenceBpm} bpm)`, `Tempo bij een vaste submaximale hartslag (${data.referenceBpm} bpm)`)}</h2>
            <p>
              {t(
                'How fast I ran at the same effort, on the treadmill and per quarter. Faster means fitter.',
                'Hoe snel ik liep bij dezelfde inspanning, op de loopband en per kwartaal. Sneller betekent fitter.'
              )}
            </p>
            {data.quarters.length > 0
              ? <PaceChart quarters={data.quarters} referenceBpm={data.referenceBpm} />
              : <p role="status">{t('No easy treadmill runs yet.', 'Nog geen rustige loopjes op de loopband.')}</p>}
            <p className="running-method">
              {t(
                <>Through the heart rate reserve (<Cite source="karvonen-1957">Karvonen et al., 1957</Cite>; <Cite source="swain-1997">Swain &amp; Leutholtz, 1997</Cite>), median per quarter.</>,
                <>Via de hartslagreserve (<Cite source="karvonen-1957">Karvonen e.a., 1957</Cite>; <Cite source="swain-1997">Swain &amp; Leutholtz, 1997</Cite>), mediaan per kwartaal.</>
              )}
            </p>
          </section>

          <details id="running-sources" className="running-trend running-sources more-about">
            <summary>{t('Sources', 'Bronnen')}</summary>
            <ul>
              {SOURCES.filter((source) => recovery || !source.recovery)
                .map((source) => <li key={source.id} id={`source-${source.id}`}>{source.text}</li>)}
            </ul>
          </details>
        </>
      )}
    </main>
  );
}
