import { Link } from 'react-router-dom';
import { excerpt } from '../format.js';
import ProjectSummary from './ProjectSummary.jsx';
import TagList from './TagList.jsx';

/** One project in the list: the short version, with a link to the detail page. */
export default function ProjectCard({ project }) {
  return (
    <article className="content-card project-card">
      <h2>{project.title}</h2>
      <ProjectSummary project={project} />
      <p className="project-card__description">{excerpt(project.description)}</p>
      <p className="card-link">
        <Link to={`/projects/${project.id}`}>
          View project<span className="is-visually-hidden">: {project.title}</span>
        </Link>
      </p>
      <TagList tags={project.tags} />
    </article>
  );
}
