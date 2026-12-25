import { createContext, useContext } from 'react';
import { getActivities, getActivity, getActivityStreams } from '../api/activities.js';
import { createEvent, deleteEvent, updateEvent } from '../api/events.js';
import { getPlans, setDayNote } from '../api/plans.js';

/** Where the running pages link to each other. */
export const realPaths = {
  activities: '/activities',
  activity: (id) => `/activities/${encodeURIComponent(id)}`,
  training: '/training',
  plans: '/training/plans',
  plan: (id) => `/training?plan=${encodeURIComponent(id)}`,
  upload: '/activities/upload'
};

export const realSource = {
  demo: false, paths: realPaths, getActivities, getActivity, getActivityStreams, getPlans,
  createEvent, updateEvent, deleteEvent, setDayNote
};

/**
 * Where the running pages read their data and link to: the real API, or the demo (demoState.js), which keeps the
 * visitor's changes in the browser. In the demo, nothing offers to edit, publish or delete a real activity.
 */
export const DataSource = createContext(realSource);

export const useDataSource = () => useContext(DataSource);
