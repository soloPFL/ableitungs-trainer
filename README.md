# Ableitungs-Trainer

Web-App zum Üben von Ableitungen – von einfach bis BWL Bachelor. Läuft komplett im Browser (GitHub Pages), ohne Anmeldung, und lässt sich als App installieren und offline nutzen.

## Funktionen

- **Mathematische Antwortprüfung:** Jede gleichwertige Schreibweise zählt (`2x+6`, `6+2*x`, `2(x+3)`, `1/(2√x)`, `-3x^-2` …). Eine Live-Vorschau zeigt, wie die Eingabe verstanden wird.
- **Typische Fehler werden erkannt** und erklärt, z.B. vergessene innere Ableitung, Vorzeichenfehler bei cos, vertauschte Reihenfolge in der Quotientenregel.
- **Stufentipps:** erst die Regel, dann der erste Rechenschritt, dann der vollständige Lösungsweg.
- **Stufen:** Einfach, Mittel, Schwer, Kurvendiskussion, BWL Bachelor – oder eine eigene Auswahl an Themen.
- **Themen:** Potenz-, Faktor-, Summen-, Produkt-, Quotienten- und Kettenregel, e-Funktion, Logarithmus, Sinus/Kosinus, höhere Ableitungen, Steigung, Tangente, Extrem- und Wendestellen, Grenzkosten/-erlös/-gewinn, Stückkosten, Gewinnmaximum, Cournot-Punkt, Betriebsminimum/-optimum, Punkt- und Bogenelastizität.
- **Testmodus:** 10 Aufgaben ohne Hilfen, danach Auswertung mit Note und Musterlösungen.
- **Statistik:** Serie, Bestserie und Fortschritt pro Thema werden auf dem Gerät gespeichert. Optional kommen schwache Themen öfter dran.
- **Arbeitsblatt:** Aufgaben drucken oder als PDF speichern (Lösungen am Ende, direkt darunter oder ohne) sowie als LaTeX-Datei herunterladen.
- **Mobil:** Mathe-Tastenleiste (x², √, eˣ, ln, sin …), Dunkelmodus, Offline-Nutzung (PWA).

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `index.html` | Oberfläche und Formelübersicht |
| `css/style.css` | Gestaltung inkl. Dunkelmodus und Druckansicht |
| `js/parser.js` | Ausdrucks-Parser, Auswertung, Vergleich, LaTeX-Vorschau |
| `js/tasks.js` | Aufgaben-Generatoren mit Tipps, Lösungswegen und typischen Fehlern |
| `js/app.js` | Bedienung, Statistik, Testmodus, Arbeitsblatt |
| `sw.js`, `manifest.webmanifest` | Offline-Nutzung / Installation als App |

## Tests

```bash
node tests/run.js
```

Prüft den Parser und erzeugt von jedem Aufgabentyp 300 Aufgaben: Die Musterlösung muss als richtig erkannt werden, typische Fehler dürfen nicht mit der Lösung übereinstimmen.

```bash
node tests/mathcheck.js
```

Rechnet die Mathematik unabhängig nach: Die angezeigte Funktion wird numerisch abgeleitet und mit der Musterlösung verglichen; Extremstellen, Cournot-Punkt, Betriebsoptimum/-minimum und Elastizitäten werden per Suche bzw. Formel kontrolliert.

## Neue Aufgabentypen

In `js/tasks.js` mit `gen(id, thema, stufen, () => ({ ... }))` registrieren. Die Antwort wird als Ausdruck (`answer: { kind: 'expr', expr: '6*x^2' }`) oder als Zahl(en) (`answer: { kind: 'num', values: [3], tol: 1e-6 }`) angegeben. Danach `node tests/run.js` ausführen.

## Lizenz

© 2026 soloPFL. Der Ableitungs-Trainer (Quellcode, Aufgaben, Texte und Grafiken) steht unter der Lizenz
[Creative Commons Namensnennung – Nicht kommerziell 4.0 International (CC BY-NC 4.0)](https://creativecommons.org/licenses/by-nc/4.0/deed.de), siehe [`LICENSE`](LICENSE).

Das heißt: Du darfst die App und ihre Inhalte teilen und bearbeiten, solange du soloPFL als Urheber nennst, einen Link zur Lizenz angibst, Änderungen kenntlich machst und alles **nicht kommerziell** nutzt.

Eingebundene Bibliotheken Dritter (MathJax, Apache License 2.0) behalten ihre eigenen Lizenzen.

Versionen bis einschließlich Commit `5f49564` (28.11.2026) wurden unter CC0 1.0 veröffentlicht und bleiben unter dieser Lizenz.
