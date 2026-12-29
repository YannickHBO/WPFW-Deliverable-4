import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import AccessibilityBar from './AccessibilityBar.jsx';
import NavMenu from './NavMenu.jsx';
import Notice from './Notice.jsx';
import HandwritingToggle from './HandwritingToggle.jsx';
import { logoName, logoSub } from './logoLettering.js';
import { useT } from '../language.js';

// Page order for the scroll cue: each page links to the next one, looping back to home.
const pages = [
  { path: '/', label: ['Home', 'Home'] },
  { path: '/whoami', label: ['Who Am I', 'Wie ben ik'] },
  { path: '/projects', label: ['Projects', 'Projecten'] },
  { path: '/blog', label: ['Blog', 'Blog'] },
  { path: '/contact', label: ['Contact', 'Contact'] }
];

/** A word of the logo in my handwriting (logoLettering.js), sized in em like the text it replaces. */
function Lettering({ shape }) {
  return (
    <svg
      className="brand-logo__lettering"
      viewBox={`0 0 ${shape.width} 1000`}
      style={{ width: `${shape.width / 1000}em`, '--stroke': `${shape.stroke}px` }}
      fill="currentColor"
      stroke="currentColor"
      strokeLinejoin="round"
      focusable="false"
    >
      <path d={shape.d} />
    </svg>
  );
}

export default function Layout() {
  const t = useT();
  const { pathname } = useLocation();
  // A detail page such as /projects/3 belongs to /projects: the same next page. So does a playable project under
  // /play.
  const section = pathname.split('/')[1];
  const index = pages.findIndex((page) => page.path === `/${section === 'play' ? 'projects' : section}`);
  const next = pages[(Math.max(index, 0) + 1) % pages.length];

  // Braces, so nothing is returned: newer browsers return a Promise from scrollTo, which React can't handle here.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  return (
    <>
      {/* First on the page, so keyboard users can skip the bar and the menu (WCAG 2.4.1). */}
      <a className="skip-link" href="#content">
        {t('Skip to content', 'Naar de inhoud')}
      </a>
      <AccessibilityBar />

      <Link to="/" className="brand-logo" aria-label={t('Vulpen Design, go to the home page', 'Vulpen Design, naar de homepage')}>
        {/* Logo mark: a terminal console as a crystal, black with a white border and a ">_" prompt (as favicon.svg). */}
        <svg className="brand-logo__mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
          <polygon
            points="8.25,1.25 36.25,1.25 38.75,3.75 38.75,29.75 29.75,38.75 4.75,38.75 1.25,35.25 1.25,8.25"
            fill="#0b0f14"
            stroke="#ffffff"
            strokeWidth="2.5"
          />
          <path d="M11 13 L18 20 L11 27" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinejoin="miter" />
          <rect className="brand-logo__cursor" x="21" y="25" width="9" height="3.2" fill="#ffffff" />
        </svg>
        <span className="brand-logo__text" aria-hidden="true">
          <span className="brand-logo__name">
            <Lettering shape={logoName} />
          </span>
          {/* A fountain pen nib that draws the line under the name. The slit and the round hole are cut out. */}
          <svg className="brand-logo__pen" viewBox="0 0 100 12" focusable="false">
            <path d="M1 6 H73" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <path
              fill="currentColor"
              fillRule="evenodd"
              d="M78 6 C82 5 84 0.6 89 0.6 L94 2.6 V9.4 L89 11.4 C84 11.4 82 7 78 6 Z M83 5.5 V6.5 H87.2 A1.7 1.7 0 1 0 87.2 5.5 Z"
            />
            <rect x="95.4" y="2.6" width="3.2" height="6.8" rx="1" fill="currentColor" />
          </svg>
          <span className="brand-logo__sub">
            <Lettering shape={logoSub} />
          </span>
        </span>
      </Link>

      <NavMenu />
      <Notice />

      <div className="route-fade" id="content" tabIndex={-1} key={pathname}>
        <Outlet />
      </div>

      <Link className="scroll-cue" to={next.path} aria-label={t(`Continue to ${next.label[0]}`, `Verder naar ${next.label[1]}`)}>
        <span className="scroll-cue__arrow" aria-hidden="true">↓</span>
      </Link>

      <footer className="site-footer">
        <p>
          {t(
            '© 2026 Vulpen Design. All rights reserved. Running in Docker containers on Azure.',
            '© 2026 Vulpen Design. Alle rechten voorbehouden. Draait in Docker-containers op Azure.'
          )}
        </p>
      </footer>
      <HandwritingToggle />
    </>
  );
}
