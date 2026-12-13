import { createProject } from '../api/projects.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import ProjectForm from '../components/ProjectForm.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

/** /projects/new */
export default function NewProjectPage() {
  useDocumentTitle('Add project');
  const goTo = useGoWithNotice();

  async function saveProject(values) {
    const created = await createProject(values);
    goTo(`/projects/${created.id}`, `The project "${created.title}" has been added.`);
  }

  return (
    <main className="page-content form-page">
      <h1>Add project</h1>
      <EditorOnly>
        <ProjectForm onSave={saveProject} cancelTo="/projects" />
      </EditorOnly>
    </main>
  );
}
