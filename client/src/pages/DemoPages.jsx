import { useMemo } from 'react';
import { DataSource } from '../activities/dataSource.js';
import { demoSource, savedState } from '../activities/demoState.js';
import { getDemoStart } from '../api/demo.js';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import ActivitiesPage from './ActivitiesPage.jsx';
import ActivityPage from './ActivityPage.jsx';
import PlansPage from './PlansPage.jsx';

/**
 * The demo's other pages: the real Activities, activity and Plans pages, on the demo's made-up data with what the
 * visitor did on the calendar (an uploaded sample shows up in the list). They only read: changes are the calendar's.
 */
function WithDemo({ title, children }) {
  const saved = useMemo(savedState, []);
  const start = useApiData(getDemoStart);
  const state = saved ?? (start.status === 'success' ? start.data.state : null);
  const source = useMemo(() => (state ? demoSource(state) : null), [state]);

  if (!source) {
    return (
      <main className="page-content">
        <h1>{title}</h1>
        <LoadMessage status={start.status} what="demo" onRetry={start.reload} />
      </main>
    );
  }
  return <DataSource.Provider value={source}>{children}</DataSource.Provider>;
}

export const DemoActivitiesPage = () => <WithDemo title="Activities"><ActivitiesPage /></WithDemo>;
export const DemoActivityPage = () => <WithDemo title="Activity"><ActivityPage /></WithDemo>;
export const DemoPlansPage = () => <WithDemo title="Plans"><PlansPage /></WithDemo>;
