import { redis, KEYS, authorized, json, unauthorized } from "@/lib/server";

export const dynamic = "force-dynamic";

// Speichert das Push-Abo dieses Geräts
export async function POST(request) {
  if (!authorized(request)) return unauthorized();
  const { subscription } = await request.json();
  if (!subscription?.endpoint) return json({ error: "Kein Abo übergeben" }, 400);
  await redis().hset(KEYS.subs, { [subscription.endpoint]: JSON.stringify(subscription) });
  return json({ ok: true });
}

// Entfernt das Push-Abo dieses Geräts
export async function DELETE(request) {
  if (!authorized(request)) return unauthorized();
  const { endpoint } = await request.json();
  if (endpoint) await redis().hdel(KEYS.subs, endpoint);
  return json({ ok: true });
}
