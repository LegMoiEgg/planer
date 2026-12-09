"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  todayKey, addDays, fromKey, toKey, formatDay, relativeDay, daysInMonth,
  itemsForDay, overdueItems, toggleDone, occurrences, afterDoneDue, diffDays,
  birthdaysForDay, birthdayInYear, nextBirthday, ageOn, isMultiDay, multiDayEnd,
  WEEKDAYS_SHORT, MONTHS, REPEAT_LABELS, LEAD_OPTIONS, BIRTHDAY_LEADS, uid,
} from "@/lib/schedule";
import {
  load, save, syncSchedule, enablePush, pushStatus, sendTest,
  isIos, isStandalone, COLORS,
} from "@/lib/store";
import { holidaysForDay, holidayName, REGIONS } from "@/lib/holidays";

// ---------------------------------------------------------------- Icons
const Icon = {
  today: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
  week: <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4M7 13h2M11 13h2M15 13h2M7 17h2M11 17h2" /></svg>,
  month: <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /><circle cx="8" cy="14" r="1" /><circle cx="12" cy="14" r="1" /><circle cx="16" cy="14" r="1" /><circle cx="8" cy="18" r="1" /><circle cx="12" cy="18" r="1" /></svg>,
  settings: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>,
  plus: <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>,
  left: <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>,
  right: <svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6" /></svg>,
  close: <svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg>,
  check: <svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7" /></svg>,
  repeat: <svg viewBox="0 0 24 24"><path d="M17 2l4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" /></svg>,
  bell: <svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" /></svg>,
  cake: <svg viewBox="0 0 24 24"><path d="M4 21h16M5 21v-8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8" /><path d="M5 15c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 5 0" /><path d="M12 11V7" /><path d="M12 3.5c.8.9.8 2 0 2.5-.8-.5-.8-1.6 0-2.5z" /></svg>,
  pin: <svg viewBox="0 0 24 24"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>,
};

const TABS = [
  { id: "today", label: "Heute", icon: Icon.today },
  { id: "week", label: "Woche", icon: Icon.week },
  { id: "month", label: "Monat", icon: Icon.month },
  { id: "birthdays", label: "Geburtstage", icon: Icon.cake },
  { id: "settings", label: "Einstellungen", icon: Icon.settings },
];

// ---------------------------------------------------------------- Hauptkomponente
export default function Planner() {
  const [state, setState] = useState(null);
  const [tab, setTab] = useState("today");
  const [editing, setEditing] = useState(null); // {item, isNew}
  const [editingBday, setEditingBday] = useState(null); // {birthday, isNew}
  const [toast, setToast] = useState(null);
  const [sync, setSync] = useState({ status: "idle" });
  const [selectedDay, setSelectedDay] = useState(todayKey());
  const syncTimer = useRef(null);

  // Laden + Service Worker registrieren
  useEffect(() => {
    setState(load());
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  // Speichern + (verzögert) synchronisieren
  useEffect(() => {
    if (!state) return;
    save(state);
    clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => runSync(state), 1200);
  }, [state]);

  // Beim Zurückkehren in die App erneut synchronisieren
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && state && runSync(state);
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [state]);

  async function runSync(s) {
    if (!s.settings.secret) return setSync({ status: "nosecret" });
    setSync((p) => ({ ...p, status: "syncing" }));
    try {
      const r = await syncSchedule(s);
      setSync(r.ok ? { status: "ok", at: Date.now(), count: r.count } : { status: r.reason });
    } catch {
      setSync({ status: "offline" });
    }
  }

  function showToast(text, undo) {
    setToast({ text, undo, id: Date.now() });
  }
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!state) return <div className="boot" />;

  const update = (fn) => setState((s) => ({ ...s, ...fn(s) }));
  const catOf = (id) => state.categories.find((c) => c.id === id) || { color: "#78909C", emoji: "•", name: "Ohne" };

  function saveItem(item) {
    update((s) => {
      const exists = s.items.some((i) => i.id === item.id);
      return { items: exists ? s.items.map((i) => (i.id === item.id ? item : i)) : [...s.items, item] };
    });
    setEditing(null);
    showToast("Gespeichert");
  }
  function deleteItem(id) {
    const before = state.items;
    update((s) => ({ items: s.items.filter((i) => i.id !== id) }));
    setEditing(null);
    showToast("Gelöscht", () => setState((s) => ({ ...s, items: before })));
  }
  function onToggle(item, date) {
    const before = item;
    const next = toggleDone(item, date);
    update((s) => ({ items: s.items.map((i) => (i.id === item.id ? next : i)) }));
    if (item.repeat?.type === "afterDone") {
      const rd = relativeDay(afterDoneDue(next));
      showToast(`Erledigt – wieder fällig ${["Heute", "Morgen"].includes(rd) ? rd.toLowerCase() : "am " + rd}`, () =>
        setState((s) => ({ ...s, items: s.items.map((i) => (i.id === item.id ? before : i)) })));
    }
  }
  function newItem(date) {
    setEditing({
      isNew: true,
      item: {
        id: uid(), title: "", category: state.categories[0]?.id, date: date || todayKey(), time: "",
        task: false, repeat: { type: "none", every: 1, weekdays: [] }, leads: [0], location: "", note: "",
      },
    });
  }

  function saveBirthday(b) {
    update((s) => {
      const list = s.birthdays || [];
      const exists = list.some((x) => x.id === b.id);
      return { birthdays: exists ? list.map((x) => (x.id === b.id ? b : x)) : [...list, b] };
    });
    setEditingBday(null);
    showToast("Gespeichert");
  }
  function deleteBirthday(id) {
    const before = state.birthdays || [];
    update((s) => ({ birthdays: (s.birthdays || []).filter((x) => x.id !== id) }));
    setEditingBday(null);
    showToast("Gelöscht", () => setState((s) => ({ ...s, birthdays: before })));
  }
  function newBirthday() {
    const d = fromKey(todayKey());
    setEditingBday({ isNew: true, birthday: { id: uid(), name: "", day: d.getDate(), month: d.getMonth(), year: "", leads: [0] } });
  }

  // Filter: ausgeblendete Kategorien, Geburtstage ("_bday") und Feiertage ("_holiday")
  const hidden = new Set(state.settings.hidden || []);
  const view = {
    ...state,
    items: state.items.filter((i) => !hidden.has(i.category)),
    birthdays: hidden.has("_bday") ? [] : state.birthdays || [],
    holidayRegion: hidden.has("_holiday") ? "" : state.settings.holidayRegion,
  };
  function setHidden(next) {
    setState((s) => ({ ...s, settings: { ...s.settings, hidden: next } }));
  }
  const filterBar = <FilterBar state={state} hidden={hidden} setHidden={setHidden} />;

  const rowProps = {
    catOf, onToggle,
    onOpen: (item) => setEditing({ item, isNew: false }),
    onOpenBirthday: (birthday) => setEditingBday({ birthday, isNew: false }),
  };

  return (
    <div className="app">
      <main className="content">
        {tab === "today" && <TodayView state={view} filterBar={filterBar} {...rowProps} />}
        {tab === "week" && <WeekView state={view} filterBar={filterBar} {...rowProps} onAdd={newItem} />}
        {tab === "month" && <MonthView state={view} filterBar={filterBar} {...rowProps} selected={selectedDay} onSelect={setSelectedDay} />}
        {tab === "birthdays" && <BirthdaysView birthdays={state.birthdays || []} onOpen={rowProps.onOpenBirthday} />}
        {tab === "settings" && <SettingsView state={state} setState={setState} sync={sync} runSync={() => runSync(state)} showToast={showToast} />}
      </main>

      {tab !== "settings" && (
        <button className="fab" aria-label="Neuer Eintrag" onClick={() => (tab === "birthdays" ? newBirthday() : newItem(tab === "month" ? selectedDay : todayKey()))}>
          {Icon.plus}
        </button>
      )}

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)}>
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {editing && (
        <Editor
          key={editing.item.id}
          initial={editing.item}
          isNew={editing.isNew}
          categories={state.categories}
          onSave={saveItem}
          onDelete={deleteItem}
          onClose={() => setEditing(null)}
        />
      )}

      {editingBday && (
        <BirthdayEditor
          key={editingBday.birthday.id}
          initial={editingBday.birthday}
          isNew={editingBday.isNew}
          onSave={saveBirthday}
          onDelete={deleteBirthday}
          onClose={() => setEditingBday(null)}
        />
      )}

      {toast && (
        <div className="toast" key={toast.id}>
          <span>{toast.text}</span>
          {toast.undo && <button onClick={() => { toast.undo(); setToast(null); }}>Rückgängig</button>}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Eintrags-Zeile
function shortDate(key) {
  const d = fromKey(key);
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear() !== fromKey(todayKey()).getFullYear() ? d.getFullYear() : ""}`;
}

function repeatShort(r) {
  const base = repeatBase(r);
  return base && r.until ? `${base} bis ${shortDate(r.until)}` : base;
}

function repeatBase(r) {
  if (!r || r.type === "none") return "";
  if (r.type === "interval") return r.every === 1 ? "täglich" : `alle ${r.every} Tage`;
  if (r.type === "weekly") return (r.weekdays || []).length ? [...r.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WEEKDAYS_SHORT[d]).join(", ") : "wöchentlich";
  if (r.type === "monthly") return "monatlich";
  if (r.type === "yearly") return "jährlich";
  if (r.type === "afterDone") return `${r.every} ${r.every === 1 ? "Tag" : "Tage"} nach Erledigt`;
  return "";
}

function Row(props) {
  const { entry } = props;
  if (entry.holiday) return <HolidayRow {...props} />;
  if (entry.birthday) return <BirthdayRow {...props} />;
  const checkable = entry.item.task || entry.item.repeat?.type === "afterDone";
  if (!entry.item.time && !checkable && !props.overdue) return <AllDayBanner {...props} />;
  return <ItemRow {...props} />;
}

function entryKey(e) {
  if (e.holiday) return "h-" + e.date;
  return e.birthday ? "b-" + e.birthday.id : e.item.id;
}

// Feiertage + Geburtstage + Termine eines Tages
function dayEntries(state, key) {
  return [...holidaysForDay(state.holidayRegion, key), ...birthdaysForDay(state.birthdays, key), ...itemsForDay(state.items, key)];
}

const HOLIDAY_COLOR = "#FB8C00";

// Ganztägige Termine (z. B. Urlaub) als farbiges Band
function AllDayBanner({ entry, catOf, onOpen, showDate }) {
  const { item, date } = entry;
  const cat = catOf(item.category);
  const multi = isMultiDay(item);
  const end = multiDayEnd(item);
  const total = diffDays(item.date, end) + 1;
  const n = diffDays(item.date, date) + 1;
  const today = todayKey();
  let info;
  if (multi) {
    if (showDate && date > today) info = `${relativeDay(date)} – ${shortDate(end)} · ${total} Tage`;
    else if (n === total) info = `Letzter Tag · ${total} Tage`;
    else info = `Tag ${n} von ${total} · bis ${relativeDay(end)}`;
  } else {
    info = [showDate && relativeDay(date), item.repeat?.type !== "none" && repeatShort(item.repeat)].filter(Boolean).join(" · ") || "Ganztägig";
  }
  return (
    <button className="allday" style={{ "--cat": cat.color }} onClick={() => onOpen(item)}>
      <span className="allday-emoji">{cat.emoji}</span>
      <span className="allday-main">
        <span className="allday-title">{item.title || "Ohne Titel"}</span>
        <span className="allday-meta">{info}{item.location ? ` · ${item.location}` : ""}</span>
      </span>
      {multi && (
        <span className="allday-progress" aria-hidden>
          <i style={{ width: `${Math.round((Math.min(n, total) / total) * 100)}%` }} />
        </span>
      )}
    </button>
  );
}

function HolidayRow({ entry, showDate }) {
  return (
    <div className="row holiday" style={{ "--cat": HOLIDAY_COLOR }}>
      <span className="emoji">🇩🇪</span>
      <div className="row-main">
        <span className="row-title">{entry.holiday.name}</span>
        <span className="row-meta">
          {showDate && <span>{relativeDay(entry.date)}</span>}
          <span>Feiertag</span>
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Filter
function FilterBar({ state, hidden, setHidden }) {
  const options = [
    ...state.categories.map((c) => ({ id: c.id, label: `${c.emoji} ${c.name}`, color: c.color })),
    { id: "_bday", label: "🎂 Geburtstage", color: "#D81B60" },
    ...(state.settings.holidayRegion ? [{ id: "_holiday", label: "🇩🇪 Feiertage", color: HOLIDAY_COLOR }] : []),
  ];
  const active = options.filter((o) => hidden.has(o.id)).length;
  function toggle(id) {
    const next = new Set(hidden);
    next.has(id) ? next.delete(id) : next.add(id);
    // Nicht alles ausblenden: dann stattdessen nur diesen einen zeigen
    if (options.every((o) => next.has(o.id))) {
      setHidden(options.filter((o) => o.id !== id).map((o) => o.id));
      return;
    }
    setHidden([...next].filter((h) => options.some((o) => o.id === h)));
  }
  // Langes Drücken bzw. Doppeltippen: nur diese Kategorie zeigen
  function only(id) {
    setHidden(options.filter((o) => o.id !== id).map((o) => o.id));
  }
  return (
    <div className="filter-bar">
      <button type="button" className={`chip ${active === 0 ? "on" : ""}`} onClick={() => setHidden([])}>
        Alle{active > 0 ? ` (${active} aus)` : ""}
      </button>
      {options.map((o) => (
        <button
          type="button" key={o.id}
          className={`chip ${hidden.has(o.id) ? "off" : "on"}`} style={{ "--c": o.color }}
          onClick={() => toggle(o.id)} onDoubleClick={() => only(o.id)}
          onContextMenu={(e) => { e.preventDefault(); only(o.id); }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function BirthdayRow({ entry, onOpenBirthday, showDate }) {
  const { birthday: b, date, age } = entry;
  return (
    <div className="row bday" style={{ "--cat": "#D81B60" }}>
      <span className="emoji">🎂</span>
      <button className="row-main" onClick={() => onOpenBirthday(b)}>
        <span className="row-title">{b.name || "Ohne Namen"}</span>
        <span className="row-meta">
          {showDate && <span>{relativeDay(date)}</span>}
          <span>Geburtstag{age ? ` · wird ${age}` : ""}</span>
        </span>
      </button>
    </div>
  );
}

function ItemRow({ entry, catOf, onToggle, onOpen, showDate, overdue }) {
  const { item, date, done } = entry;
  const cat = catOf(item.category);
  const checkable = item.task || item.repeat?.type === "afterDone";
  return (
    <div className={`row ${done ? "done" : ""} ${overdue ? "overdue" : ""}`} style={{ "--cat": cat.color }}>
      {checkable ? (
        <button className={`check ${done ? "on" : ""}`} aria-label="Erledigt" onClick={() => onToggle(item, date)}>
          {done && Icon.check}
        </button>
      ) : (
        <span className="emoji">{cat.emoji}</span>
      )}
      <button className="row-main" onClick={() => onOpen(item)}>
        <span className="row-title">{checkable && <span className="mini-emoji">{cat.emoji}</span>}{item.title || "Ohne Titel"}</span>
        <span className="row-meta">
          {overdue && <b className="late">{entry.overdueDays === 1 ? "seit gestern" : `seit ${entry.overdueDays} Tagen`}</b>}
          {showDate && <span>{relativeDay(date)}</span>}
          <span>{item.time ? `${item.time} Uhr` : "Ganztägig"}</span>
          {item.repeat?.type !== "none" && <span className="ico">{Icon.repeat}{repeatShort(item.repeat)}</span>}
          {item.location && <span className="ico">{Icon.pin}{item.location}</span>}
        </span>
      </button>
      {item.time && <span className="time-pill">{item.time}</span>}
    </div>
  );
}

function Empty({ children }) {
  return <div className="empty">{children}</div>;
}

// ---------------------------------------------------------------- Heute
function TodayView({ state, filterBar, ...rp }) {
  const today = todayKey();
  const d = fromKey(today);
  const overdue = overdueItems(state.items);
  const list = dayEntries(state, today);
  const open = list.filter((e) => !e.done).length;

  // Demnächst: jeder Eintrag nur einmal (nächster Termin), max. 6
  const upcoming = [];
  const seen = new Set(list.map(entryKey));
  for (let i = 1; i <= 7 && upcoming.length < 6; i++) {
    for (const e of dayEntries(state, addDays(today, i))) {
      const k = entryKey(e);
      if (upcoming.length < 6 && !seen.has(k)) { seen.add(k); upcoming.push(e); }
    }
  }

  return (
    <>
      <header className="hero">
        <div className="hero-day">{["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"][d.getDay()]}</div>
        <h1>{d.getDate()}. {MONTHS[d.getMonth()]}</h1>
        <div className="hero-sub">
          {list.length === 0 ? "Heute steht nichts an" : open === 0 ? "Alles erledigt 🎉" : `${list.length} ${list.length === 1 ? "Eintrag" : "Einträge"}${overdue.length ? ` · ${overdue.length} überfällig` : ""}`}
        </div>
      </header>
      {filterBar}

      {overdue.length > 0 && (
        <section>
          <h2 className="sec red">Überfällig</h2>
          {overdue.map((e) => <Row key={entryKey(e)} entry={e} overdue showDate={false} {...rp} />)}
        </section>
      )}

      <section>
        <h2 className="sec">Heute</h2>
        {list.length ? list.map((e) => <Row key={entryKey(e)} entry={e} {...rp} />) : <Empty>Nichts geplant. Tippe auf + für einen neuen Eintrag.</Empty>}
      </section>

      {upcoming.length > 0 && (
        <section>
          <h2 className="sec">Demnächst</h2>
          {upcoming.map((e) => <Row key={entryKey(e) + e.date} entry={e} showDate {...rp} />)}
        </section>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Woche
function weekStart(key) {
  const d = fromKey(key);
  const shift = (d.getDay() + 6) % 7; // Montag = 0
  return addDays(key, -shift);
}
function isoWeek(key) {
  const d = fromKey(key);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const w1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - w1) / 86400000 - 3 + ((w1.getDay() + 6) % 7)) / 7);
}

function WeekView({ state, onAdd, filterBar, ...rp }) {
  const [start, setStart] = useState(weekStart(todayKey()));
  const today = todayKey();
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const a = fromKey(days[0]);
  const b = fromKey(days[6]);
  const range = a.getMonth() === b.getMonth()
    ? `${a.getDate()}.–${b.getDate()}. ${MONTHS[b.getMonth()]}`
    : `${a.getDate()}. ${MONTHS[a.getMonth()].slice(0, 3)} – ${b.getDate()}. ${MONTHS[b.getMonth()].slice(0, 3)}`;

  return (
    <>
      <header className="bar">
        <button className="icon-btn" onClick={() => setStart(addDays(start, -7))}>{Icon.left}</button>
        <div className="bar-title">
          <h1>KW {isoWeek(start)}</h1>
          <span>{range}</span>
        </div>
        <button className="icon-btn" onClick={() => setStart(addDays(start, 7))}>{Icon.right}</button>
      </header>
      {filterBar}
      {start !== weekStart(today) && <button className="link center" onClick={() => setStart(weekStart(today))}>Zur aktuellen Woche</button>}

      {days.map((k) => {
        const list = dayEntries(state, k);
        const d = fromKey(k);
        return (
          <section key={k} className={`day ${k === today ? "is-today" : ""} ${k < today ? "past" : ""} ${holidayName(state.holidayRegion, k) ? "holiday" : ""}`}>
            <div className="day-head">
              <span className="day-num">{d.getDate()}</span>
              <span className="day-name">{WEEKDAYS_SHORT[d.getDay()]}{k === today && <em>Heute</em>}</span>
              <button className="day-add" aria-label="Eintrag hinzufügen" onClick={() => onAdd(k)}>{Icon.plus}</button>
            </div>
            {list.length ? list.map((e) => <Row key={entryKey(e)} entry={e} {...rp} />) : <div className="day-empty">–</div>}
          </section>
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------- Monat
function MonthView({ state, selected, onSelect, filterBar, ...rp }) {
  const sel = fromKey(selected);
  const [ym, setYm] = useState({ y: sel.getFullYear(), m: sel.getMonth() });
  const today = todayKey();
  const first = new Date(ym.y, ym.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const total = daysInMonth(ym.y, ym.m);
  const from = toKey(first);
  const to = toKey(new Date(ym.y, ym.m, total));

  // Pro Tag die Kategorie-Farben sammeln
  const dots = useMemo(() => {
    const map = {};
    for (const it of state.items) {
      if (isMultiDay(it)) continue; // werden als Balken gezeigt
      const color = (state.categories.find((c) => c.id === it.category) || {}).color || "#78909C";
      for (const k of occurrences(it, from, to)) (map[k] ||= []).push(color);
    }
    for (const b of state.birthdays || []) {
      const k = birthdayInYear(b, ym.y);
      if (k >= from && k <= to) (map[k] ||= []).unshift("#D81B60");
    }
    return map;
  }, [state.items, state.categories, state.birthdays, from, to, ym.y]);

  // Mehrtägige Einträge als durchgehende Balken
  const bands = useMemo(() => {
    const map = {};
    for (const it of state.items.filter(isMultiDay)) {
      const color = (state.categories.find((c) => c.id === it.category) || {}).color || "#78909C";
      const end = multiDayEnd(it);
      for (const k of occurrences(it, from, to)) {
        const wd = fromKey(k).getDay();
        (map[k] ||= []).push({ id: it.id, color, start: k === it.date || wd === 1, end: k === end || wd === 0 });
      }
    }
    return map;
  }, [state.items, state.categories, from, to]);

  const move = (n) => setYm(({ y, m }) => {
    const d = new Date(y, m + n, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= total; d++) cells.push(toKey(new Date(ym.y, ym.m, d)));

  const list = dayEntries(state, selected);

  return (
    <>
      <header className="bar">
        <button className="icon-btn" onClick={() => move(-1)}>{Icon.left}</button>
        <div className="bar-title">
          <h1>{MONTHS[ym.m]}</h1>
          <span>{ym.y}</span>
        </div>
        <button className="icon-btn" onClick={() => move(1)}>{Icon.right}</button>
      </header>
      {filterBar}

      <div className="cal">
        {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((w) => <div key={w} className="cal-wd">{w}</div>)}
        {cells.map((k, i) =>
          k ? (
            <button key={k} className={`cal-day ${k === today ? "today" : ""} ${k === selected ? "sel" : ""} ${holidayName(state.holidayRegion, k) ? "holiday" : ""}`} onClick={() => onSelect(k)}>
              <span>{fromKey(k).getDate()}</span>
              {(bands[k] || []).slice(0, 2).map((b, j) => (
                <s key={b.id} className={`band ${b.start ? "start" : ""} ${b.end ? "end" : ""}`} style={{ background: b.color, bottom: 3 + j * 6 }} />
              ))}
              <i>{(dots[k] || []).slice(0, 3).map((c, j) => <b key={j} style={{ background: c }} />)}</i>
            </button>
          ) : <div key={"e" + i} />
        )}
      </div>

      <section>
        <h2 className="sec">{formatDay(selected)}</h2>
        {list.length ? list.map((e) => <Row key={entryKey(e)} entry={e} {...rp} />) : <Empty>Keine Einträge an diesem Tag.</Empty>}
      </section>
    </>
  );
}

// ---------------------------------------------------------------- Editor
function Editor({ initial, isNew, categories, onSave, onDelete, onClose }) {
  const [it, setIt] = useState(() => ({
    ...initial,
    repeat: { type: "none", every: 1, weekdays: [], until: "", ...(initial.repeat || {}) },
    leads: initial.leads || [],
  }));
  const set = (patch) => setIt((p) => ({ ...p, ...patch }));
  const setRepeat = (patch) => setIt((p) => ({ ...p, repeat: { ...p.repeat, ...patch } }));
  const r = it.repeat;
  const allDay = !it.time;
  const afterDone = r.type === "afterDone";

  function toggleLead(v) {
    set({ leads: it.leads.includes(v) ? it.leads.filter((x) => x !== v) : [...it.leads, v].sort((a, b) => a - b) });
  }
  function toggleWeekday(d) {
    const w = r.weekdays || [];
    setRepeat({ weekdays: w.includes(d) ? w.filter((x) => x !== d) : [...w, d] });
  }
  function snooze(ms) {
    const next = { ...it, snoozes: [...(it.snoozes || []).filter((s) => s > Date.now()), ms] };
    onSave(next);
  }
  function submit(e) {
    e.preventDefault();
    if (!it.title.trim()) return;
    const clean = { ...it, title: it.title.trim(), task: it.task || afterDone };
    if (clean.repeat.type === "weekly" && !(clean.repeat.weekdays || []).length) clean.repeat.weekdays = [fromKey(clean.date).getDay()];
    if (clean.time || clean.repeat.type !== "none" || !clean.endDate || clean.endDate <= clean.date) clean.endDate = "";
    if (clean.repeat.type === "none" || (clean.repeat.until && clean.repeat.until < clean.date)) clean.repeat = { ...clean.repeat, until: "" };
    onSave(clean);
  }

  const tomorrow9 = (() => { const d = fromKey(addDays(todayKey(), 1)); d.setHours(9, 0, 0, 0); return d.getTime(); })();

  return (
    <div className="sheet-wrap" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="sheet-head">
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">{Icon.close}</button>
          <h3>{isNew ? "Neuer Eintrag" : "Bearbeiten"}</h3>
          <button type="submit" className="btn-save" disabled={!it.title.trim() || (r.type !== "none" && r.until && r.until < it.date) || (allDay && r.type === "none" && it.endDate && it.endDate < it.date)}>Speichern</button>
        </div>

        <div className="sheet-body">
          <input className="title-input" placeholder="Was steht an?" value={it.title} autoFocus={isNew} onChange={(e) => set({ title: e.target.value })} />

          <label className="lbl">Kategorie</label>
          <div className="chips">
            {categories.map((c) => (
              <button type="button" key={c.id} className={`chip ${it.category === c.id ? "on" : ""}`} style={{ "--c": c.color }} onClick={() => set({ category: c.id })}>
                {c.emoji} {c.name}
              </button>
            ))}
          </div>

          <div className="grid2">
            <div>
              <label className="lbl">{afterDone ? "Erstmals fällig" : allDay && it.endDate && r.type === "none" ? "Von" : "Datum"}</label>
              <input type="date" value={it.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
            </div>
            <div>
              <label className="lbl">Uhrzeit</label>
              <input type="time" value={it.time} onChange={(e) => set({ time: e.target.value })} />
            </div>
          </div>
          <label className="switch">
            <input type="checkbox" checked={allDay} onChange={(e) => set({ time: e.target.checked ? "" : "09:00" })} />
            <span /> Ganztägig
          </label>
          {allDay && r.type === "none" && (
            <>
              <label className="switch">
                <input type="checkbox" checked={!!it.endDate} onChange={(e) => set({ endDate: e.target.checked ? (it.endDate || addDays(it.date, 6)) : "" })} />
                <span /> Mehrere Tage (z. B. Urlaub)
              </label>
              {it.endDate && (
                <div className="every">
                  <span>Bis einschließlich</span>
                  <input type="date" className="until" min={it.date} value={it.endDate} onChange={(e) => e.target.value && set({ endDate: e.target.value })} />
                </div>
              )}
              {it.endDate && it.endDate < it.date && <p className="error">Das Enddatum liegt vor dem Startdatum.</p>}
              {it.endDate && it.endDate > it.date && <p className="hint">{diffDays(it.date, it.endDate) + 1} Tage. Erinnert wird nur am ersten Tag.</p>}
            </>
          )}

          <label className="lbl">Wiederholung</label>
          <select value={r.type} onChange={(e) => { const type = e.target.value; setRepeat({ type, every: type === "afterDone" && r.type !== "afterDone" ? 3 : r.every || 1 }); }}>
            {Object.entries(REPEAT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>

          {(r.type === "interval" || afterDone) && (
            <div className="every">
              <span>{afterDone ? "Wieder fällig" : "Alle"}</span>
              <input type="number" min="1" max="365" value={r.every} onChange={(e) => setRepeat({ every: Math.max(1, Number(e.target.value) || 1) })} />
              <span>{afterDone ? "Tage nach dem Abhaken" : "Tage"}</span>
            </div>
          )}
          {afterDone && <p className="hint">Perfekt für Blumen gießen & Co.: Hakst du später ab, verschiebt sich der nächste Termin automatisch. Bis zum Abhaken wirst du täglich erinnert.</p>}
          {r.type === "weekly" && (
            <div className="weekdays">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <button type="button" key={d} className={(r.weekdays || []).includes(d) ? "on" : ""} onClick={() => toggleWeekday(d)}>{WEEKDAYS_SHORT[d]}</button>
              ))}
            </div>
          )}
          {r.type !== "none" && (
            <>
              <label className="switch">
                <input type="checkbox" checked={!!r.until} onChange={(e) => setRepeat({ until: e.target.checked ? (r.until || addDays(it.date, 6)) : "" })} />
                <span /> Nur bis zu einem Enddatum
              </label>
              {r.until && (
                <div className="every">
                  <span>Bis einschließlich</span>
                  <input type="date" className="until" min={it.date} value={r.until} onChange={(e) => e.target.value && setRepeat({ until: e.target.value })} />
                </div>
              )}
              {r.until && r.until < it.date && <p className="error">Das Enddatum liegt vor dem Startdatum.</p>}
            </>
          )}

          <label className="lbl">{Icon.bell} Benachrichtigen</label>
          <div className="chips small">
            {LEAD_OPTIONS.map((o) => (
              <button type="button" key={o.value} className={`chip ${it.leads.includes(o.value) ? "on" : ""}`} onClick={() => toggleLead(o.value)}>
                {o.value === 0 ? o.label : `${o.label} vorher`}
              </button>
            ))}
          </div>
          {allDay && it.leads.length > 0 && <p className="hint">Bei ganztägigen Einträgen kommt die Erinnerung um die Uhrzeit aus den Einstellungen.</p>}

          {!afterDone && (
            <label className="switch">
              <input type="checkbox" checked={!!it.task} onChange={(e) => set({ task: e.target.checked })} />
              <span /> Als Aufgabe zum Abhaken
            </label>
          )}

          <label className="lbl">Ort</label>
          <input placeholder="Optional" value={it.location || ""} onChange={(e) => set({ location: e.target.value })} />

          <label className="lbl">Notiz</label>
          <textarea rows={3} placeholder="Optional" value={it.note || ""} onChange={(e) => set({ note: e.target.value })} />

          {!isNew && (
            <>
              <label className="lbl">Nochmal erinnern</label>
              <div className="chips small">
                <button type="button" className="chip" onClick={() => snooze(Date.now() + 3600000)}>In 1 Std.</button>
                <button type="button" className="chip" onClick={() => snooze(Date.now() + 3 * 3600000)}>In 3 Std.</button>
                <button type="button" className="chip" onClick={() => snooze(tomorrow9)}>Morgen 9:00</button>
              </div>
              <button type="button" className="btn-delete" onClick={() => onDelete(it.id)}>Eintrag löschen</button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------- Geburtstage
function BirthdaysView({ birthdays, onOpen }) {
  const today = todayKey();
  const list = birthdays
    .map((b) => {
      const next = nextBirthday(b, today);
      return { b, next, inDays: diffDays(today, next), age: ageOn(b, next) };
    })
    .sort((x, y) => x.inDays - y.inDays || x.b.name.localeCompare(y.b.name));

  return (
    <>
      <header className="bar plain"><div className="bar-title"><h1>Geburtstage</h1></div></header>
      {list.length === 0 && <Empty>Noch keine Geburtstage. Tippe auf + und trag Name und Datum ein. Sie kommen dann jedes Jahr automatisch wieder.</Empty>}
      {list.length > 0 && (
        <section>
          {list.map(({ b, next, inDays, age }) => (
            <div key={b.id} className={`row bday ${inDays === 0 ? "is-today" : ""}`} style={{ "--cat": "#D81B60" }}>
              <span className="emoji">🎂</span>
              <button className="row-main" onClick={() => onOpen(b)}>
                <span className="row-title">{b.name || "Ohne Namen"}</span>
                <span className="row-meta">
                  <span>{b.day}. {MONTHS[b.month]}{b.year ? ` ${b.year}` : ""}</span>
                  {age && <span>wird {age}</span>}
                  {b.leads?.length > 0 && <span className="ico">{Icon.bell}{b.leads.length}</span>}
                </span>
              </button>
              <span className={`bday-in ${inDays === 0 ? "now" : ""}`}>
                {inDays === 0 ? "Heute 🎉" : inDays === 1 ? "Morgen" : `in ${inDays} T.`}
              </span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

function BirthdayEditor({ initial, isNew, onSave, onDelete, onClose }) {
  const [b, setB] = useState(() => ({ leads: [], year: "", ...initial }));
  const set = (patch) => setB((p) => ({ ...p, ...patch }));
  const maxDay = daysInMonth(2024, b.month); // Schaltjahr, damit der 29.2. möglich ist
  const thisYear = fromKey(todayKey()).getFullYear();
  const yearNum = Number(b.year);
  const yearOk = !b.year || (Number.isInteger(yearNum) && yearNum >= 1900 && yearNum <= thisYear);

  function toggleLead(v) {
    set({ leads: b.leads.includes(v) ? b.leads.filter((x) => x !== v) : [...b.leads, v].sort((x, y) => x - y) });
  }
  function submit(e) {
    e.preventDefault();
    if (!b.name.trim() || !yearOk) return;
    onSave({ ...b, name: b.name.trim(), day: Math.min(b.day, maxDay), year: b.year ? yearNum : "" });
  }

  return (
    <div className="sheet-wrap" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="sheet-head">
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">{Icon.close}</button>
          <h3>{isNew ? "Neuer Geburtstag" : "Geburtstag"}</h3>
          <button type="submit" className="btn-save" disabled={!b.name.trim() || !yearOk}>Speichern</button>
        </div>

        <div className="sheet-body">
          <input className="title-input" placeholder="Wer hat Geburtstag?" value={b.name} autoFocus={isNew} onChange={(e) => set({ name: e.target.value })} />

          <div className="grid3">
            <div>
              <label className="lbl">Tag</label>
              <select value={Math.min(b.day, maxDay)} onChange={(e) => set({ day: Number(e.target.value) })}>
                {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}.</option>)}
              </select>
            </div>
            <div>
              <label className="lbl">Monat</label>
              <select value={b.month} onChange={(e) => set({ month: Number(e.target.value) })}>
                {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="lbl">Jahr</label>
              <input inputMode="numeric" placeholder="optional" maxLength={4} value={b.year} onChange={(e) => set({ year: e.target.value.replace(/\D/g, "") })} />
            </div>
          </div>
          {!yearOk && <p className="error">Bitte ein Jahr zwischen 1900 und {thisYear} eingeben.</p>}
          <p className="hint">Mit Geburtsjahr siehst du, wie alt die Person wird. Der Geburtstag wiederholt sich jedes Jahr automatisch.</p>

          <label className="lbl">{Icon.bell} Erinnern</label>
          <div className="chips small">
            {BIRTHDAY_LEADS.map((o) => (
              <button type="button" key={o.value} className={`chip ${b.leads.includes(o.value) ? "on" : ""}`} onClick={() => toggleLead(o.value)}>{o.label}</button>
            ))}
          </div>
          {b.leads.length > 0 && <p className="hint">Die Erinnerung kommt um die Uhrzeit für ganztägige Einträge aus den Einstellungen.</p>}

          {!isNew && <button type="button" className="btn-delete" onClick={() => onDelete(b.id)}>Geburtstag löschen</button>}
        </div>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------- Einstellungen
function SettingsView({ state, setState, sync, runSync, showToast }) {
  const [secret, setSecret] = useState(state.settings.secret);
  const [push, setPush] = useState("…");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [newCat, setNewCat] = useState(null);
  const fileRef = useRef(null);
  const needsInstall = isIos() && !isStandalone();

  useEffect(() => { pushStatus().then(setPush); }, []);

  const setSettings = (patch) => setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));

  async function doEnable() {
    setError(""); setBusy(true);
    try {
      setSettings({ secret });
      await enablePush(secret);
      setPush("on");
      showToast("Benachrichtigungen aktiviert");
    } catch (e) { setError(e.message); }
    setBusy(false);
  }
  async function doTest() {
    setError(""); setBusy(true);
    try { await sendTest(state.settings.secret); showToast("Test gesendet – gleich sollte etwas aufpoppen"); }
    catch (e) { setError(e.message); }
    setBusy(false);
  }

  function exportData() {
    const blob = new Blob([JSON.stringify({ ...state, settings: { ...state.settings, secret: "" } }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `planer-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  async function importData(file) {
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.items)) throw new Error();
      setState((s) => ({ ...s, items: data.items, birthdays: Array.isArray(data.birthdays) ? data.birthdays : s.birthdays || [], categories: data.categories?.length ? data.categories : s.categories, settings: { ...s.settings, allDayTime: data.settings?.allDayTime || s.settings.allDayTime, holidayRegion: data.settings?.holidayRegion ?? s.settings.holidayRegion } }));
      showToast(`${data.items.length} Einträge importiert`);
    } catch { setError("Die Datei ist kein gültiges Planer-Backup."); }
  }

  function saveCat(cat) {
    setState((s) => {
      const exists = s.categories.some((c) => c.id === cat.id);
      return { ...s, categories: exists ? s.categories.map((c) => (c.id === cat.id ? cat : c)) : [...s.categories, cat] };
    });
    setNewCat(null);
  }
  function deleteCat(id) {
    if (state.categories.length <= 1) return;
    const used = state.items.filter((i) => i.category === id).length;
    if (used && !confirm(`${used} Einträge nutzen diese Kategorie. Trotzdem löschen?`)) return;
    setState((s) => {
      const rest = s.categories.filter((c) => c.id !== id);
      return { ...s, categories: rest, items: s.items.map((i) => (i.category === id ? { ...i, category: rest[0].id } : i)) };
    });
    setNewCat(null);
  }

  const syncText = {
    idle: "–", syncing: "Synchronisiere …", nosecret: "Kein Schlüssel eingetragen",
    secret: "Schlüssel falsch", server: "Server-Fehler (Redis/Umgebungsvariablen prüfen)", offline: "Keine Verbindung",
    ok: sync.at ? `Aktuell · ${sync.count} Erinnerungen geplant` : "Aktuell",
  }[sync.status];

  return (
    <>
      <header className="bar plain"><div className="bar-title"><h1>Einstellungen</h1></div></header>

      {needsInstall && (
        <div className="card warn">
          <b>App installieren</b>
          <p>Damit Benachrichtigungen auf dem iPhone funktionieren: In Safari unten auf <b>Teilen</b> tippen → <b>„Zum Home-Bildschirm“</b> → dann den Planer über das neue Icon öffnen.</p>
        </div>
      )}

      <h2 className="sec">Benachrichtigungen</h2>
      <div className="card">
        <label className="lbl">Geheimer Schlüssel (APP_SECRET)</label>
        <input type="password" value={secret} placeholder="Wie in Vercel eingetragen" onChange={(e) => setSecret(e.target.value)} onBlur={() => setSettings({ secret })} />
        <div className="status-line">
          <span className={`dot ${push === "on" ? "green" : push === "denied" ? "red" : ""}`} />
          {{ on: "Auf diesem Gerät aktiv", off: "Nicht aktiviert", denied: "Im System blockiert", unsupported: needsInstall ? "Erst installieren" : "Nicht unterstützt", "…": "…" }[push]}
        </div>
        <div className="status-line">
          <span className={`dot ${sync.status === "ok" ? "green" : ["secret", "server"].includes(sync.status) ? "red" : ""}`} />
          {syncText}
        </div>
        <div className="btn-row">
          <button className="btn" disabled={busy || !secret} onClick={doEnable}>{push === "on" ? "Neu verbinden" : "Aktivieren"}</button>
          <button className="btn ghost" disabled={busy || push !== "on"} onClick={doTest}>Test senden</button>
          <button className="btn ghost" disabled={busy || !state.settings.secret} onClick={runSync}>Sync</button>
        </div>
        {error && <p className="error">{error}</p>}
      </div>

      <div className="card">
        <label className="lbl">Erinnerung bei ganztägigen Einträgen um</label>
        <input type="time" value={state.settings.allDayTime} onChange={(e) => e.target.value && setSettings({ allDayTime: e.target.value })} />
      </div>

      <h2 className="sec">Feiertage</h2>
      <div className="card">
        <label className="lbl">Gesetzliche Feiertage für</label>
        <select value={state.settings.holidayRegion || ""} onChange={(e) => setSettings({ holidayRegion: e.target.value })}>
          {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <p className="hint">Feiertage erscheinen in Heute, Woche und Monat. Über den Filter kannst du sie auch ausblenden.</p>
      </div>

      <h2 className="sec">Kategorien</h2>
      <div className="card list">
        {state.categories.map((c) => (
          <button key={c.id} className="cat-row" onClick={() => setNewCat({ ...c })}>
            <span className="cat-dot" style={{ background: c.color }}>{c.emoji}</span>
            <span>{c.name}</span>
            {Icon.right}
          </button>
        ))}
        <button className="cat-row add" onClick={() => setNewCat({ id: uid(), name: "", emoji: "⭐", color: COLORS[5], isNew: true })}>
          <span className="cat-dot">{Icon.plus}</span><span>Neue Kategorie</span>
        </button>
      </div>

      {newCat && (
        <div className="sheet-wrap" onClick={() => setNewCat(null)}>
          <div className="sheet small" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <button className="icon-btn" onClick={() => setNewCat(null)}>{Icon.close}</button>
              <h3>{newCat.isNew ? "Neue Kategorie" : "Kategorie"}</h3>
              <button className="btn-save" disabled={!newCat.name.trim()} onClick={() => { const { isNew, ...c } = newCat; saveCat({ ...c, name: c.name.trim() }); }}>Fertig</button>
            </div>
            <div className="sheet-body">
              <div className="grid-emoji">
                <input className="emoji-input" value={newCat.emoji} maxLength={4} onChange={(e) => setNewCat({ ...newCat, emoji: e.target.value })} />
                <input placeholder="Name" value={newCat.name} autoFocus={newCat.isNew} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} />
              </div>
              <label className="lbl">Farbe</label>
              <div className="colors">
                {COLORS.map((c) => <button key={c} className={newCat.color === c ? "on" : ""} style={{ background: c }} onClick={() => setNewCat({ ...newCat, color: c })} />)}
              </div>
              {!newCat.isNew && state.categories.length > 1 && <button className="btn-delete" onClick={() => deleteCat(newCat.id)}>Kategorie löschen</button>}
            </div>
          </div>
        </div>
      )}

      <h2 className="sec">Daten</h2>
      <div className="card">
        <p className="hint">Deine Einträge liegen nur auf diesem Gerät. Mach ab und zu ein Backup – z. B. bevor du den Browser-Speicher leerst oder das Handy wechselst.</p>
        <div className="btn-row">
          <button className="btn ghost" onClick={exportData}>Backup exportieren</button>
          <button className="btn ghost" onClick={() => fileRef.current?.click()}>Backup importieren</button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files[0] && importData(e.target.files[0])} />
      </div>
      <p className="footer">Planer · {state.items.length} Einträge · {(state.birthdays || []).length} Geburtstage gespeichert</p>
    </>
  );
}
