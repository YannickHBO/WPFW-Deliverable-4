import { Link } from 'react-router-dom';
import { formatMonthYear } from '../format.js';
import { applyHandwriting, handwritingTryItUrl, useHandwriting } from '../handwriting.js';

/** "try it" on the font project: not a page, but the whole site in that font, and back. */
function HandwritingButton({ project }) {
  const on = useHandwriting();
  return (
    <button type="button" className="badge badge--link badge--try" onClick={() => applyHandwriting(!on)}>
      {on ? 'normal font' : 'try it'}
      <span className="is-visually-hidden">
        {on ? ': show this site in its normal font again' : `: show this whole site in ${project.title}`}
      </span>
    </button>
  );
}

/** "try it": a page on this site opens here, another site in a new tab. */
function TryItLink({ project }) {
  if (project.tryItUrl === handwritingTryItUrl) return <HandwritingButton project={project} />;
  const label = <span className="is-visually-hidden">: {project.title}</span>;
  return project.tryItUrl.startsWith('/') ? (
    <Link className="badge badge--link badge--try" to={project.tryItUrl}>
      try it{label}<span aria-hidden="true">{'\u00a0'}→</span>
    </Link>
  ) : (
    <a className="badge badge--link badge--try" href={project.tryItUrl} target="_blank" rel="noreferrer">
      try it{label}<span aria-hidden="true">{'\u00a0'}↗</span>
      <span className="is-visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}

/** The badges and the line with category and date: the same on the card and on the detail page. */
export default function ProjectSummary({ project }) {
  return (
    <>
      {(project.inProgress || project.gitHubUrl || project.tryItUrl) && (
        <div className="project-card__badges">
          {project.tryItUrl && <TryItLink project={project} />}
          {project.inProgress && <span className="badge badge--progress">in progress</span>}
          {project.gitHubUrl && (
            <a className="badge badge--link" href={project.gitHubUrl} target="_blank" rel="noreferrer">
              open source<span aria-hidden="true">{'\u00a0'}↗</span>
              <span className="is-visually-hidden">: view on GitHub (opens in a new tab)</span>
            </a>
          )}
        </div>
      )}
      <p className="project-card__subtitle">
        {project.category} · {project.inProgress ? 'started ' : ''}
        <time dateTime={project.date.slice(0, 7)}>{formatMonthYear(project.date)}</time>
      </p>
    </>
  );
}
