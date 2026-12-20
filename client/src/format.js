// Formatting of API values for the screen. Dates are split by hand, so they never shift by a timezone.

/** "2026-11-01T18:00:00" or "2026-11-01" as "November 1, 2026". */
export function formatDate(isoDate) {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

/** "2024-12-01" as "December 2024". Used for projects, whose dates are month precision. */
export function formatMonthYear(isoDate) {
  const [year, month] = isoDate.slice(0, 7).split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
}

/** "2026-09-14T11:28:13" as "11:28" (24-hour clock), exactly as stored. */
export const formatTime = (isoDateTime) => isoDateTime.slice(11, 16);

/**
 * A long text has a blank line after its introduction. Lists show only the introduction, the page of the post or
 * project shows everything. A text of one paragraph is all introduction.
 */
export const introduction = (text) => text.split(/\r?\n\s*\n/)[0];

/** The beginning of a text, cut off after a whole word. Used in the project list; the detail page shows everything. */
export function excerpt(text, maxLength = 200) {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  return `${cut.slice(0, cut.lastIndexOf(' '))}...`;
}
