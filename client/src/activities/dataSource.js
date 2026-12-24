import { createContext, useContext } from 'react';
import { getActivity, getActivityStreams } from '../api/activities.js';
import { createEvent, deleteEvent, updateEvent } from '../api/events.js';
import { setDayNote } from '../api/plans.js';

/**
 * Where the plan's panel reads a run and saves an event or a note: the real API, or the demo, which keeps the visitor's changes
 * in the browser (TrainingDemoPage). In the demo, nothing offers to edit, publish or delete a real activity.
 */
export const DataSource = createContext({
  demo: false, getActivity, getActivityStreams, createEvent, updateEvent, deleteEvent, setDayNote
});

export const useDataSource = () => useContext(DataSource);
