import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

// The pages of the running project, which visitors reach through its project page. Editors also get their tools
// here, in the same row, instead of in the account menu.
const pages = [
  { to: '/activities', label: 'Activities', end: true },
  { to: '/training', label: 'Training', end: true },
  { to: '/training/plans', label: 'Plans' }
];
const tools = [
  { to: '/activities/upload', label: 'Upload' },
  { to: '/activities/corrections', label: 'Corrections' },
  { to: '/activities/heart-rate', label: 'Heart rate' }
];

export default function RunningNav() {
  const { canEdit } = useAuth();
  const links = canEdit ? [...pages, ...tools.map((tool, index) => ({ ...tool, first: index === 0 }))] : pages;

  return (
    <nav className="running-nav" aria-label="Running">
      <ul>
        {links.map((link) => (
          <li key={link.to} className={link.first ? 'running-nav__tools' : undefined}>
            <NavLink to={link.to} end={link.end}>{link.label}</NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
