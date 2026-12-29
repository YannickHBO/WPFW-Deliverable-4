import { useParams } from 'react-router-dom';
import { getProject, updateProject } from '../api/projects.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import ProjectForm from '../components/ProjectForm.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { both, inLanguage, useT } from '../language.js';

/** /projects/:projectId/edit */
export default function EditProjectPage() {
  const t = useT();
  useDocumentTitle(t('Edit project', 'Project bewerken'));
  const { projectId } = useParams();
  const { data: project, status, reload } = useApiData(getProject, projectId);
  const goTo = useGoWithNotice();

  async function saveProject(values) {
    const saved = await updateProject(projectId, values);
    const { title } = inLanguage(saved);
    goTo(`/projects/${projectId}`, both(`The project "${title}" has been saved.`, `Het project "${title}" is opgeslagen.`));
  }

  return (
    <main className="page-content form-page">
      <h1>{t('Edit project', 'Project bewerken')}</h1>
      <EditorOnly>
        <LoadMessage status={status} what="project" whatNl="het project" onRetry={reload} />
        {status === 'success' && (
          <ProjectForm project={project} onSave={saveProject} cancelTo={`/projects/${projectId}`} />
        )}
      </EditorOnly>
    </main>
  );
}
