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

/** 8810 as "8.81 km". */
export const formatDistance = (metres) => `${(metres / 1000).toFixed(2)} km`;

/** 3735 as "1:02:15", 2710 as "45:10". */
export function formatDuration(seconds) {
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}
