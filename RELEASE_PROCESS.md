# Release-Prozess

Dieser Branch enthält fertige Artefakte, nicht den Entwicklungsquellcode.
Ein Release wird nur nach vollständig erfolgreicher Prüfung veröffentlicht.

Vor jedem neuen Release:

1. Den **tatsächlich für den Build verwendeten** Quellstand in GitHub
   committen. Die Datei `version.json` in diesem Commit muss die Release-Version
   enthalten. Arbeitskopien mit nicht committed Änderungen sind kein
   reproduzierbarer Quellstand.
2. Die vollständige 40-stellige Commit-SHA in `files/SOURCE_COMMIT` hinterlegen.
   Die Workflow-Prüfung lädt genau diesen Commit statt des beweglichen Branchs
   `main`. Bestehende Tags werden nicht verschoben.
3. Alle fünf Desktop-Artefakte, das WebApp-ZIP und die zur Version gehörige
   signierte `version.json`, `version.json.sig` sowie `NOTES.md` bereitstellen.
   `files/WEBAPP.sha256` muss den 64-stelligen SHA-256-Digest des fertigen
   WebApp-ZIPs enthalten (ohne Dateinamen). Keine Dateien älterer Versionen
   im Verzeichnis lassen.
4. Eine Vorabversion behält `files/PRERELEASE`. Zur Freigabe den Marker nach
   den Plattformtests entfernen. Eine bisherige Vorabversion wird nur dann
   zur offiziellen Version, wenn ihr Tag und alle veröffentlichten Dateien
   mit dem geprüften Stand übereinstimmen.

Die aktuelle historische Version 2.16.15 hat keinen nachgewiesenen
passenden Quell-Commit in diesem Repository. Die fehlenden Metadaten werden
bewusst **nicht** erfunden. Der Workflow verweigert eine Publikation, bis das
nachgewiesen ist. Alte Tags bleiben unangetastet; bei einer falschen
historischen Zuordnung ist eine neue, nachvollziehbare Version erforderlich.

Die Prüfungen vergleichen Versionen, Referenzen, Dateigrößen und Prüfsummen.
Sie beweisen nicht, dass die Binärdateien wirklich aus dem angegebenen
Commit erzeugt wurden, und prüfen die Ed25519-Signatur noch nicht
kryptografisch. Dafür müssen die Desktop-Buildquellen, die reproduzierbare
Build-Pipeline und der vertrauenswürdige öffentliche Prüfschlüssel
bereitgestellt werden. Der private Signierschlüssel gehört niemals ins Repo.

Lokal: `python3 -m unittest discover -s scripts -p 'test_*.py'`.
