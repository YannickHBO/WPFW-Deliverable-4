import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getProjects } from '../api/projects.js';
import { useAuth } from '../auth/AuthContext.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useT } from '../language.js';

/** The text of a project that the search box looks in: in both languages, so an English word finds a Dutch page too. */
const searchText = (project) =>
  [project.category, project.title, project.titleNl, project.description, project.descriptionNl, ...project.tags]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

export default function ProjectsPage() {
  const t = useT();
  useDocumentTitle(t('Projects', 'Projecten'));
  const { data: projects, status, reload } = useApiData(getProjects);
  const [query, setQuery] = useState('');
  const { canEdit } = useAuth();

  return (
    <main className="page-content card-page">
      <h1>{t('Projects', 'Projecten')}</h1>
      <p className="page-intro">
        {t(
          "New work and older projects, which I'm still bringing over and polishing to fit this site.",
          'Nieuw werk en oudere projecten, die ik nog aan het overzetten en bijschaven ben voor deze site.'
        )}
      </p>
      {canEdit && (
        <p>
          <Link to="/projects/new" className="button">{t('Add project', 'Project toevoegen')}</Link>
        </p>
      )}
      <LoadMessage status={status} what="projects" whatNl="de projecten" onRetry={reload} />
      {status === 'success' && <ProjectList projects={projects} query={query} onQueryChange={setQuery} />}
    </main>
  );
}

function ProjectList({ projects, query, onQueryChange }) {
  const t = useT();
  const visible = projects.filter((project) => searchText(project).includes(query.trim().toLowerCase()));

  return (
    <>
      <div className="project-search">
        <label htmlFor="project-search-input">{t('Search projects', 'Projecten zoeken')}</label>
        <input
          id="project-search-input"
          type="search"
          placeholder={t('Search by title or keyword', 'Zoek op titel of trefwoord')}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          aria-describedby="project-search-status"
        />
      </div>
      <p className="search-status" id="project-search-status" role="status">
        {visible.length === 0
          ? t('No projects match your search.', 'Geen projecten gevonden.')
          : t(
            `Showing ${visible.length} of ${projects.length} projects.`,
            `${visible.length} van de ${projects.length} projecten.`
          )}
      </p>

      <div className="card-grid">
        {visible.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>
    </>
  );
}
