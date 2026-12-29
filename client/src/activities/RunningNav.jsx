import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { getActivities } from '../api/activities.js';
import { getPlans } from '../api/plans.js';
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

// What a visitor can see, asked once per visit: a tab leading only to "not public yet" stays hidden. Training and Plans
// both show the published plans.
let published = null;

function loadPublished() {
  published ??= Promise.all([getActivities(undefined, { take: 1 }), getPlans()])
    .then(([activities, plans]) => ({ activities: activities.totalCount > 0, plans: plans.length > 0 }))
    .catch(() => {
      published = null; // Try again on the next page; until then, show every tab.
      return { activities: true, plans: true };
    });
  return published;
}

/** null while unknown: the tabs that may be empty wait until it is known. */
function usePublished(ask) {
  const [found, setFound] = useState(null);
  useEffect(() => {
    if (!ask) return undefined;
    let current = true;
    loadPublished().then((result) => { if (current) setFound(result); });
    return () => { current = false; };
  }, [ask]);
  return ask ? found : { activities: true, plans: true };
}

export default function RunningNav() {
  const t = useT();
  const { canEdit } = useAuth();
  const { demo, paths } = useDataSource();
  const tour = useDemo();
  const { pathname } = useLocation();
  const next = demo && tour ? tourSteps.find((step) => !tour.done.has(step.key)) : null;
  const hinted = next && next.path !== pathname ? next.path : null;
  const shown = usePublished(!demo && !canEdit);
  const pages = [
    { to: paths.activities, label: ['Activities', 'Activiteiten'], end: true, has: shown?.activities },
    { to: paths.training, label: ['Training', 'Training'], end: true, has: shown?.plans },
    { to: paths.plans, label: ['Plans', "Schema's"], has: shown?.plans }
  ].filter((page) => page.has || page.to === pathname); // The page you are on keeps its tab.
  // The overview (/running) only has my real runs: the demo has no overview of its own, so there its tab leads back out
  // of the demo. Outside the demo the last tab leads into it.
  const overview = { to: '/running', label: ['Overview', 'Overzicht'], end: true };
  let links = demo
    ? [overview, ...pages]
    : [overview, ...pages, { to: '/training/demo/activities', label: ['Demo', 'Demo'] }];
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
