import { getCollection } from 'astro:content';

const weekdayOrder = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Start of today (UTC) — dates in content files are treated as calendar days. */
function today() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/** Announcements that haven't expired, newest first. */
export async function getAnnouncements() {
  const t = today();
  const all = await getCollection('announcements', ({ data }) => !data.expires || data.expires >= t);
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** Weekly gatherings (Sunday first) and upcoming one-time events (soonest first). */
export async function getEvents() {
  const t = today();
  const all = await getCollection('events');
  const weekly = all
    .filter((e) => e.data.repeats === 'weekly')
    .sort((a, b) => weekdayOrder.indexOf(a.data.day!) - weekdayOrder.indexOf(b.data.day!));
  const upcoming = all
    .filter((e) => e.data.repeats === 'once' && (e.data.endDate ?? e.data.date!) >= t)
    .sort((a, b) => a.data.date!.getTime() - b.data.date!.getTime());
  return { weekly, upcoming };
}

const statusOrder = { current: 0, upcoming: 1, past: 2 } as const;

/** Studies: current first, then upcoming, then past (newest first). */
export async function getStudies() {
  const all = await getCollection('studies');
  return all.sort(
    (a, b) =>
      statusOrder[a.data.status] - statusOrder[b.data.status] ||
      (b.data.startDate?.getTime() ?? 0) - (a.data.startDate?.getTime() ?? 0),
  );
}
