const dateTime = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});
const longDateTime = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

const pad = (n: number) => String(n).padStart(2, '0');

/** "0:07", "12:04", "1:02:09": a clock, for timers. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(s % 60)}` : `${minutes}:${pad(s % 60)}`;
}

/** "45s", "12m 04s", "1h 02m": a length, for tables. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  return hours > 0 ? `${hours}h ${pad(minutes)}m` : `${minutes}m ${pad(s % 60)}s`;
}

export const formatMoney = (cents: number) => money.format(cents / 100);
export const formatDateTime = (epochMs: number) => dateTime.format(epochMs);
export const formatLongDateTime = (epochMs: number) => `${longDateTime.format(epochMs)} UTC`;
export const formatCount = (n: number) => n.toLocaleString('en-US');
