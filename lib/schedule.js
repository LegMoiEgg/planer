// Termin- und Wiederholungslogik (läuft im Browser, in lokaler Zeit)

export const WEEKDAYS_SHORT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
export const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

export const REPEAT_LABELS = {
  none: "Nicht wiederholen",
  interval: "Alle X Tage",
  weekly: "Wöchentlich an Tagen",
  monthly: "Monatlich",
  yearly: "Jährlich",
  afterDone: "X Tage nach Erledigt",
};

export const LEAD_OPTIONS = [
  { value: 0, label: "Zur Zeit" },
  { value: 5, label: "5 Min" },
  { value: 15, label: "15 Min" },
  { value: 30, label: "30 Min" },
  { value: 60, label: "1 Std" },
  { value: 180, label: "3 Std" },
  { value: 1440, label: "1 Tag" },
];

// ---------- Datumshelfer (Datum als "YYYY-MM-DD" in lokaler Zeit) ----------
export function toKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function fromKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}
export function diffDays(a, b) {
  // b - a in ganzen Tagen
  return Math.round((fromKey(b) - fromKey(a)) / 86400000);
}
export function todayKey() {
  return toKey(new Date());
}
export function daysInMonth(y, m) {
  return new Date(y, m + 1, 0).getDate();
}
export function at(key, time) {
  const d = fromKey(key);
  const [h, mi] = (time || "09:00").split(":").map(Number);
  d.setHours(h, mi, 0, 0);
  return d.getTime();
}
export function formatDay(key, withYear = false) {
  const d = fromKey(key);
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}${withYear ? " " + d.getFullYear() : ""}`;
}
export function relativeDay(key) {
  const n = diffDays(todayKey(), key);
  if (n === 0) return "Heute";
  if (n === 1) return "Morgen";
  if (n === -1) return "Gestern";
  return formatDay(key);
}

// ---------- Wiederholungen ----------

// Fälligkeitsdatum eines "X Tage nach Erledigt"-Eintrags
export function afterDoneDue(item) {
  const every = Math.max(1, item.repeat?.every || 1);
  return item.lastDone ? addDays(item.lastDone, every) : item.date;
}

// Alle Termine eines Eintrags zwischen from und to (inklusive), als Datums-Schlüssel
// Letzter Tag eines (evtl. mehrtägigen) einmaligen Eintrags
export function multiDayEnd(item) {
  const r = item.repeat || {};
  if ((r.type || "none") === "none" && !item.time && item.endDate && item.endDate > item.date) return item.endDate;
  return item.date;
}
export function isMultiDay(item) {
  return multiDayEnd(item) !== item.date;
}

// Enddatum einer Wiederholung ("" = unbegrenzt)
export function repeatUntil(item) {
  const r = item.repeat || {};
  return r.type && r.type !== "none" && r.until ? r.until : "";
}

export function occurrences(item, from, to) {
  const r = item.repeat || { type: "none" };
  const start = item.date;
  const out = [];
  if (!start) return out;
  const until = repeatUntil(item);
  if (until && until < to) to = until;
  if (to < from) return out;
  const inRange = (k) => k >= from && k <= to && k >= start;

  switch (r.type) {
    case "interval": {
      const every = Math.max(1, r.every || 1);
      let k = start;
      if (from > start) {
        const skip = Math.ceil(diffDays(start, from) / every) * every;
        k = addDays(start, skip);
      }
      for (; k <= to; k = addDays(k, every)) out.push(k);
      break;
    }
    case "weekly": {
      const days = r.weekdays?.length ? r.weekdays : [fromKey(start).getDay()];
      for (let k = from > start ? from : start; k <= to; k = addDays(k, 1)) {
        if (days.includes(fromKey(k).getDay())) out.push(k);
      }
      break;
    }
    case "monthly": {
      const sd = fromKey(start).getDate();
      const f = fromKey(from > start ? from : start);
      for (let y = f.getFullYear(), m = f.getMonth(); ; m++) {
        if (m > 11) { m = 0; y++; }
        const k = toKey(new Date(y, m, Math.min(sd, daysInMonth(y, m))));
        if (k > to) break;
        if (inRange(k)) out.push(k);
      }
      break;
    }
    case "yearly": {
      const s = fromKey(start);
      const fy = fromKey(from).getFullYear();
      const ty = fromKey(to).getFullYear();
      for (let y = Math.max(fy, s.getFullYear()); y <= ty; y++) {
        const k = toKey(new Date(y, s.getMonth(), Math.min(s.getDate(), daysInMonth(y, s.getMonth()))));
        if (inRange(k)) out.push(k);
      }
      break;
    }
    case "afterDone": {
      const due = afterDoneDue(item);
      if (due >= from && due <= to) out.push(due);
      break;
    }
    default: {
      // Einmalig, bei ganztägigen Einträgen evtl. über mehrere Tage
      const last = multiDayEnd(item);
      for (let k = from > start ? from : start; k <= to && k <= last; k = addDays(k, 1)) out.push(k);
    }
  }
  return out;
}

export function isDone(item, key) {
  if (item.repeat?.type === "afterDone") return false; // gilt erst als erledigt, wenn neu geplant
  return (item.doneDates || []).includes(isMultiDay(item) ? item.date : key); // mehrtägig: einmal abhaken
}

// Liste aller Einträge an einem Tag, sortiert nach Uhrzeit
export function itemsForDay(items, key) {
  return items
    .filter((it) => occurrences(it, key, key).length > 0)
    .map((it) => ({ item: it, date: key, done: isDone(it, key) }))
    // Ganztägige zuerst (mehrtägige ganz oben), danach nach Uhrzeit
    .sort((a, b) =>
      (a.item.time || "").localeCompare(b.item.time || "") ||
      Number(isMultiDay(b.item)) - Number(isMultiDay(a.item)));
}

// Überfällige Aufgaben: "X Tage nach Erledigt" in der Vergangenheit + nicht abgehakte einmalige Aufgaben
export function overdueItems(items) {
  const today = todayKey();
  const out = [];
  for (const it of items) {
    const type = it.repeat?.type || "none";
    if (type === "afterDone") {
      const due = afterDoneDue(it);
      const until = repeatUntil(it);
      if (until && due > until) continue;
      if (due < today) out.push({ item: it, date: due, done: false, overdueDays: diffDays(due, today) });
    } else if (type === "none" && it.task && multiDayEnd(it) < today && !isDone(it, it.date)) {
      out.push({ item: it, date: it.date, done: false, overdueDays: diffDays(it.date, today) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// Abhaken / Rückgängig
export function toggleDone(item, key) {
  if (item.repeat?.type === "afterDone") {
    return { ...item, prevLastDone: item.lastDone || null, lastDone: todayKey() };
  }
  if (isMultiDay(item)) key = item.date;
  const set = new Set(item.doneDates || []);
  set.has(key) ? set.delete(key) : set.add(key);
  return { ...item, doneDates: [...set] };
}

// ---------- Geburtstage ----------
// Ein Geburtstag: { id, name, day, month (0–11), year (optional), leads: [Tage vorher] }

export const BIRTHDAY_LEADS = [
  { value: 0, label: "Am Tag" },
  { value: 1, label: "1 Tag vorher" },
  { value: 3, label: "3 Tage vorher" },
  { value: 7, label: "1 Woche vorher" },
];

// Datum des Geburtstags in einem bestimmten Jahr (29.2. → 28.2. in Nicht-Schaltjahren)
export function birthdayInYear(b, y) {
  return toKey(new Date(y, b.month, Math.min(b.day, daysInMonth(y, b.month))));
}
export function nextBirthday(b, fromK = todayKey()) {
  const y = fromKey(fromK).getFullYear();
  const k = birthdayInYear(b, y);
  return k >= fromK ? k : birthdayInYear(b, y + 1);
}
// Alter, das an diesem Datum erreicht wird (oder null ohne Geburtsjahr)
export function ageOn(b, key) {
  if (!b.year) return null;
  const age = fromKey(key).getFullYear() - b.year;
  return age > 0 ? age : null;
}
export function birthdaysForDay(birthdays, key) {
  const y = fromKey(key).getFullYear();
  return (birthdays || [])
    .filter((b) => birthdayInYear(b, y) === key)
    .map((b) => ({ birthday: b, date: key, age: ageOn(b, key) }))
    .sort((a, b) => a.birthday.name.localeCompare(b.birthday.name));
}

// ---------- Benachrichtigungen für den Server ----------

const HORIZON_DAYS = 60;
const NAG_DAYS = 7; // so lange wird an überfällige "nach Erledigt"-Aufgaben täglich erinnert

function leadText(min) {
  if (min === 0) return "Jetzt";
  if (min < 60) return `In ${min} Minuten`;
  if (min < 1440) return `In ${min / 60} Std.`;
  return "Morgen";
}

// Erzeugt die Liste aller kommenden Push-Nachrichten (nur Zeitpunkt + Text)
export function buildSchedule(items, categories, settings = {}, birthdays = []) {
  const now = Date.now();
  const end = now + HORIZON_DAYS * 86400000;
  const from = todayKey();
  const to = addDays(from, HORIZON_DAYS);
  const allDayTime = settings.allDayTime || "09:00";
  const catOf = (id) => categories.find((c) => c.id === id);
  const out = [];

  for (const it of items) {
    const leads = it.leads?.length ? it.leads : [];
    const emoji = catOf(it.category)?.emoji || "🔔";
    const time = it.time || allDayTime;

    // Snooze-Erinnerungen
    for (const s of it.snoozes || []) {
      if (s > now && s < end) out.push({ at: s, title: `${emoji} ${it.title}`, body: "Erinnerung (verschoben)", tag: `${it.id}-snooze-${s}` });
    }
    if (!leads.length) continue;

    if (it.repeat?.type === "afterDone") {
      const due = afterDoneDue(it);
      const until = repeatUntil(it);
      if (until && due > until) continue;
      // Vorab-Erinnerungen + Fälligkeit
      for (const lead of leads) {
        const t = at(due, time) - lead * 60000;
        if (t > now && t < end) out.push({ at: t, title: `${emoji} ${it.title}`, body: lead ? leadText(lead) : "Jetzt fällig", tag: `${it.id}-${due}-${lead}` });
      }
      // Tägliche Erinnerung, solange nicht erledigt
      for (let n = 1; n <= NAG_DAYS; n++) {
        const t = at(addDays(due, n), time);
        if (t > now && t < end) out.push({ at: t, title: `${emoji} ${it.title}`, body: `Überfällig seit ${n} ${n === 1 ? "Tag" : "Tagen"}`, tag: `${it.id}-nag` });
      }
      continue;
    }

    for (const key of occurrences(it, addDays(from, -1), to)) {
      if (key !== it.date && isMultiDay(it)) continue; // mehrtägig: nur am ersten Tag erinnern
      if (isDone(it, key)) continue;
      for (const lead of leads) {
        const t = at(key, time) - lead * 60000;
        if (t <= now || t >= end) continue;
        const when = it.time ? `${it.time} Uhr` : "Ganztägig";
        const body = [lead ? leadText(lead) + ` · ${when}` : when, it.location].filter(Boolean).join(" · ");
        out.push({ at: t, title: `${emoji} ${it.title}`, body, tag: `${it.id}-${key}-${lead}` });
      }
    }
  }

  // Geburtstage (Erinnerung zur Uhrzeit für ganztägige Einträge)
  for (const b of birthdays) {
    const leads = b.leads || [];
    if (!leads.length) continue;
    const y = fromKey(from).getFullYear();
    for (const key of [birthdayInYear(b, y), birthdayInYear(b, y + 1)]) {
      const age = ageOn(b, key);
      const ageText = age ? ` (wird ${age})` : "";
      for (const lead of leads) {
        const t = at(addDays(key, -lead), allDayTime);
        if (t <= now || t >= end) continue;
        const body = lead === 0
          ? `Heute hat ${b.name} Geburtstag${ageText} 🎉`
          : `${lead === 1 ? "Morgen" : lead === 7 ? "In einer Woche" : `In ${lead} Tagen`} hat ${b.name} Geburtstag${ageText}`;
        out.push({ at: t, title: `🎂 ${b.name}`, body, tag: `bday-${b.id}-${key}-${lead}` });
      }
    }
  }

  // Hinweis kurz vor Ende des Zeitfensters, damit nichts unbemerkt ausläuft
  const horizonKey = addDays(from, HORIZON_DAYS);
  const hasRepeating = birthdays.some((b) => b.leads?.length) || items.some((it) => {
    if (!it.leads?.length || (it.repeat?.type || "none") === "none") return false;
    const until = repeatUntil(it);
    return !until || until > horizonKey;
  });
  if (hasRepeating) {
    out.push({ at: now + (HORIZON_DAYS - 3) * 86400000, title: "Planer", body: "Öffne die App kurz, damit deine Erinnerungen weiterlaufen.", tag: "horizon" });
  }
  return out.sort((a, b) => a.at - b.at);
}

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
