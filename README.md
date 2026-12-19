# Arefi ITPraxis

Praktische Vorbereitung auf den Job als IT-Techniker, IT-Support und Junior-Systemadministrator – auf Persisch, Deutsch und Englisch.

- **Handy (Android/iPhone):** https://arefi2027.github.io/arefi-itpraxis/ öffnen und „App installieren“ bzw. „Zum Home-Bildschirm“ wählen.
- **Windows, macOS, Linux:** Installationsdateien unter [Releases](https://github.com/arefi2027/arefi-itpraxis/releases/latest).

## Inhalt (Version 2.12)

- 102 Praxismodule in 11 Lernstrecken: Client-Support, Netzwerk und Speicher, Windows Server 2025, Linux-Server, Microsoft 365, Cisco-Netzwerke (CCNA-Niveau), Infrastruktur, IT-Betrieb und Sicherheit, Daten und Skripte, Moderne Infrastruktur (Git, Terraform, CI/CD, Container, Monitoring, SIEM, Zero Trust, AWS/Azure) und Prüfungsvorbereitung AP1/AP2.
- Jedes Modul mit Laborübung, Fehlersuche, Entscheidungshilfe, Interviewfragen und Wissenscheck; Lernnachweis als PDF nach Abschluss einer Lernstrecke.
- Netzpläne in den Laboren, Suche über alle Inhalte (Strg+K), helles und dunkles Design.
- Unabhängiges Lernangebot: Cisco®, CCNA®, Microsoft® und andere genannte Marken gehören ihren Inhabern; keine Verbindung zu diesen Herstellern.

## Sicherheit

- Updates der PC-Programme werden nur installiert, wenn `version.json` mit dem Ed25519-Schlüssel des Projekts signiert ist (`version.json.sig`) und die SHA-256-Prüfsumme der heruntergeladenen Datei stimmt.
- Die Web-App lädt keine fremden Skripte (Content Security Policy) und speichert den Lernstand nur auf dem eigenen Gerät.
- Sicherheitsprobleme bitte nicht öffentlich melden, sondern über „Security → Report a vulnerability“.

## Lernstand sichern

Unter „Mein Lab“ kannst du über den JSON-Export den gesamten gespeicherten
Lernstand sichern (einschließlich Kursen, Quiz, Projekten, Hardwareübungen,
Subnetztrainer und Zertifikatsnamen). Die automatische Dateisicherung verwendet
dasselbe Format. Alte JSON-Sicherungen (Version 1) lassen sich weiterhin
importieren; diese enthalten nur den Hauptlernstand und überschreiben keine
separaten Kurs- oder Übungsdaten. Beim Zurücksetzen wird auch der separate
Lernstand gelöscht. Exportiere zuvor eine separate Datei, da die automatische
Sicherungsdatei beim nächsten Speichern überschrieben werden kann. Die
Sicherungsdatei kann persönliche Notizen und den Zertifikatsnamen enthalten;
bewahre sie geschützt auf.

## Entwicklung

Für die Web-App ist kein Build-Schritt erforderlich. Mit Node.js 22 oder neuer:

```sh
node --test tests/*.test.cjs
find . -maxdepth 1 -type f -name '*.js' -print0 | xargs -0 -n 1 node --check
```

GitHub Actions führt diese Prüfungen bei Pull Requests und Änderungen an
`main` aus. Zusätzlich wird der Export, Reset und Import in einem echten
Chromium-Browser mit Playwright getestet (einschließlich alter und ungültiger
Sicherungsdateien). Bei neuen lokalen Lernstand-Schlüsseln muss auch die Liste in
`progress-backup.js` aktualisiert und getestet werden.
