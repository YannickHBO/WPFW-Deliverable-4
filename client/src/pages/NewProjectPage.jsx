import { createProject } from '../api/projects.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import ProjectForm from '../components/ProjectForm.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { both, inLanguage, useT } from '../language.js';

/** /projects/new */
export default function NewProjectPage() {
  const t = useT();
  useDocumentTitle(t('Add project', 'Project toevoegen'));
  const goTo = useGoWithNotice();

  async function saveProject(values) {
    const created = await createProject(values);
    const { title } = inLanguage(created);
    goTo(`/projects/${created.id}`, both(`The project "${title}" has been added.`, `Het project "${title}" is toegevoegd.`));
  }

  return (
    <main className="page-content form-page">
      <h1>{t('Add project', 'Project toevoegen')}</h1>
      <EditorOnly>
        <ProjectForm onSave={saveProject} cancelTo="/projects" />
      </EditorOnly>
    </main>
  );
}
