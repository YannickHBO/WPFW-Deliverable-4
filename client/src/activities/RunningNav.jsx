import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useDataSource } from './dataSource.js';
import { tourSteps, useDemo } from './demoState.js';
import { useT } from '../language.js';

// The pages of the running project, which visitors reach through its project page. Editors also get their tools
// here, in the same row, instead of in the account menu. In the demo the row stays inside the demo (the upload is on
// its activities page), and the tab where the tour's next step happens lights up.
const tools = [
  { to: '/activities/upload', label: ['Upload', 'Uploaden'] },
  { to: '/activities/corrections', label: ['Corrections', 'Correcties'] },
  { to: '/activities/heart-rate', label: ['Heart rate', 'Hartslag'] }
];

export default function RunningNav() {
  const t = useT();
  const { canEdit } = useAuth();
  const { demo, paths } = useDataSource();
  const tour = useDemo();
  const { pathname } = useLocation();
  const next = demo && tour ? tourSteps.find((step) => !tour.done.has(step.key)) : null;
  const hinted = next && next.path !== pathname ? next.path : null;
  const pages = [
    { to: paths.activities, label: ['Activities', 'Activiteiten'], end: true },
    { to: paths.training, label: ['Training', 'Training'], end: true },
    { to: paths.plans, label: ['Plans', "Schema's"] }
  ];
  // The overview (/running) only has my real runs: the demo has no overview of its own. Outside the demo the last
  // tab leads into it.
  let links = demo
    ? pages
    : [{ to: '/running', label: ['Overview', 'Overzicht'], end: true }, ...pages, { to: '/training/demo/activities', label: ['Demo', 'Demo'] }];
  if (!demo && canEdit) links = [...links, ...tools.map((tool, index) => ({ ...tool, first: index === 0 }))];

  return (
    <nav className="running-nav" aria-label={t('Running', 'Hardlopen')}>
      <ul>
        {links.map((link) => (
          <li key={link.to} className={link.first ? 'running-nav__tools' : undefined}>
            <NavLink to={link.to} end={link.end} className={link.to === hinted ? 'is-hinted' : undefined}>
              {t(...link.label)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
