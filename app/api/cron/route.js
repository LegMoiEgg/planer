import { redis, KEYS, authorized, json, unauthorized, sendToAll } from "@/lib/server";

export const dynamic = "force-dynamic";

// Wird von cron-job.org jede Minute aufgerufen.
// Verschickt alle Erinnerungen, die seit dem letzten Lauf fällig geworden sind.
const MAX_CATCH_UP = 6 * 60 * 60 * 1000; // nach Ausfall höchstens 6 Std. nachholen

export async function GET(request) {
  if (!authorized(request)) return unauthorized();
  const r = redis();
  const now = Date.now();

  const [rawSchedule, rawLast] = await Promise.all([r.get(KEYS.schedule), r.get(KEYS.lastRun)]);
  const schedule = typeof rawSchedule === "string" ? JSON.parse(rawSchedule) : rawSchedule || [];
  const lastRun = Math.max(Number(rawLast) || now - 2 * 60 * 1000, now - MAX_CATCH_UP);

  await r.set(KEYS.lastRun, now);

  const due = schedule.filter((e) => e.at > lastRun && e.at <= now);
  let sent = 0;
  for (const entry of due) {
    const res = await sendToAll({ title: entry.title, body: entry.body, tag: entry.tag });
    sent += res.sent;
  }
  return json({ ok: true, due: due.length, sent });
}

export const POST = GET;
