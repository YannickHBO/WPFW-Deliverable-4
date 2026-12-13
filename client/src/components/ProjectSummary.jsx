import { formatMonthYear } from '../format.js';

/** The badges and the line with category and date: the same on the card and on the detail page. */
export default function ProjectSummary({ project }) {
  return (
    <>
      <div className="project-card__badges">
        {project.inProgress && <span className="badge badge--progress">in progress</span>}
        {/* Closed source unless the project has a public GitHub link. */}
        {!project.gitHubUrl && <span className="badge badge--closed">closed source</span>}
        {project.gitHubUrl && (
          <a className="badge badge--link" href={project.gitHubUrl} target="_blank" rel="noreferrer">
            open source <span aria-hidden="true">↗</span>
            <span className="is-visually-hidden">: view on GitHub (opens in a new tab)</span>
          </a>
        )}
      </div>
      <p className="project-card__subtitle">
        {project.category} · {project.inProgress ? 'started ' : ''}
        <time dateTime={project.date.slice(0, 7)}>{formatMonthYear(project.date)}</time>
      </p>
    </>
  );
}
