import { getLanguage } from './language.js';

// Formatting of API values for the screen. Dates are shown as ISO 8601 (year-month-day) everywhere, in both languages:
// one order that can't be misread, the same as the API sends them. Split by hand, so they never shift by a timezone.
// Called while a component renders, so they follow the language that component uses (useT, language.js).

/** The locale for the browser's own formatting: names of weekdays and decimal separators. */
const locale = () => (getLanguage() === 'nl' ? 'nl-NL' : 'en-US');

/**
 * A number with a fixed number of decimals, with a decimal comma in Dutch: 5.2 or 5,2. No thousands separators, so it
 * reads the same as before in English.
 */
export const formatDecimal = (value, digits) =>
  value.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });

/** At most maxDigits decimals, without zeros at the end: 2.5 or 2,5, and 3 for 3.00. */
export const formatNumber = (value, maxDigits) =>
  value.toLocaleString(locale(), { maximumFractionDigits: maxDigits, useGrouping: false });

/** "2026-11-01T18:00:00" or "2026-11-01" as "2026-11-01". */
export const formatDate = (isoDate) => isoDate.slice(0, 10);

/** "2024-12-01" as "2024-12". Used for projects, whose dates are month precision. */
export const formatMonthYear = (isoDate) => isoDate.slice(0, 7);

/** "2026-11-01" as "Sun" ("zo"), or with long: true as "Sunday" ("zondag"). */
export function formatWeekday(isoDate, { long = false } = {}) {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(locale(), { weekday: long ? 'long' : 'short' });
}

/**
 * "2026-05-11" as "11 May 2026" ("11 mei 2026"): only where one date is read on its own, like the week under the
 * cursor of a chart; lists and tables keep ISO. The day first in both languages, never the month.
 */
export function formatLongDate(isoDate) {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number);
  return `${day} ${new Date(year, month - 1, day).toLocaleDateString(locale(), { month: 'long' })} ${year}`;
}

/** "2026-11-01" as "Sunday 2026-11-01": for a single day, where the weekday helps. */
export const formatDayDate = (isoDate) => `${formatWeekday(isoDate, { long: true })} ${formatDate(isoDate)}`;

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
