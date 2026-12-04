# Sonar-Duell – Schiffe versenken online

Ein Schiffe-versenken-Spiel für **zwei Handys**. Jeder spielt auf seinem eigenen iPhone, egal wo ihr seid.

## So spielt ihr

1. Handy 1 öffnet das Spiel und tippt auf **Neues Spiel starten**. Es erscheint ein Code aus 4 Buchstaben, zum Beispiel `PQSK`.
2. Mit **Link teilen** schickt ihr den Link per WhatsApp oder iMessage an Handy 2. Alternativ tippt Handy 2 den Code ein und drückt **Beitreten**.
3. Beide stellen ihre Schiffe auf:
   - **Zufällig** würfelt die Flotte neu.
   - Ein Schiff antippen, dann ein leeres Feld antippen: Das Schiff springt dorthin.
   - **Drehen** dreht das angetippte Schiff.
4. Beide drücken **Bereit!**. Dann geht's los.
5. Wer dran ist, tippt aufs gegnerische Meer. Bei einem Treffer darf man nochmal.
6. Wer zuerst alle 5 gegnerischen Schiffe versenkt, gewinnt. Mit **Nochmal spielen** gibt's eine Revanche, und dann fängt der andere an.

Tipp: In Safari auf **Teilen → Zum Home-Bildschirm** tippen, dann sieht das Spiel aus wie eine echte App.

## Wie funktioniert das online?

Die Handys schicken sich kleine Nachrichten über einen kostenlosen, öffentlichen
"Briefkasten-Server" (MQTT-Broker von HiveMQ und EMQX). Dafür braucht ihr
**kein Konto und keinen eigenen Server**. Jeder Raum-Code ist ein eigenes Fach im Briefkasten.

Gut zu wissen: Die Server sind öffentlich, also bitte keine Geheimnisse ins Spiel schreiben.
Für ein Spiel ist das kein Problem.

## Die Dateien

| Datei | Was steckt drin? |
|---|---|
| `index.html` | Die Bildschirme: Start, Warten, Aufstellen, Spiel, Ende |
| `style.css` | Farben und Aussehen. Ganz oben stehen die Farben zum Ausprobieren |
| `spiel.js` | Die Spielregeln. Ganz oben steht der Block `EINSTELLUNGEN` |
| `netz.js` | Die Verbindung zwischen den beiden Handys |
| `lib/mqtt.min.js` | Fertige Hilfs-Bibliothek für die Verbindung (nicht ändern) |
| `manifest.json`, `sw.js`, `icon-*.png` | Damit es als App auf dem Home-Bildschirm läuft |

## Ideen zum Selbermachen

- In `spiel.js` bei `EINSTELLUNGEN` die Flotte ändern, z. B. `FLOTTE: [4, 3, 3, 2, 2, 1]`.
  **Wichtig:** Beide Handys müssen dieselbe Version haben.
- `NOCHMAL_BEI_TREFFER: false` macht das Spiel strenger.
- In `style.css` die Farben oben bei `:root` ändern, z. B. `--sonar: #ffcc00;` für gelbes Leuchten.
