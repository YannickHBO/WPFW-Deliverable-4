import { Link } from 'react-router-dom';
import { excerpt, introduction } from '../format.js';
import ProjectSummary from './ProjectSummary.jsx';
import TagList from './TagList.jsx';

/** One project in the list: the short version. The title links to the detail page. */
export default function ProjectCard({ project }) {
  return (
    <article className="content-card project-card">
      <h2>
        <Link to={`/projects/${project.id}`}>{project.title}</Link>
      </h2>
      <ProjectSummary project={project} />
      <p className="project-card__description">{excerpt(introduction(project.description))}</p>
      <TagList tags={project.tags} />
    </article>
  );
}
