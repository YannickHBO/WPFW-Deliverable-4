import { Link } from 'react-router-dom';
import Picture from '../components/Picture.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import profilePicture from '../profile.jpg';

const skills = [
  { field: 'Programming', items: 'Java, C#, JavaScript, Python, SQL, C++' },
  { field: 'Full stack', items: 'React, ASP.NET Core, SQL Server, HTML & CSS' },
  { field: 'Cybersecurity', items: 'Supply chain security, local LLMs, self-hosting' },
  { field: 'Data', items: 'Data analysis, machine learning, statistical modeling' },
  { field: 'DevOps', items: 'Docker, GitHub Actions, Azure, Kubernetes' },
  { field: 'Accessibility', items: 'WCAG, semantic HTML, ARIA' },
  { field: 'Games', items: 'Game and quest design, plugins, DirectX 11' }
];

/** Work and education, newest first. */
const background = [
  {
    title: 'Freelance web developer',
    place: 'Self-employed',
    period: 'January 2024 - present',
    text: 'Alongside my studies I help websites meet accessibility standards (WCAG) and security standards (OWASP).'
  },
  {
    title: 'BSc Software Engineering',
    place: 'The Hague University of Applied Sciences',
    period: 'September 2022 - present',
    text: 'I study the theory and practice of software development, with minors in psychology and digital ethics.'
  },
  {
    title: 'Game developer',
    place: 'Minecraft server with around 1,000 monthly players',
    period: 'June 2020 - March 2022',
    text: 'I added new plugins, fixed bugs on the test and live servers, and helped with quest design and the roadmap. My focus was on reducing technical debt, and many of the systems I built are still in use.'
  },
  {
    title: 'History (BA)',
    place: 'Leiden University',
    period: '2018 - 2022',
    text: 'I attended the bachelor\'s programme in History and specialized in the history of nomadic peoples. It taught me to research thoroughly, question my sources and explain complex subjects clearly.'
  }
];

export default function WhoamiPage() {
  useDocumentTitle('Who Am I');

  return (
    <main className="page-content profile-page">
      <div className="profile-layout">
        <div className="profile-frame">
          <Picture className="profile-image" src={profilePicture} alt="Yannick, smiling outdoors on a sunny day" />
        </div>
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
        <h2>Skills</h2>
        <dl className="skills">
          {skills.map(({ field, items }) => (
            <div className="skills__row" key={field}>
              <dt>{field}</dt>
              <dd>{items}</dd>
            </div>
          ))}
        </dl>
        <p>
          You can see what I've built on the <Link to="/projects" className="text-link">Projects</Link> page.
        </p>
      </section>

      <section>
        <h2>Background</h2>
        {background.map(({ title, place, period, text }) => (
          <article className="background-entry" key={title}>
            <h3>{title}</h3>
            <p className="background-entry__place">{place} · {period}</p>
            <p>{text}</p>
          </article>
        ))}
        <p>
          Before and during my studies I worked for several years in a supermarket and in a restaurant kitchen, where I
          first learned to keep calm under pressure and work as part of a team.
        </p>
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
