import { Link, useParams } from 'react-router-dom';
import { getProject } from '../api/projects.js';
import LoadMessage from '../components/LoadMessage.jsx';
import ProjectSummary from '../components/ProjectSummary.jsx';
import TagList from '../components/TagList.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

/** /projects/:projectId: everything about one project. */
export default function ProjectPage() {
  const { projectId } = useParams();
  const { data: project, status, reload } = useApiData(getProject, projectId);
  useDocumentTitle(status === 'success' ? project.title : 'Project');

  return (
    <main className="page-content detail-page">
      {status === 'success' ? (
        <article className="project-card">
          <h1>{project.title}</h1>
          <ProjectSummary project={project} />
          <p className="project-card__description">{project.description}</p>
          <TagList tags={project.tags} />
        </article>
      ) : (
        <>
          <h1>Project</h1>
          <LoadMessage status={status} what="project" onRetry={reload} />
        </>
      )}
      <p className="detail-page__back">
        <Link to="/projects" className="text-link">Back to all projects</Link>
      </p>
    </main>
  );
}
