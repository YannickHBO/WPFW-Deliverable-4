import { Link } from 'react-router-dom';
import GitHubActivity from '../components/GitHubActivity.jsx';
import MoreAbout from '../components/MoreAbout.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

export default function HomePage() {
  useDocumentTitle('Home');

  return (
    <main className="page-content home-page">
      <h1>Welcome to Vulpen Design</h1>
      <p>
        Hi, I'm Yannick, a full stack developer interested in cybersecurity and data. Have a look at my{' '}
        <Link to="/projects" className="text-link">Projects</Link>, catch up on the{' '}
        <Link to="/blog" className="text-link">Blog</Link>, find out more about me at{' '}
        <Link to="/whoami" className="text-link">Whoami</Link> or say hello through{' '}
        <Link to="/contact" className="text-link">Contact</Link>.
      </p>
      <p>
        You're looking at one of my projects right now: React and ASP.NET Core in containers on Azure, with a SQL database.
      </p>

      <GitHubActivity />

      <section className="home-panel">
        <h2>WCAG Compliance</h2>
        <p>This site is built to work for everyone. Use the bar at the top to adjust text, contrast and motion.</p>
        <MoreAbout label="More about accessibility">
          <p>
            The Web Content Accessibility Guidelines (WCAG) make sure a website works for everyone, including people who
            use a screen reader, navigate with a keyboard or have low vision. That's why I build with semantic HTML,
            clear labels and ARIA attributes, visible focus outlines and enough colour contrast in both light and dark
            mode. Form errors are announced instead of only shown in red.
          </p>
          <p>
            With the bar at the top of every page you can make the text up to twice as large, magnify the text you point
            at, have the page read aloud, switch to a more readable font, add text spacing, use high contrast or light
            mode, enlarge the cursor, hide images and stop all motion. Your choices are remembered on your device.
          </p>
        </MoreAbout>
      </section>

      <section className="home-panel">
        <h2>AI Disclosure</h2>
        <p>
          I set the requirements, make the design decisions and review the code. An LLM assists my coding efforts, so I
          can build faster.
        </p>
        <MoreAbout label="More about how I use AI">
          <p>
            I believe engineers can use AI assistance to get projects to production faster, but only when it's used
            responsibly. I work iteratively: I start from a strict spec, build in small steps, and review and test the
            code before moving on, so the result still matches the original intention. Used that way, handing mundane
            tasks to a coding agent frees up time to dig into documentation and develop other relevant skills.
          </p>
          <p>For confidential code or data I use my own local AI setup, so nothing leaves my machine.</p>
        </MoreAbout>
      </section>
    </main>
  );
}
