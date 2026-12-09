import { redis, KEYS, authorized, json, unauthorized } from "@/lib/server";

export const dynamic = "force-dynamic";

// Die App schickt hier die Liste aller kommenden Erinnerungen (nur Zeitpunkt + Text).
// Alle anderen Daten bleiben im localStorage auf dem Handy.
export async function POST(request) {
  if (!authorized(request)) return unauthorized();
  const { schedule } = await request.json();
  if (!Array.isArray(schedule)) return json({ error: "schedule fehlt" }, 400);

  const clean = schedule
    .filter((e) => e && Number.isFinite(e.at) && typeof e.title === "string")
    .slice(0, 2000)
    .map((e) => ({
      at: Math.round(e.at),
      title: e.title.slice(0, 120),
      body: String(e.body || "").slice(0, 240),
      tag: String(e.tag || "").slice(0, 120),
    }))
    .sort((a, b) => a.at - b.at);

  await redis().set(KEYS.schedule, JSON.stringify(clean));
  return json({ ok: true, count: clean.length });
}
