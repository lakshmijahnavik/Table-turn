// Bookings are shown in the restaurants' timezone (India), whatever the visitor's laptop says.
const TIME_ZONE = 'Asia/Kolkata';

export function formatDateTime(value) {
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: TIME_ZONE });
}

// "YYYY-MM-DD" in India, `plusDays` days from today (or from the given moment).
export function dayString(plusDays = 0, from = Date.now()) {
  const date = new Date(new Date(from).getTime() + plusDays * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(date);
}

// Estimates are rough, so we show them rounded up to the next 5 minutes.
export function formatWait(minutes) {
  if (minutes === null || minutes === undefined) return 'Ask the staff';
  if (minutes === 0) return 'No wait expected';
  return `About ${Math.ceil(minutes / 5) * 5} min`;
}
