import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getProjects } from '../api/projects.js';
import { useAuth } from '../auth/AuthContext.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

/** The text of a project that the search box looks in. */
const searchText = (project) =>
  `${project.category} ${project.title} ${project.description} ${project.tags.join(' ')}`.toLowerCase();

export default function ProjectsPage() {
  useDocumentTitle('Projects');
  const { data: projects, status, reload } = useApiData(getProjects);
  const [query, setQuery] = useState('');
  const { canEdit } = useAuth();

  return (
    <main className="page-content card-page">
      <h1>Projects</h1>
      <p className="page-intro">New work and older projects, which I'm still bringing over and polishing to fit this site.</p>
      {canEdit && (
        <p>
          <Link to="/projects/new" className="button">Add project</Link>
        </p>
      )}
      <LoadMessage status={status} what="projects" onRetry={reload} />
      {status === 'success' && <ProjectList projects={projects} query={query} onQueryChange={setQuery} />}
    </main>
  );
}

function ProjectList({ projects, query, onQueryChange }) {
  const visible = projects.filter((project) => searchText(project).includes(query.trim().toLowerCase()));

  return (
    <>
      <div className="project-search">
        <label htmlFor="project-search-input">Search projects</label>
        <input
          id="project-search-input"
          type="search"
          placeholder="Search by title or keyword"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          aria-describedby="project-search-status"
        />
      </div>
      <p className="search-status" id="project-search-status" role="status">
        {visible.length === 0
          ? 'No projects match your search.'
          : `Showing ${visible.length} of ${projects.length} projects.`}
      </p>

      <div className="card-grid">
        {visible.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>
    </>
  );
}
