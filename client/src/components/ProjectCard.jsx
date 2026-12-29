import { Link } from 'react-router-dom';
import { excerpt, introduction } from '../format.js';
import { inLanguage, useLanguage } from '../language.js';
import ProjectSummary from './ProjectSummary.jsx';
import TagList from './TagList.jsx';

/** One project in the list: the short version. The title links to the detail page. */
export default function ProjectCard({ project: apiProject }) {
  const project = inLanguage(apiProject, useLanguage());
  return (
    <article className="content-card project-card">
      <h2 lang={project.titleLang}>
        <Link to={`/projects/${project.id}`}>{project.title}</Link>
      </h2>
      <ProjectSummary project={project} />
      <p className="project-card__description" lang={project.textLang}>{excerpt(introduction(project.text))}</p>
      <TagList tags={project.tags} />
    </article>
  );
}
