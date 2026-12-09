// Gesetzliche Feiertage in Deutschland (bundesweit + je Bundesland)
import { toKey, fromKey, addDays } from "./schedule";

export const REGIONS = [
  { id: "", name: "Keine Feiertage anzeigen" },
  { id: "DE", name: "Nur bundesweite" },
  { id: "BW", name: "Baden-Württemberg" },
  { id: "BY", name: "Bayern" },
  { id: "BE", name: "Berlin" },
  { id: "BB", name: "Brandenburg" },
  { id: "HB", name: "Bremen" },
  { id: "HH", name: "Hamburg" },
  { id: "HE", name: "Hessen" },
  { id: "MV", name: "Mecklenburg-Vorpommern" },
  { id: "NI", name: "Niedersachsen" },
  { id: "NW", name: "Nordrhein-Westfalen" },
  { id: "RP", name: "Rheinland-Pfalz" },
  { id: "SL", name: "Saarland" },
  { id: "SN", name: "Sachsen" },
  { id: "ST", name: "Sachsen-Anhalt" },
  { id: "SH", name: "Schleswig-Holstein" },
  { id: "TH", name: "Thüringen" },
];

// Ostersonntag nach der Gaußschen Osterformel (gregorianisch)
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return toKey(new Date(y, month - 1, day));
}

const ALL = null; // bundesweit
const fixed = (y, m, d) => toKey(new Date(y, m - 1, d));

function list(y) {
  const e = easter(y);
  // Buß- und Bettag: Mittwoch vor dem 23. November
  const nov23 = new Date(y, 10, 23);
  const bussTag = toKey(new Date(y, 10, 23 - (((nov23.getDay() - 3 + 7) % 7) || 7)));
  return [
    [fixed(y, 1, 1), "Neujahr", ALL],
    [fixed(y, 1, 6), "Heilige Drei Könige", ["BW", "BY", "ST"]],
    [fixed(y, 3, 8), "Internationaler Frauentag", y >= 2023 ? ["BE", "MV"] : ["BE"]],
    [addDays(e, -2), "Karfreitag", ALL],
    [e, "Ostersonntag", ["BB"]],
    [addDays(e, 1), "Ostermontag", ALL],
    [fixed(y, 5, 1), "Tag der Arbeit", ALL],
    [addDays(e, 39), "Christi Himmelfahrt", ALL],
    [addDays(e, 49), "Pfingstsonntag", ["BB"]],
    [addDays(e, 50), "Pfingstmontag", ALL],
    [addDays(e, 60), "Fronleichnam", ["BW", "BY", "HE", "NW", "RP", "SL"]],
    [fixed(y, 8, 15), "Mariä Himmelfahrt", ["SL", "BY"]],
    [fixed(y, 9, 20), "Weltkindertag", ["TH"]],
    [fixed(y, 10, 3), "Tag der Deutschen Einheit", ALL],
    [fixed(y, 10, 31), "Reformationstag", ["BB", "HB", "HH", "MV", "NI", "SN", "ST", "SH", "TH"]],
    [fixed(y, 11, 1), "Allerheiligen", ["BW", "BY", "NW", "RP", "SL"]],
    [bussTag, "Buß- und Bettag", ["SN"]],
    [fixed(y, 12, 25), "1. Weihnachtstag", ALL],
    [fixed(y, 12, 26), "2. Weihnachtstag", ALL],
  ];
}

const cache = new Map();
// Map Datum -> Name für ein Jahr und eine Region
function forYear(y, region) {
  const ck = `${y}-${region}`;
  if (!cache.has(ck)) {
    const map = new Map();
    for (const [key, name, states] of list(y)) {
      if (states === ALL || states.includes(region)) map.set(key, name);
    }
    cache.set(ck, map);
  }
  return cache.get(ck);
}

export function holidayName(region, key) {
  if (!region) return null;
  return forYear(fromKey(key).getFullYear(), region).get(key) || null;
}

export function holidaysForDay(region, key) {
  const name = holidayName(region, key);
  return name ? [{ holiday: { id: key, name }, date: key }] : [];
}
