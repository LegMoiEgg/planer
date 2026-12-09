import { authorized, json, unauthorized, sendToAll } from "@/lib/server";

export const dynamic = "force-dynamic";

// Schickt sofort eine Test-Benachrichtigung an alle Geräte
export async function POST(request) {
  if (!authorized(request)) return unauthorized();
  try {
    const res = await sendToAll({ title: "Planer 🔔", body: "Test erfolgreich – Benachrichtigungen funktionieren!", tag: "test" });
    return json({ ok: true, ...res });
  } catch (err) {
    return json({ error: err.message }, 500);
  }
}
