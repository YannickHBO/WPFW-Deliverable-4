import { Link } from 'react-router-dom';
import { eventName } from '../activities/EventIcon.jsx';
import NothingYet from '../activities/NothingYet.jsx';
import RunningNav from '../activities/RunningNav.jsx';
import { useDataSource } from '../activities/dataSource.js';
import DemoTour from '../activities/DemoTour.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { formatDate } from '../format.js';
import { translate as t, useLanguage, useT } from '../language.js';

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function status(plan, today) {
  if (today < plan.startDate) return t('Upcoming', 'Gepland');
  return today <= plan.endDate ? t('Running', 'Bezig') : t('Finished', 'Afgerond');
}

/**
 * /training/plans: every plan I followed or will follow, newest first, each opening on the Training page, with the
 * score of each finished one. Editors also see the unpublished plans, and add a new plan here.
 */
export default function PlansPage() {
  const t = useT();
  useDocumentTitle(t('Plans', "Schema's"));
  const { demo, paths, getPlans } = useDataSource();
  const canEdit = useAuth().canEdit && !demo;
  // canEdit as the "id": an editor also gets the plans that aren't published, so the list loads again on sign-in. The
  // demo's plan names come in the language of the site: there the language is the "id".
  const language = useLanguage();
  const { data, status: loadStatus, reload } = useApiData(getPlans, demo ? language : canEdit);
  const today = todayIso();
  const plans = loadStatus === 'success' ? data : [];
  const best = Math.max(-1, ...plans.map((plan) => plan.score?.score ?? -1));
  const withScores = plans.some((plan) => plan.score);

  return (
    <main className="page-content training-page plans-page">
      <h1>{t('Plans', "Schema's")}</h1>
      <RunningNav />
      {demo && <DemoTour />}
      {!demo && (canEdit || plans.length > 0) && (
        <p className="training-page__try">
          {canEdit
            ? <Link to="/training/new" className="button">{t('New plan', 'Nieuw schema')}</Link>
            : <Link to="/training/demo/activities" className="button button--secondary">{t('Try it', 'Probeer het')}</Link>}
        </p>
      )}
      {loadStatus === 'empty'
        ? <NothingYet what={['plans', "schema's"]} />
        : <LoadMessage status={loadStatus} what="training plans" whatNl="de trainingsschema's" onRetry={reload} />}
      {loadStatus === 'success' && (
        <div className="table-scroll">
          <table className="data-table plans-table">
            <thead>
              <tr>
                <th scope="col">{t('Plan', 'Schema')}</th>
                <th scope="col">{t('Dates', 'Periode')}</th>
                <th scope="col">Status</th>
                {withScores && <th scope="col">Score</th>}
              </tr>
            </thead>
            <tbody>
              {data.map((plan) => (
                <tr key={plan.id}>
                  <th scope="row">
                    {paths.plan(plan.id)
                      ? <Link to={paths.plan(plan.id)} className="text-link">{plan.name}</Link>
                      : plan.name}
                  </th>
                  <td className="plans-table__dates">{formatDate(plan.startDate)} – {formatDate(plan.endDate)}</td>
                  <td>
                    {status(plan, today)}
                    {canEdit && !plan.isPublished && <span className="activity-flag">{t('Not published', 'Niet gepubliceerd')}</span>}
                  </td>
                  {withScores && <td><ScoreCell score={plan.score} isBest={plan.score?.score === best && best >= 0} /></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

/** The score, with the best one marked and the events that explain missed training. */
function ScoreCell({ score, isBest }) {
  if (!score) return <span className="plans-table__none">–</span>;
  return (
    <span className="plans-table__score">
      <strong>{score.score ?? '–'}</strong>
      {isBest && <span className="plans-table__best">{t('best', 'beste')}</span>}
      {score.tags.map((tag) => <span key={tag} className="activity-flag">{eventName(tag)}</span>)}
    </span>
  );
}
