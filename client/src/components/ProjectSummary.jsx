import { Link } from 'react-router-dom';
import { formatMonthYear } from '../format.js';
import { applyHandwriting, handwritingTryItUrl, useHandwriting } from '../handwriting.js';
import { useT } from '../language.js';

/** "try it" on the font project: not a page, but the whole site in that font, and back. */
function HandwritingButton({ project }) {
  const t = useT();
  const on = useHandwriting();
  return (
    <button type="button" className="badge badge--link badge--try" onClick={() => applyHandwriting(!on)}>
      {on ? t('normal font', 'normaal lettertype') : t('try it', 'probeer het')}
      <span className="is-visually-hidden">
        {on
          ? t(': show this site in its normal font again', ': toon deze site weer in het normale lettertype')
          : t(`: show this whole site in ${project.title}`, `: toon deze hele site in ${project.title}`)}
      </span>
    </button>
  );
}

/** "try it": a page on this site opens here, another site in a new tab. */
function TryItLink({ project }) {
  const t = useT();
  if (project.tryItUrl === handwritingTryItUrl) return <HandwritingButton project={project} />;
  const label = (
    <span className="is-visually-hidden">: <span lang={project.titleLang}>{project.title}</span></span>
  );
  return project.tryItUrl.startsWith('/') ? (
    <Link className="badge badge--link badge--try" to={project.tryItUrl}>
      {t('try it', 'probeer het')}{label}<span aria-hidden="true">{'\u00a0'}→</span>
    </Link>
  ) : (
    <a className="badge badge--link badge--try" href={project.tryItUrl} target="_blank" rel="noreferrer">
      {t('try it', 'probeer het')}{label}<span aria-hidden="true">{'\u00a0'}↗</span>
      <span className="is-visually-hidden"> {t('(opens in a new tab)', '(opent in een nieuw tabblad)')}</span>
    </a>
  );
}

/**
 * The badges and the line with category and date: the same on the card and on the detail page.
 * @param project a project as inLanguage (language.js) gives it
 */
export default function ProjectSummary({ project }) {
  const t = useT();
  return (
    <>
      {(project.inProgress || project.gitHubUrl || project.tryItUrl) && (
        <div className="project-card__badges">
          {project.tryItUrl && <TryItLink project={project} />}
          {project.inProgress && <span className="badge badge--progress">{t('in progress', 'in ontwikkeling')}</span>}
          {project.gitHubUrl && (
            <a className="badge badge--link" href={project.gitHubUrl} target="_blank" rel="noreferrer">
              open source<span aria-hidden="true">{'\u00a0'}↗</span>
              <span className="is-visually-hidden">
                {t(': view on GitHub (opens in a new tab)', ': bekijk op GitHub (opent in een nieuw tabblad)')}
              </span>
            </a>
          )}
        </div>
      )}
      <p className="project-card__subtitle">
        <span lang={project.englishLang}>{project.category}</span> · {project.inProgress ? t('started ', 'begonnen ') : ''}
        <time dateTime={project.date.slice(0, 7)}>{formatMonthYear(project.date)}</time>
      </p>
    </>
  );
}
