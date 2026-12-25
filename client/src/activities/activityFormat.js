// How activities are written on the screen. The API names sports the way the watch does ("fitness_equipment").

const sportNames = {
  running: 'Run',
  walking: 'Walk',
  hiking: 'Hike',
  cycling: 'Ride',
  fitness_equipment: 'Gym session',
  training: 'Training',
  kayaking: 'Kayak trip'
};

/** "running" + "treadmill" as "Treadmill run", "fitness_equipment" as "Gym session", anything else readable. */
export function sportName(sport, subSport) {
  if (sport === 'running' && subSport === 'treadmill') return 'Treadmill run';
  const name = sportNames[sport] ?? sport.replaceAll('_', ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * Pete Pfitzinger's run types (Advanced Marathoning), from easy to race, as the API names them, in plain words: the
 * site is also for people who don't run. The book's own terms are in runTypeBookName.
 */
export const runTypes = [
  ['recovery', 'Recovery run'],
  ['recovery_speed', 'Recovery run + sprints'],
  ['general_aerobic', 'Easy run'],
  ['general_aerobic_speed', 'Easy run + sprints'],
  ['medium_long', 'Mid-long run'],
  ['long', 'Long run'],
  ['marathon_pace', 'Race-pace run'],
  ['lactate_threshold', 'Tempo run'],
  ['vo2max', 'Intervals'],
  ['tune_up_race', 'Test race'],
  ['dress_rehearsal', 'Race rehearsal'],
  ['race', 'Race']
];

const runTypeNames = new Map([...runTypes, ['rest', 'Rest']]);

/** "lactate_threshold" as "Tempo run". */
export const runTypeName = (code) => runTypeNames.get(code) ?? code.replaceAll('_', ' ');

const bookNames = {
  recovery: 'Recovery',
  recovery_speed: 'Recovery + speed',
  general_aerobic: 'General aerobic',
  general_aerobic_speed: 'General aerobic + speed',
  medium_long: 'Medium-long',
  long: 'Long',
  marathon_pace: 'Marathon pace',
  lactate_threshold: 'Lactate threshold',
  vo2max: 'VO2max',
  tune_up_race: 'Tune-up race',
  dress_rehearsal: 'Dress rehearsal',
  race: 'Race'
};

/** The book's term ("Lactate threshold"), for the small print; null for a rest day. */
export const runTypeBookName = (code) => bookNames[code] ?? null;

/** The short names in the calendar, in plain words; rest days stay empty. "+": with short sprints. */
const runTypeCodes = {
  rest: '',
  recovery: 'Recovery',
  recovery_speed: 'Recovery+',
  general_aerobic: 'Easy',
  general_aerobic_speed: 'Easy+',
  medium_long: 'Mid-long',
  long: 'Long',
  marathon_pace: 'Race pace',
  lactate_threshold: 'Tempo',
  vo2max: 'Intervals',
  tune_up_race: 'Test race',
  dress_rehearsal: 'Rehearsal',
  race: 'Race'
};

export const runTypeCode = (code) => runTypeCodes[code] ?? code;

const runTypeFamilies = {
  recovery: 'recovery',
  recovery_speed: 'recovery',
  general_aerobic: 'aerobic',
  general_aerobic_speed: 'aerobic',
  medium_long: 'long',
  long: 'long',
  marathon_pace: 'marathon',
  dress_rehearsal: 'marathon',
  lactate_threshold: 'threshold',
  vo2max: 'vo2max',
  tune_up_race: 'race',
  race: 'race'
};

/** The calendar's colour for a run type: run types that train the same thing share one. */
export const runTypeFamily = (code) => runTypeFamilies[code] ?? 'rest';

/** 8810 as "8.81 km". */
export const formatDistance = (metres) => `${(metres / 1000).toFixed(2)} km`;

/** 12437 as "12.4 km", 812 as "0.8 km": for titles and the list. */
export const formatKilometres = (metres) => `${(metres / 1000).toFixed(1)} km`;

/** The sports where speed is shown as pace (minutes per km) and cadence counts both feet. */
export const isOnFoot = (sport) => ['running', 'walking', 'hiking'].includes(sport);

/** My own title, otherwise "Run · 12.4 km" (or only "Treadmill run" while its distance is unknown). */
export function activityTitle(activity) {
  if (activity.title) return activity.title;
  const name = sportName(activity.sport, activity.subSport);
  return activity.distanceM ? `${name} · ${formatKilometres(activity.distanceM)}` : name;
}

/** "morning" as "Morning". */
export const dayPartName = (dayPart) => dayPart.charAt(0).toUpperCase() + dayPart.slice(1);

/** 312 seconds per km as "5:12 /km". */
export function formatPace(secondsPerKm) {
  const total = Math.round(secondsPerKm);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')} /km`;
}

/** Pace for sports on foot ("5:12 /km"), speed for the others ("24.3 km/h"); null without a distance. */
export function formatSpeed(sport, metres, seconds) {
  if (!metres || !seconds) return null;
  return isOnFoot(sport) ? formatPace(seconds / (metres / 1000)) : `${((metres / seconds) * 3.6).toFixed(1)} km/h`;
}

/** 3735 as "1:02:15", 2710 as "45:10". */
export function formatDuration(seconds) {
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}
