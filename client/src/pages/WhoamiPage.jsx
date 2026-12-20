import { Link } from 'react-router-dom';
import { getProjects } from '../api/projects.js';
import Picture from '../components/Picture.jsx';
import SkillCard from '../components/SkillCard.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import profilePicture from '../profile.jpg';

/** What I do. A project is linked under a field when it has one of the field's projectTags. */
const fields = [
  {
    title: 'Full stack development',
    text: 'I build web applications from the database up to the interface, including the API, accounts and roles in between.',
    skills: ['React', 'JavaScript', 'HTML & CSS', 'ASP.NET Core', 'C#', 'SQL Server'],
    projectTags: ['react', 'sql']
  },
  {
    title: 'Cybersecurity',
    text: 'I research how attacks on software packages work and how to defend against them, and I run AI locally so sensitive data stays private.',
    skills: ['Supply chain', 'npm', 'Local LLM', 'Self-hosting'],
    projectTags: ['cybersecurity']
  },
  {
    title: 'DevOps',
    text: "Every change to this site is tested, built into containers and put online on Azure automatically. I'm now setting up my own Kubernetes cluster.",
    skills: ['Docker', 'GitHub Actions', 'Azure', 'Kubernetes'],
    projectTags: ['devops']
  },
  {
    title: 'Accessibility',
    text: 'I design and test against WCAG, so people who use a screen reader or keyboard, or have low vision, can use what I build.',
    skills: ['WCAG', 'Semantic HTML', 'ARIA'],
    projectTags: ['wcag']
  },
  {
    title: 'Data analysis',
    text: 'I analyze data with statistical models and machine learning, and turn the results into clear visualizations.',
    skills: ['Python', 'SQL', 'Machine learning', 'Statistics'],
    projectTags: ['data analysis', 'machine learning']
  },
  {
    title: 'Game development',
    text: 'I worked on plugins and quests for a Minecraft server, and now build an addon that rearranges the interface of Guild Wars 2.',
    skills: ['C++', 'DirectX 11', 'ImGui', 'Game design'],
    projectTags: ['directx 11']
  }
];

/** Work and education, newest first. */
const background = [
  {
    title: 'BSc Software Engineering',
    place: 'The Hague University of Applied Sciences',
    period: 'September 2022 - present',
    text: 'I work with Java, C#, JavaScript, Python and SQL in projects and coursework. My minors are psychology and digital ethics.'
  },
  {
    title: 'Game developer',
    place: 'Minecraft server with around 1,000 monthly players',
    period: 'June 2020 - March 2022',
    text: 'I added new plugins, fixed bugs on the test and live servers, and helped with quest design and the roadmap. My focus was on reducing technical debt, and many of the systems I built are still in use.'
  },
  {
    title: 'History',
    place: 'Leiden University',
    period: '2018 - 2022',
    text: 'I specialized in the history of nomadic peoples. It taught me to research thoroughly, question my sources and explain complex subjects clearly.'
  }
];

export default function WhoamiPage() {
  useDocumentTitle('Who Am I');
  // The page also works without the projects: then only the links to them are missing.
  const { data } = useApiData(getProjects);
  const projects = data ?? [];
  const inProgress = projects.filter((project) => project.inProgress);

  return (
    <main className="page-content profile-page">
      <div className="profile-layout">
        <Picture className="profile-image" src={profilePicture} alt="Yannick, smiling outdoors on a sunny day" />
        <div className="profile-copy">
          <h1>Who am I?</h1>
          <p>
            I'm Yannick, a full stack developer with a strong interest in cybersecurity, data analysis and
            visualization. I like building software that keeps systems safe and turns raw data into insights people can
            actually read.
          </p>
          <p>
            Away from the keyboard you'll usually find me outside, hiking or running. I write about that, and whatever
            else keeps me busy, on my <Link to="/blog" className="text-link">blog</Link>.
          </p>
        </div>
      </div>

      <section>
        <h2>What I do</h2>
        <div className="card-grid">
          {fields.map(({ projectTags, ...field }) => (
            <SkillCard
              key={field.title}
              {...field}
              projects={projects.filter((project) => project.tags.some((tag) => projectTags.includes(tag.toLowerCase())))}
            />
          ))}
        </div>
      </section>

      {inProgress.length > 0 && (
        <section>
          <h2>What I'm working on</h2>
          <ul className="project-links">
            {inProgress.map((project) => (
              <li key={project.id}>
                <Link to={`/projects/${project.id}`} className="text-link">{project.title}</Link> ({project.category})
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Background</h2>
        {background.map(({ title, place, period, text }) => (
          <article className="background-entry" key={title}>
            <h3>{title}</h3>
            <p className="background-entry__place">{place} · {period}</p>
            <p>{text}</p>
          </article>
        ))}
        <p>I speak Dutch and English, both at C2 level.</p>
      </section>

      <section>
        <h2>Get in touch</h2>
        <p>
          Have a question or an idea? Send me a message through{' '}
          <Link to="/contact" className="text-link">Contact</Link>, or look at my code on{' '}
          <a href="https://github.com/YannickHBO" className="text-link" target="_blank" rel="noreferrer">
            GitHub<span className="is-visually-hidden"> (opens in a new tab)</span>
          </a>.
        </p>
      </section>
    </main>
  );
}
