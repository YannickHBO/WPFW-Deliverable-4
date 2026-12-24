import { getDemoPlans, getDemoRun, getDemoRuns, getDemoStreams } from '../api/demo.js';
import { realSource } from './dataSource.js';

// What the visitor changed in the demo, for this tab only: the server keeps nothing. Every demo page reads it.
export const STORAGE_KEY = 'training-demo';

export function savedState() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

/** The demo's pages: the same as the real ones, under /training/demo. */
export const demoPaths = {
  activities: '/training/demo/activities',
  activity: (id) => `/training/demo/activities/${encodeURIComponent(id)}`,
  training: '/training/demo',
  plans: '/training/demo/plans',
  plan: () => '/training/demo'
};

/**
 * The demo as a data source: every read goes to /api/demo with the visitor's state. Saving an event or a note is the
 * calendar's (TrainingDemoPage), which adds those.
 */
export function demoSource(state) {
  return {
    ...realSource,
    demo: true,
    paths: demoPaths,
    getActivity: (signal, id) => getDemoRun(state, id, signal),
    getActivityStreams: (signal, id) => getDemoStreams(state, id, signal),
    getActivities: (signal, query) => getDemoRuns(state, query, signal),
    getPlans: (signal) => getDemoPlans(state, signal)
  };
}
