import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useGoWithNotice } from './Notice.jsx';

/** The role that says most about what the account can do. An Editor or Admin also has the role Gast. */
const mainRole = (roles) => ['Admin', 'Editor', 'Gast'].find((role) => roles.includes(role));

/**
 * The account part of the menu: Sign in (that page also links to registration), or who is signed in and Sign out. An
 * Editor or Admin also gets the pages for the activities that aren't in the menu.
 */
export default function AccountMenu() {
  const { user, canEdit, logout } = useAuth();
  const goTo = useGoWithNotice();

  if (user === undefined) return null; // Still asking the API: don't show "Sign in" for a moment.

  if (user === null) {
    return (
      <li className="nav-account">
        <NavLink to="/login">Sign in</NavLink>
      </li>
    );
  }

  async function handleLogout() {
    try {
      await logout();
      goTo('/', 'You are signed out.');
    } catch {
      goTo('/', 'Signing out did not work, so you are still signed in. Wait a moment and try again.');
    }
  }

  return (
    <li className="nav-account">
      <p>
        Signed in as <strong>{user.email}</strong>
        <br />
        Role: <strong>{mainRole(user.roles)}</strong>
      </p>
      {canEdit && (
        <ul className="nav-account__links">
          <li><NavLink to="/activities/upload">Upload activities</NavLink></li>
          <li><NavLink to="/activities/corrections">Distance corrections</NavLink></li>
        </ul>
      )}
      <button type="button" className="button" onClick={handleLogout}>
        Sign out
      </button>
    </li>
  );
}
