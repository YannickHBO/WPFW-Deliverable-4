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
import { both, inLanguage, useLanguage, useT } from '../language.js';

/** /projects/:projectId: everything about one project. */
export default function ProjectPage() {
  const { projectId } = useParams();
  const t = useT();
  const language = useLanguage();
  const { data, status, reload } = useApiData(getProject, projectId);
  const project = status === 'success' ? inLanguage(data, language) : null;
  useDocumentTitle(project ? project.title : 'Project');
  const { canEdit } = useAuth();
  const goTo = useGoWithNotice();
  const { pairs, singles } = splitPairs(project ? project.images : []);

  async function removeProject() {
    await deleteProject(project.id);
    goTo('/projects', both(`The project "${project.title}" has been deleted.`, `Het project "${project.title}" is verwijderd.`));
  }

  return (
    <main className="page-content detail-page">
      {status === 'success' ? (
        <article className="project-card">
          <h1 lang={project.titleLang}>{project.title}</h1>
          <ProjectSummary project={project} />
          <p className="project-card__description" lang={project.textLang}>{project.text}</p>
          {pairs.map(([before, after]) => <BeforeAfter key={after.url} before={before} after={after} />)}
          <BlogGallery images={singles} title={project.title} noun="screenshot" />
          <TagList tags={project.tags} />
          {canEdit && (
            <div className="actions">
              <Link to={`/projects/${project.id}/edit`} className="button">{t('Edit', 'Bewerken')}</Link>
              <ConfirmDelete what={t(`the project "${project.title}"`, `het project "${project.title}"`)}
                onDelete={removeProject} />
            </div>
          )}
        </article>
      ) : (
        <>
          <h1>Project</h1>
          <LoadMessage status={status} what="project" whatNl="het project" onRetry={reload} />
        </>
      )}
      <p className="detail-page__back">
        <Link to="/projects" className="text-link">{t('Back to all projects', 'Terug naar alle projecten')}</Link>
      </p>
    </main>
  );
}
