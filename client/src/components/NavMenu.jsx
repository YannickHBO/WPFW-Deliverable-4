import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import AccountMenu from './AccountMenu.jsx';
import { useT } from '../language.js';

// Whoami is the name of a command, so it stays the same in Dutch.
const links = [
  { to: '/whoami', label: ['Whoami', 'Whoami'] },
  { to: '/projects', label: ['Projects', 'Projecten'] },
  { to: '/blog', label: ['Blog', 'Blog'] },
  { to: '/contact', label: ['Contact', 'Contact'] }
];

export default function NavMenu() {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const navRef = useRef(null);
  const toggleRef = useRef(null);
  const { pathname } = useLocation();

  // Close the menu after navigating.
  useEffect(() => setIsOpen(false), [pathname]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const onClick = (event) => {
      if (!navRef.current.contains(event.target)) setIsOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        toggleRef.current.focus();
      }
    };

    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  return (
    <nav className="top-nav" aria-label={t('Main navigation', 'Hoofdmenu')} ref={navRef}>
      <button
        ref={toggleRef}
        className="menu-toggle"
        data-crystal="menu-toggle"
        type="button"
        aria-label={t('Toggle navigation', 'Menu openen of sluiten')}
        aria-expanded={isOpen}
        aria-controls="site-nav-menu"
        onClick={() => setIsOpen((open) => !open)}
      >
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
        <span aria-hidden="true"></span>
      </button>

      <ul className={`nav-menu${isOpen ? ' open' : ''}`} id="site-nav-menu" data-crystal="nav-menu">
        {links.map((link) => (
          <li key={link.to}>
            <NavLink to={link.to}>{t(...link.label)}</NavLink>
          </li>
        ))}
        <AccountMenu />
      </ul>
    </nav>
  );
}
