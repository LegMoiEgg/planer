# Planer 📅

Deine persönliche Planer-App fürs Handy: Termine, Events und Erinnerungen (z. B. Blumen gießen).
Design in Rot und Dunkelgrau, läuft auf Vercel, alle Daten bleiben im localStorage auf deinem Handy.

**Funktionen**
- Ansichten: Heute (mit „Überfällig“ und „Demnächst“), Woche, Monat
- Wiederholungen: alle X Tage, wöchentlich an bestimmten Tagen, monatlich, jährlich
- Wiederholungen mit Enddatum, z. B. täglich nur vom 9.12. bis 15.12.
- Geburtstage 🎂: Name, Tag und Monat (Jahr optional, dann mit Alter). Sie kommen jedes Jahr automatisch wieder, mit Erinnerung am Tag oder 1, 3 bzw. 7 Tage vorher
- **„X Tage nach Erledigt“**: Der nächste Termin richtet sich danach, wann du abgehakt hast (ideal für Pflanzen). Bis du abhakst, kommt täglich eine Erinnerung.
- Mehrtägige ganztägige Einträge (z. B. Urlaub): als farbiges Band mit „Tag 3 von 10“ und als Balken im Monatskalender
- Gesetzliche Feiertage (bundesweit oder für dein Bundesland, in den Einstellungen wählbar)
- Filter über Heute/Woche/Monat: Kategorien, Geburtstage und Feiertage ein- und ausblenden (Doppeltippen = nur diese zeigen)
- Erinnerungen zur Uhrzeit und/oder vorher (5 Min bis 1 Tag), „Nochmal erinnern“ in 1 Std/3 Std/morgen
- Eigene Kategorien mit Emoji und Farbe
- Backup exportieren und importieren
- Kein Login: Ein geheimer Schlüssel schützt die Server-Funktionen

**So funktioniert's:** Die App schickt nur die *Zeitpunkte und Texte* der kommenden Erinnerungen (60 Tage im Voraus) an einen kleinen Speicher (Upstash Redis). cron-job.org ruft jede Minute `/api/cron` auf, und der Server verschickt alles, was fällig ist, als Push-Nachricht.

---

## Einrichtung (einmalig, ca. 15 Minuten)

### 1. Auf Vercel hochladen
- ZIP entpacken und den Ordner als neues Repository auf GitHub hochladen
- Auf vercel.com → **Add New → Project** → das Repository importieren → **Deploy**
  (Alternativ im Ordner: `npx vercel`)

### 2. Redis-Speicher anlegen (kostenlos)
- Im Vercel-Projekt: **Storage** → **Upstash for Redis** (Marketplace) → kostenlosen Plan wählen → mit dem Projekt verbinden.
  Die Zugangsdaten werden automatisch als Umgebungsvariablen eingetragen.

### 3. Schlüssel erzeugen
Im Projektordner (Node.js nötig):
```
npm install
npm run vapid
```
Das gibt einen **Public Key** und einen **Private Key** aus.

### 4. Umgebungsvariablen in Vercel eintragen
**Settings → Environment Variables**:

| Name | Wert |
|---|---|
| `VAPID_PUBLIC_KEY` | Public Key aus Schritt 3 |
| `VAPID_PRIVATE_KEY` | Private Key aus Schritt 3 |
| `VAPID_SUBJECT` | `mailto:deine@email.de` |
| `APP_SECRET` | app secret |

Danach unter **Deployments** → beim neuesten Deployment **⋯ → Redeploy**, damit die Variablen greifen.

### 5. App aufs Handy
- **iPhone:** In Safari öffnen → **Teilen** → **„Zum Home-Bildschirm“** → den Planer ab jetzt immer über das Icon öffnen.
  (Push klappt auf dem iPhone nur so, ab iOS 16.4.)
- **Android:** In Chrome öffnen → Menü → **„App installieren“** bzw. „Zum Startbildschirm hinzufügen“.
- In der App: **Einstellungen** → `APP_SECRET` eintragen → **Aktivieren** → Benachrichtigungen erlauben → **Test senden**.

### 6. cron-job.org einrichten
- Kostenlos registrieren auf cron-job.org → **Create cronjob**
- **URL:** `https://DEINE-APP.vercel.app/api/cron`
- **Zeitplan:** Every minute (jede Minute)
- Unter **Advanced → Headers** hinzufügen:
  `Authorization` = `Bearer DEIN_APP_SECRET`
  (Alternativ geht auch die URL `…/api/cron?key=DEIN_APP_SECRET`, der Header ist aber sicherer.)
- Speichern. Bei Erfolg zeigt der Verlauf dort „200 OK“.

Fertig! 🎉

---

## Gut zu wissen
- **Backup:** Die Einträge liegen nur auf dem Handy. Ab und zu unter Einstellungen → „Backup exportieren“ sichern.
- **60-Tage-Fenster:** Erinnerungen werden 60 Tage im Voraus geplant. Bei jedem Öffnen der App verlängert sich das automatisch. Kurz vor Ablauf bekommst du einen Hinweis, die App einmal zu öffnen.
- **Fehlersuche:** Steht in den Einstellungen „Server-Fehler“, fehlen meist Redis oder Umgebungsvariablen (Schritt 2 und 4), oder es wurde nach dem Eintragen nicht neu deployed.
- **Lokal testen:** `npm run dev` → http://localhost:3000 (Push braucht die Umgebungsvariablen in einer Datei `.env.local`).

## Projektstruktur
```
app/Planner.jsx        Oberfläche (Heute, Woche, Monat, Editor, Einstellungen)
app/globals.css        Design (Farben oben als Variablen)
lib/schedule.js        Wiederholungs- und Erinnerungslogik
lib/store.js           localStorage, Sync, Push-Anmeldung
lib/server.js          Redis, Push-Versand, Schlüssel-Prüfung
app/api/cron           Wird jede Minute aufgerufen, verschickt fällige Pushes
app/api/sync           Empfängt die geplanten Erinnerungen
app/api/subscribe      Speichert das Push-Abo des Handys
app/api/test           Test-Benachrichtigung
public/sw.js           Service Worker (zeigt Pushes an)
```
