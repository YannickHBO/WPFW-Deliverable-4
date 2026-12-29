import { createContext, useContext } from 'react';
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
  // The visitor's plan is 1 (DemoService); the earlier one is there for its score and doesn't open.
  plan: (id) => (id === 1 ? '/training/demo' : null)
};

/**
 * The tour, in the order I use the feature myself: upload, put the runs on their days, read the grades, note what
 * happened, and compare the plan with the earlier ones. Each step names the page where it happens.
 */
export const tourSteps = [
  { key: 'upload', text: ['Upload the sample files', 'Upload de voorbeeldbestanden'], path: demoPaths.activities },
  { key: 'assign', text: ['Put your new runs on their days', 'Zet je nieuwe loopjes op hun dagen'], path: demoPaths.training },
  { key: 'open', text: ['Open a day to see its grade', 'Open een dag om de beoordeling te zien'], path: demoPaths.training },
  { key: 'note', text: ['Add a note or an event to a day', 'Zet een notitie of gebeurtenis bij een dag'], path: demoPaths.training },
  {
    key: 'score',
    text: ['See how this plan stacked up against your previous plans', 'Bekijk hoe dit schema het deed tegenover je eerdere schema\'s'],
    path: demoPaths.plans
  }
];
export const TOUR_KEY = 'training-demo-tour';

/** The demo's state, plan and tour, shared by its pages (DemoLayout). */
export const DemoContext = createContext(null);
export const useDemo = () => useContext(DemoContext);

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
