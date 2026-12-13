import { useParams } from 'react-router-dom';
import { getProject, updateProject } from '../api/projects.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import ProjectForm from '../components/ProjectForm.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

/** /projects/:projectId/edit */
export default function EditProjectPage() {
  useDocumentTitle('Edit project');
  const { projectId } = useParams();
  const { data: project, status, reload } = useApiData(getProject, projectId);
  const goTo = useGoWithNotice();

  async function saveProject(values) {
    const saved = await updateProject(projectId, values);
    goTo(`/projects/${projectId}`, `The project "${saved.title}" has been saved.`);
  }

  return (
    <main className="page-content form-page">
      <h1>Edit project</h1>
      <EditorOnly>
        <LoadMessage status={status} what="project" onRetry={reload} />
        {status === 'success' && (
          <ProjectForm project={project} onSave={saveProject} cancelTo={`/projects/${projectId}`} />
        )}
      </EditorOnly>
    </main>
  );
}
