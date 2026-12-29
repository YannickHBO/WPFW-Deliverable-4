import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useGoWithNotice } from './Notice.jsx';
import { both, useT } from '../language.js';

/** The role that says most about what the account can do. An Editor or Admin also has the role Gast. */
const mainRole = (roles) => ['Admin', 'Editor', 'Gast'].find((role) => roles.includes(role));

/**
 * The account part of the menu: Sign in (that page also links to registration), or who is signed in and Sign out.
 */
export default function AccountMenu() {
  const t = useT();
  const { user, logout } = useAuth();
  const goTo = useGoWithNotice();

  if (user === undefined) return null; // Still asking the API: don't show "Sign in" for a moment.

  if (user === null) {
    return (
      <li className="nav-account">
        <NavLink to="/login">{t('Sign in', 'Inloggen')}</NavLink>
      </li>
    );
  }

  async function handleLogout() {
    try {
      await logout();
      goTo('/', both('You are signed out.', 'Je bent uitgelogd.'));
    } catch {
      goTo('/', both(
        'Signing out did not work, so you are still signed in. Wait a moment and try again.',
        'Uitloggen is niet gelukt, dus je bent nog ingelogd. Wacht even en probeer het opnieuw.'
      ));
    }
  }

  return (
    <li className="nav-account">
      <p>
        {t('Signed in as', 'Ingelogd als')} <strong>{user.email}</strong>
        <br />
        {t('Role', 'Rol')}: <strong>{mainRole(user.roles)}</strong>
      </p>
      <button type="button" className="button" onClick={handleLogout}>
        {t('Sign out', 'Uitloggen')}
      </button>
    </li>
  );
}
