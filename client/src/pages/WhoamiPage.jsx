import { Link } from 'react-router-dom';
import Picture from '../components/Picture.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useT } from '../language.js';
import profilePicture from '../profile.jpg';

// Every text as [English, Dutch].
const skills = [
  { field: ['Programming', 'Programmeren'], items: ['Java, C#, JavaScript, Python, SQL, C++', 'Java, C#, JavaScript, Python, SQL, C++'] },
  { field: ['Full stack', 'Full stack'], items: ['React, ASP.NET Core, SQL Server, HTML & CSS', 'React, ASP.NET Core, SQL Server, HTML & CSS'] },
  {
    field: ['Cybersecurity', 'Cybersecurity'],
    items: ['Supply chain security, local LLMs, self-hosting', "Supply-chainbeveiliging, lokale LLM's, self-hosting"]
  },
  {
    field: ['Data', 'Data'],
    items: ['Data analysis, machine learning, statistical modeling', 'Data-analyse, machine learning, statistische modellen']
  },
  { field: ['DevOps', 'DevOps'], items: ['Docker, GitHub Actions, Azure, Kubernetes', 'Docker, GitHub Actions, Azure, Kubernetes'] },
  { field: ['Accessibility', 'Toegankelijkheid'], items: ['WCAG, semantic HTML, ARIA', 'WCAG, semantische HTML, ARIA'] },
  {
    field: ['Games', 'Games'],
    items: ['Game and quest design, plugins, DirectX 11', 'Game- en questdesign, plugins, DirectX 11']
  }
];

/** Work and education, newest first. */
const background = [
  {
    title: ['Freelance web developer', 'Freelance webdeveloper'],
    place: ['Self-employed', 'Zelfstandig'],
    period: ['January 2024 - present', 'januari 2024 - heden'],
    text: [
      'Alongside my studies I help websites meet accessibility standards (WCAG) and security standards (OWASP).',
      'Naast mijn studie help ik websites te voldoen aan toegankelijkheidsnormen (WCAG) en beveiligingsnormen (OWASP).'
    ]
  },
  {
    title: ['BSc Software Engineering', 'BSc Software Engineering'],
    place: ['The Hague University of Applied Sciences', 'De Haagse Hogeschool'],
    period: ['September 2022 - present', 'september 2022 - heden'],
    text: [
      'I study the theory and practice of software development, with minors in psychology and digital ethics.',
      'Ik studeer de theorie en praktijk van softwareontwikkeling, met minors in psychologie en digitale ethiek.'
    ]
  },
  {
    title: ['Game developer', 'Gamedeveloper'],
    place: ['Minecraft server with around 1,000 monthly players', "Minecraft-server met zo'n 1.000 spelers per maand"],
    period: ['June 2020 - March 2022', 'juni 2020 - maart 2022'],
    text: [
      'I added new plugins, fixed bugs on the test and live servers, and helped with quest design and the roadmap. My focus was on reducing technical debt, and many of the systems I built are still in use.',
      'Ik voegde nieuwe plugins toe, loste bugs op op de test- en liveservers en hielp mee aan het questdesign en de roadmap. Ik richtte me op het verminderen van technische schuld, en veel van de systemen die ik bouwde worden nog steeds gebruikt.'
    ]
  },
  {
    title: ['History (BA)', 'Geschiedenis (BA)'],
    place: ['Leiden University', 'Universiteit Leiden'],
    period: ['2018 - 2022', '2018 - 2022'],
    text: [
      'I attended the bachelor\'s programme in History and specialized in the history of nomadic peoples. It taught me to research thoroughly, question my sources and explain complex subjects clearly.',
      'Ik heb de bachelor Geschiedenis gevolgd en me gespecialiseerd in de geschiedenis van nomadische volken. Daar leerde ik grondig onderzoek te doen, mijn bronnen kritisch te bekijken en ingewikkelde onderwerpen helder uit te leggen.'
    ]
  }
];

export default function WhoamiPage() {
  const t = useT();
  useDocumentTitle(t('Who Am I', 'Wie ben ik'));

  return (
    <main className="page-content profile-page">
      <div className="profile-layout">
        <div className="profile-frame">
          <Picture className="profile-image" src={profilePicture}
            alt={t('Yannick, smiling outdoors on a sunny day', 'Yannick, lachend buiten op een zonnige dag')} />
        </div>
        <div className="profile-copy">
          <h1>{t('Who am I?', 'Wie ben ik?')}</h1>
          <p>
            {t(
              "I'm Yannick, a full stack developer with a strong interest in cybersecurity, data analysis and visualization. I like building software that keeps systems safe and turns raw data into insights people can actually read.",
              'Ik ben Yannick, een full stack developer met een sterke interesse in cybersecurity, data-analyse en visualisatie. Ik bouw graag software die systemen veilig houdt en ruwe data omzet in inzichten die mensen echt kunnen lezen.'
            )}
          </p>
          <p>
            {t(
              "Away from the keyboard you'll usually find me outside, hiking or running. I write about that, and whatever else keeps me busy, on my ",
              'Als ik niet achter het toetsenbord zit, ben ik meestal buiten aan het wandelen of hardlopen. Daarover, en over wat me verder bezighoudt, schrijf ik op mijn '
            )}
            <Link to="/blog" className="text-link">blog</Link>.
          </p>
        </div>
      </div>

      <section>
        <h2>{t('Skills', 'Vaardigheden')}</h2>
        <dl className="skills">
          {skills.map(({ field, items }) => (
            <div className="skills__row" key={field[0]}>
              <dt>{t(...field)}</dt>
              <dd>{t(...items)}</dd>
            </div>
          ))}
        </dl>
        <p>
          {t("You can see what I've built on the ", 'Wat ik heb gebouwd, zie je op de pagina ')}
          <Link to="/projects" className="text-link">{t('Projects', 'Projecten')}</Link>
          {t(' page.', '.')}
        </p>
      </section>

      <section>
        <h2>{t('Background', 'Achtergrond')}</h2>
        {background.map(({ title, place, period, text }) => (
          <article className="background-entry" key={title[0]}>
            <h3>{t(...title)}</h3>
            <p className="background-entry__place">{t(...place)} · {t(...period)}</p>
            <p>{t(...text)}</p>
          </article>
        ))}
        <p>
          {t(
            'Before and during my studies I worked for several years in a supermarket and in a restaurant kitchen, where I first learned to keep calm under pressure and work as part of a team.',
            'Voor en tijdens mijn studie werkte ik een aantal jaren in een supermarkt en in een restaurantkeuken. Daar leerde ik voor het eerst kalm te blijven onder druk en in een team te werken.'
          )}
        </p>
        <p>{t('I speak Dutch and English, both at C2 level.', 'Ik spreek Nederlands en Engels, allebei op C2-niveau.')}</p>
      </section>

      <section>
        <h2>{t('Get in touch', 'Contact opnemen')}</h2>
        <p>
          {t('Have a question or an idea? Send me a message through ', 'Heb je een vraag of een idee? Stuur me een bericht via ')}
          <Link to="/contact" className="text-link">Contact</Link>
          {t(', or look at my code on ', ', of bekijk mijn code op ')}
          <a href="https://github.com/YannickHBO" className="text-link" target="_blank" rel="noreferrer">
            GitHub<span className="is-visually-hidden"> {t('(opens in a new tab)', '(opent in een nieuw tabblad)')}</span>
          </a>.
        </p>
      </section>
    </main>
  );
}
