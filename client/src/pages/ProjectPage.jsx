import { Link, useParams } from 'react-router-dom';
import { deleteProject, getProject } from '../api/projects.js';
import { useAuth } from '../auth/AuthContext.jsx';
import BeforeAfter, { splitPairs } from '../components/BeforeAfter.jsx';
import BlogGallery from '../components/BlogGallery.jsx';
import ConfirmDelete from '../components/ConfirmDelete.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import ProjectSummary from '../components/ProjectSummary.jsx';
import TagList from '../components/TagList.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

/** /projects/:projectId: everything about one project. */
export default function ProjectPage() {
  const { projectId } = useParams();
  const { data: project, status, reload } = useApiData(getProject, projectId);
  useDocumentTitle(status === 'success' ? project.title : 'Project');
  const { canEdit } = useAuth();
  const goTo = useGoWithNotice();
  const { pairs, singles } = splitPairs(status === 'success' ? project.images : []);

  async function removeProject() {
    await deleteProject(project.id);
    goTo('/projects', `The project "${project.title}" has been deleted.`);
  }

  return (
    <main className="page-content detail-page">
      {status === 'success' ? (
        <article className="project-card">
          <h1>{project.title}</h1>
          <ProjectSummary project={project} />
          <p className="project-card__description">{project.description}</p>
          {pairs.map(([before, after]) => <BeforeAfter key={after.url} before={before} after={after} />)}
          <BlogGallery images={singles} title={project.title} noun="screenshot" />
          <TagList tags={project.tags} />
          {canEdit && (
            <div className="actions">
              <Link to={`/projects/${project.id}/edit`} className="button">Edit</Link>
              <ConfirmDelete what={`the project "${project.title}"`} onDelete={removeProject} />
            </div>
          )}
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
