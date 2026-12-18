// How distances and times read on screen.

/** "180 m", "1.2 km", "12 km". Rounded to what a walker can use. */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '–';
  if (meters < 950) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  const km = meters / 1000;
  return km < 9.95 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

/** A duration as a number and a unit: { value: "2:12", unit: "hrs" } or { value: "45", unit: "min" }. */
export function formatDuration(seconds: number): { value: string; unit: string } {
  const minutes = Math.max(0, Math.round(seconds / 60));
  if (minutes < 60) return { value: `${minutes}`, unit: 'min' };
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return { value: `${h}:${m.toString().padStart(2, '0')}`, unit: h === 1 && m === 0 ? 'hr' : 'hrs' };
}

/** Wall-clock time `seconds` from `now`, as "13:54". */
export function formatClock(now: Date, seconds: number): string {
  const at = new Date(now.getTime() + Math.max(0, seconds) * 1000);
  return `${at.getHours().toString().padStart(2, '0')}:${at.getMinutes().toString().padStart(2, '0')}`;
}
