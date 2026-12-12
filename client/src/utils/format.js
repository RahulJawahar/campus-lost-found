// Item dates are stored as midnight UTC ("2026-12-10" -> 2026-12-10T00:00:00Z), so they are
// shown in UTC too; otherwise users west of UTC would see the previous day.
export function formatItemDate(iso) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "2026-12-10T00:00:00.000Z" -> "2026-12-10", the format <input type="date"> expects. */
export const toDateInput = (iso) => (iso ? iso.slice(0, 10) : '');

/** Formats a real timestamp (e.g. resolvedAt) in the user's own time zone, same style as item dates. */
export function formatTimestamp(iso) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
