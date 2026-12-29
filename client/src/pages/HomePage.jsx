import { Link } from 'react-router-dom';
import GitHubActivity from '../components/GitHubActivity.jsx';
import MoreAbout from '../components/MoreAbout.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useLanguage, useT } from '../language.js';

export default function HomePage() {
  const t = useT();
  const dutch = useLanguage() === 'nl';
  useDocumentTitle('Home');

  const projects = <Link to="/projects" className="text-link">{t('Projects', 'Projecten')}</Link>;
  const blog = <Link to="/blog" className="text-link">Blog</Link>;
  const whoami = <Link to="/whoami" className="text-link">Whoami</Link>;
  const contact = <Link to="/contact" className="text-link">Contact</Link>;

  return (
    <main className="page-content home-page">
      <h1>{t('Welcome to Vulpen Design', 'Welkom bij Vulpen Design')}</h1>
      {dutch ? (
        <p>
          Hoi, ik ben Yannick, een full stack developer met interesse in cybersecurity en data. Bekijk mijn {projects},
          lees de {blog}, ontdek meer over mij bij {whoami} of zeg hallo via {contact}.
        </p>
      ) : (
        <p>
          Hi, I'm Yannick, a full stack developer interested in cybersecurity and data. Have a look at my {projects},
          catch up on the {blog}, find out more about me at {whoami} or say hello through {contact}.
        </p>
      )}
      <p>
        {t(
          "You're looking at one of my projects right now: React and ASP.NET Core in containers on Azure, with a SQL database.",
          'Je kijkt nu naar een van mijn projecten: React en ASP.NET Core in containers op Azure, met een SQL-database.'
        )}
      </p>

      <GitHubActivity />

      <section className="home-panel">
        <h2>{t('WCAG Compliance', 'Toegankelijk volgens WCAG')}</h2>
        <p>
          {t(
            'This site is built to work for everyone. Use the bar at the top to adjust text, contrast and motion.',
            'Deze site is gebouwd om voor iedereen te werken. Met de balk bovenaan pas je tekst, contrast en beweging aan.'
          )}
        </p>
        <MoreAbout label={t('More about accessibility', 'Meer over toegankelijkheid')}>
          <p>
            {t(
              "The Web Content Accessibility Guidelines (WCAG) make sure a website works for everyone, including people who use a screen reader, navigate with a keyboard or have low vision. That's why I build with semantic HTML, clear labels and ARIA attributes, visible focus outlines and enough colour contrast in both light and dark mode. Form errors are announced instead of only shown in red.",
              'De Web Content Accessibility Guidelines (WCAG) zorgen ervoor dat een website voor iedereen werkt, ook voor mensen die een schermlezer gebruiken, met een toetsenbord navigeren of slecht zien. Daarom bouw ik met semantische HTML, duidelijke labels en ARIA-attributen, zichtbare focusranden en genoeg kleurcontrast in zowel de lichte als de donkere modus. Fouten in een formulier worden voorgelezen in plaats van alleen in rood getoond.'
            )}
          </p>
          <p>
            {t(
              'With the bar at the top of every page you can make the text up to twice as large, magnify the text you point at, have the page read aloud, switch to a more readable font, add text spacing, use high contrast or light mode, enlarge the cursor, hide images, stop all motion and switch between English and Dutch. Your choices are remembered on your device.',
              'Met de balk bovenaan elke pagina maak je de tekst tot twee keer zo groot, vergroot je de tekst die je aanwijst, laat je de pagina voorlezen, kies je een beter leesbaar lettertype, vergroot je de tekstafstand, gebruik je hoog contrast of de lichte modus, maak je de cursor groter, verberg je afbeeldingen, stop je alle beweging en wissel je tussen Engels en Nederlands. Je keuzes worden op je apparaat onthouden.'
            )}
          </p>
        </MoreAbout>
      </section>

      <section className="home-panel">
        <h2>{t('AI Disclosure', 'Gebruik van AI')}</h2>
        <p>
          {t(
            'I use an LLM to help me write code faster, but I set the requirements, make the design decisions and review the code.',
            'Ik gebruik een LLM om sneller code te schrijven, maar ik stel de eisen, neem de ontwerpbeslissingen en review de code.'
          )}
        </p>
        <MoreAbout label={t('More about how I use AI', 'Meer over hoe ik AI gebruik')}>
          <p>
            {t(
              "I believe engineers can use AI assistance to get projects to production faster, but only when it's used responsibly. I work iteratively: I start from a strict spec, build in small steps, and review and test the code before moving on, so the result still matches the original intention. Used that way, handing mundane tasks to a coding agent frees up time to dig into documentation and develop other relevant skills.",
              'Ik denk dat engineers met hulp van AI projecten sneller in productie kunnen krijgen, maar alleen als die hulp verantwoord wordt gebruikt. Ik werk iteratief: ik begin met een strikte specificatie, bouw in kleine stappen en review en test de code voordat ik verder ga, zodat het resultaat blijft passen bij de oorspronkelijke bedoeling. Zo gebruikt geeft het uitbesteden van routinetaken aan een coding agent tijd om me in documentatie te verdiepen en andere relevante vaardigheden te ontwikkelen.'
            )}
          </p>
          <p>
            {t(
              'For confidential code or data I use my own local AI setup, so nothing leaves my machine.',
              'Voor vertrouwelijke code of gegevens gebruik ik mijn eigen lokale AI-opstelling, zodat er niets van mijn computer af gaat.'
            )}
          </p>
        </MoreAbout>
      </section>
    </main>
  );
}
