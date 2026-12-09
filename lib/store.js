// Speichern im localStorage + Sync der Erinnerungszeiten zum Server
import { buildSchedule, todayKey, uid } from "./schedule";

const KEY = "planer:v1";

export const COLORS = ["#E53935", "#FB8C00", "#FFB300", "#43A047", "#00897B", "#1E88E5", "#8E24AA", "#D81B60", "#78909C"];

export const DEFAULT_CATEGORIES = [
  { id: "termine", name: "Termine", emoji: "📅", color: "#E53935" },
  { id: "pflanzen", name: "Pflanzen", emoji: "🌱", color: "#43A047" },
  { id: "haushalt", name: "Haushalt", emoji: "🏠", color: "#FFB300" },
  { id: "events", name: "Events", emoji: "🎉", color: "#8E24AA" },
  { id: "arbeit", name: "Arbeit", emoji: "💼", color: "#1E88E5" },
];

function demoItems() {
  const t = todayKey();
  return [
    {
      id: uid(), title: "Blumen gießen", category: "pflanzen", date: t, time: "18:00", task: true,
      repeat: { type: "afterDone", every: 3 }, leads: [0], location: "", note: "Monstera + Kräuter auf dem Balkon",
    },
  ];
}

export function emptyState() {
  return {
    version: 1,
    items: demoItems(),
    birthdays: [],
    categories: DEFAULT_CATEGORIES,
    settings: { secret: "", allDayTime: "09:00", holidayRegion: "DE", hidden: [] },
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const data = JSON.parse(raw);
    return { ...emptyState(), ...data, settings: { ...emptyState().settings, ...(data.settings || {}) } };
  } catch {
    return emptyState();
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Speichern fehlgeschlagen", e);
  }
}

export async function syncSchedule(state) {
  const secret = state.settings.secret;
  if (!secret) return { ok: false, reason: "nosecret" };
  const schedule = buildSchedule(state.items, state.categories, state.settings, state.birthdays || []);
  const res = await fetch("/api/sync", {
    method: "POST",
    headers: { "content-type": "application/json", "x-app-secret": secret },
    body: JSON.stringify({ schedule }),
  });
  if (res.status === 401) return { ok: false, reason: "secret" };
  if (!res.ok) return { ok: false, reason: "server" };
  const data = await res.json();
  return { ok: true, count: data.count };
}

function urlBase64ToUint8Array(base64) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function isIos() {
  return typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
}
export function isStandalone() {
  return typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true);
}

// Push aktivieren: Erlaubnis holen, Abo erstellen, an Server schicken
export async function enablePush(secret) {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error(isIos() && !isStandalone()
      ? "Auf dem iPhone zuerst über Teilen → „Zum Home-Bildschirm“ installieren und die App über das Icon öffnen."
      : "Dieser Browser unterstützt keine Push-Benachrichtigungen.");
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Benachrichtigungen wurden nicht erlaubt.");
  const { publicKey } = await (await fetch("/api/vapid")).json();
  if (!publicKey) throw new Error("Auf dem Server fehlt VAPID_PUBLIC_KEY.");
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
  const res = await fetch("/api/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json", "x-app-secret": secret },
    body: JSON.stringify({ subscription: sub.toJSON() }),
  });
  if (res.status === 401) throw new Error("Der geheime Schlüssel stimmt nicht.");
  if (!res.ok) throw new Error("Server-Fehler beim Speichern des Abos.");
}

export async function pushStatus() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

export async function sendTest(secret) {
  const res = await fetch("/api/test", { method: "POST", headers: { "x-app-secret": secret } });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new Error("Der geheime Schlüssel stimmt nicht.");
  if (!res.ok) throw new Error(data.error || "Server-Fehler");
  if (!data.devices) throw new Error("Noch kein Gerät angemeldet – erst Benachrichtigungen aktivieren.");
  return data;
}
