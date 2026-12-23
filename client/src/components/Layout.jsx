import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import AccessibilityBar from './AccessibilityBar.jsx';
import NavMenu from './NavMenu.jsx';
import Notice from './Notice.jsx';

// Page order for the scroll cue: each page links to the next one, looping back to home.
const pages = [
  { path: '/', bodyClass: 'page-landing', label: 'Home' },
  { path: '/whoami', bodyClass: 'page-whoami', label: 'Who Am I' },
  { path: '/blog', bodyClass: 'page-blog', label: 'Blog' },
  { path: '/projects', bodyClass: 'page-projects', label: 'Projects' },
  { path: '/contact', bodyClass: 'page-contact', label: 'Contact' }
];

export default function Layout() {
  const { pathname } = useLocation();
  // A detail page such as /projects/3 belongs to /projects: same background, same next page. So does a playable
  // project under /play.
  const section = pathname.split('/')[1];
  const index = pages.findIndex((page) => page.path === `/${section === 'play' ? 'projects' : section}`);
  const current = pages[index] ?? pages[0];
  const next = pages[(Math.max(index, 0) + 1) % pages.length];

  // The page gradients in styles.css are keyed on a class on <body>.
  useEffect(() => {
    pages.forEach((page) => document.body.classList.remove(page.bodyClass));
    document.body.classList.add(current.bodyClass);
  }, [current.bodyClass]);

  // Braces, so nothing is returned: newer browsers return a Promise from scrollTo, which React can't handle here.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  return (
    <>
      {/* First on the page, so keyboard users can skip the bar and the menu (WCAG 2.4.1). */}
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <AccessibilityBar />

      <Link to="/" className="brand-logo" aria-label="Vulpen Design, go to the home page">
        {/* Logo mark: a terminal console, black with a white border and a ">_" prompt. */}
        <svg className="brand-logo__mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
          <rect x="1.25" y="1.25" width="37.5" height="37.5" rx="9" fill="#0b0f14" stroke="#ffffff" strokeWidth="2.5" />
          <path
            d="M11 13 L18 20 L11 27"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect className="brand-logo__cursor" x="21" y="25" width="9" height="3.2" rx="1.6" fill="#ffffff" />
        </svg>
        <span className="brand-logo__text" aria-hidden="true">
          <span className="brand-logo__name">VULPEN</span>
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
          <span className="brand-logo__sub">design</span>
        </span>
      </Link>

      <NavMenu />
      <Notice />

      <div className="route-fade" id="content" tabIndex={-1} key={pathname}>
        <Outlet />
      </div>

      <Link className="scroll-cue" to={next.path} aria-label={`Continue to ${next.label}`} />

      <footer className="site-footer">
        <p>© 2026 Vulpen Design. All rights reserved. Running in Docker containers on Azure.</p>
      </footer>
    </>
  );
}
