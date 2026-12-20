import { Link } from 'react-router-dom';
import TagList from './TagList.jsx';

/**
 * One field of work on the Whoami page: a short text, the skills and the projects that show them.
 * @param projects the projects to link to; may be empty, for example while they are still loading
 */
export default function SkillCard({ title, text, skills, projects }) {
  return (
    <article className="content-card project-card skill-card">
      <h3>{title}</h3>
      <p>{text}</p>
      {projects.length > 0 && (
        <ul className="project-links" aria-label={`${title} projects`}>
          {projects.map((project) => (
            <li key={project.id}>
              <Link to={`/projects/${project.id}`} className="text-link">{project.title}</Link>
            </li>
          ))}
        </ul>
      )}
      <TagList tags={skills} label={`${title} skills`} />
    </article>
  );
}
