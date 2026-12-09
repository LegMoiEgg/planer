// Gemeinsame Helfer für die API-Routen (läuft nur auf dem Server)
import { Redis } from "@upstash/redis";
import * as webpush from "web-push";

let redisClient = null;

export function redis() {
  if (!redisClient) {
    const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
    if (!url || !token) throw new Error("Redis ist nicht eingerichtet (UPSTASH_REDIS_REST_URL / _TOKEN fehlen).");
    redisClient = new Redis({ url, token });
  }
  return redisClient;
}

export const KEYS = {
  schedule: "planer:schedule", // Liste der kommenden Erinnerungen
  subs: "planer:subs", // Hash: endpoint -> Push-Abo
  lastRun: "planer:lastRun", // Zeitpunkt des letzten Cron-Laufs (ms)
};

// Prüft den geheimen Schlüssel (Header "x-app-secret", "Authorization: Bearer …" oder ?key=…)
export function authorized(request) {
  const secret = process.env.APP_SECRET;
  if (!secret) return false;
  const url = new URL(request.url);
  const bearer = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const given = request.headers.get("x-app-secret") || bearer || url.searchParams.get("key") || "";
  if (given.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i++) diff |= given.charCodeAt(i) ^ secret.charCodeAt(i);
  return diff === 0;
}

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export function unauthorized() {
  return json({ error: "Falscher oder fehlender Schlüssel" }, 401);
}

let vapidReady = false;
export function push() {
  if (!vapidReady) {
    const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env;
    const subject = process.env.VAPID_SUBJECT || "mailto:planer@example.com";
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) throw new Error("VAPID-Schlüssel fehlen.");
    webpush.setVapidDetails(subject, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    vapidReady = true;
  }
  return webpush;
}

// Schickt eine Nachricht an alle gespeicherten Geräte, entfernt abgelaufene Abos
export async function sendToAll(payload) {
  const r = redis();
  const subs = (await r.hgetall(KEYS.subs)) || {};
  const wp = push();
  let sent = 0;
  for (const [endpoint, raw] of Object.entries(subs)) {
    const sub = typeof raw === "string" ? JSON.parse(raw) : raw;
    try {
      await wp.sendNotification(sub, JSON.stringify(payload), { TTL: 60 * 60 * 12, urgency: "high" });
      sent++;
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) await r.hdel(KEYS.subs, endpoint);
      else console.error("Push fehlgeschlagen", err.statusCode || "", err.body || err.message);
    }
  }
  return { sent, devices: Object.keys(subs).length };
}
