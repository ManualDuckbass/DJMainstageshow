# DJMainstageshow · Mainstage 2.0 Beta 2

Lokale Lichtshow für aufgenommene DJ-Sets unter Windows 11 x64. Enthalten sind die virtuelle Bühne, das Lichtpult, der Show-Editor, die automatische Lichtregie, der Blindtest und der Videoexport. Die Show kann schnelle Lichtwechsel enthalten.

## Installation

Der Installer heißt Mainstage-Beta-Setup-2.0.0.14-x64.exe. Er benötigt Microsoft Edge WebView2. Zur Bedienung siehe [Kurzstart](win/beta7/Kurzstart.txt).

Beim ersten Track mit aktivierter KI lädt die App rund 875 MB an Paketen und Modellgewichten. Die Analyse läuft lokal auf der CPU. Demucs trennt Spuren für All-In-One-Infer. Das Programm übernimmt passende Beatpositionen und Abschnittsgrenzen und kombiniert diese mit der internen Kick-Analyse. Bei Fehlern bleibt die klassische Analyse verfügbar. Cache und Protokoll liegen unter %LOCALAPPDATA%/Mainstage/AI2.

## Windows-Installer unter Linux bauen

Benötigt werden Bash, Python 3.12 mit pefile, MinGW-w64 x64 (POSIX, einschließlich windres), NSIS 3 und 7-Zip mit dem Befehl 7z. Im Projektstamm ausführen

    bash win/beta7/package.sh

Der Installer entsteht im Projektstamm. Das Skript extrahiert die enthaltenen Dateien und prüft Prüfsumme, Architektur, eingebettete Oberfläche und Paketinhalt. Für einen vollständigen Funktionstest unter Windows einen eigenen Track mit und ohne KI laden, die Show speichern und nach einem Neustart erneut öffnen.

## Tests

Die Planung lässt sich ohne Windows und ohne Browser prüfen (Node.js 20 oder neuer)

    node --test win/beta7/test/*.test.js

## Aufbau

- focus131.html enthält die Basis der Bühne. prepare.py erzeugt daraus mit den Modulen in win/beta7 die eingebettete Oberfläche.
- engine.js plant die Lichtregie: Dramaturgie, gewichtete Auswahl, Showgedächtnis, Motive, Paletten und Kopfbewegung. Das Modul kennt weder Bühne noch Oberfläche. director.js überträgt den Plan auf Köpfe, Laser, LED und Effekte und verwaltet die Fassungen.
- stage.js ergänzt die Bühne um Kabelwege, Traversenlicht und LED-Leisten vor der Wand sowie das Glühverhalten der Blinder.
- buildup.js enthält Build-Up und Drop: Taktsperre, schnelle Anschlagserkennung, Track-Phasen, fließender oder gestufter Aufbau, Pause vor dem Drop, Blitzdauer. buCalm hört die kurze Ruhe direkt vor dem Drop (halber bis vier Beats), dort enden die Pulse. Läuft die Musik durch, enden sie einen Beat vor dem Drop. Alle Schwellen und Presets stehen oben in buildConfig. buildup.py bindet es ein.
- drops.js führt Groove und Drop wie ein Mensch am Pult. Eine Figur bestimmt, wohin Köpfe und Laser gemeinsam zeigen, ein Riff verteilt Kick, Clap und Off-Beat auf feste Lampengruppen. dpListen hört Takt für Takt, wie voll die Musik ist, was neu einsetzt und wo ein Kick-Fill kommt. Danach richten sich Bildwechsel, Master, Laser und Weiß. Ohne Neues ändert sich immer nur eine Sache. Häufigkeiten je Genre und alle Schwellen stehen in dropConfig am Anfang der Datei. Für Trap und Dubstep erkennt dpHalfTime die Snare auf Schlag 3 (auch bei einem mit 70 BPM gezählten Raster). Dann gelten die Riffs in dpHalf: Sie folgen den gemessenen Schlägen, das ganze Rig blitzt höchstens alle 0,34 s, alles Schnellere wandert durch sechs gleich große Zonen. Im Drop von Trap/Dubstep führt die Laserreihe hinter dem Pult: zehn Projektoren, fest an ihrem Platz. dpMoves gibt die Bewegung vor, dpGates schaltet einzelne Strahlen in Sechzehnteln an und aus, dpShows legt für jede Achtel fest, ob die Reihe leuchtet (L), weiß gespiegelt antwortet (W) oder dunkel ist. Alle drei gelten für den ganzen Drop, dpBuild macht die Bewegung in vier Teilen größer. dpScene wählt das Bild des Moments. Die Reihe schwingt auf jedem Beat einmal hin und zurück (dpSwingAt), auf schnellen Beats zweimal: dpFast nimmt dafür den Weg in den nächsten Takt, im Lauf des Drops immer mehr Beats, und jeden Beat mit mindestens vier gemessenen Schlägen (rush). Die Köpfe bleiben dunkel bis auf Akzente auf der Snare und die Antwort am Ende von vier Takten (dpAnswer). Die ganze Reihe geht höchstens dreimal pro Sekunde an. Schwellen in dropConfig.half. Neue Songs starten in Rot und Weiß, die Palette steht in drops.py. Außerhalb des Drops bleiben in diesem Genre alle automatischen Laser aus, eigene Laser-Cues und das Pult nicht. Beginnt eine Datei direkt mit dem Drop, erkennt dub.js ihn auch ohne Aufbau. Ein rekordbox-Raster wird hier zusätzlich gegen das exakte Raster aus dubGrid geprüft, weil bei Dubstep zu wenige Kicks auf dem Beat liegen. 70 BPM werden verdoppelt (dubDouble), und eine klare Snare auf der 3 korrigiert den Taktanfang. „Halftime: Immer“ (project.feel) überspringt die Erkennung. drops.py bindet das Modul ein. „Groove und Drop: Frei“ in der App schaltet auf das Verhalten von 2.0.0.5 zurück.
- rise.js inszeniert den Build-Up in allen Genres: Die LED-Wände füllen sich Beat für Beat von unten nach oben und sind genau voll, wenn der Rhythmus stoppt (riseFill). Die Lampen kommen auf Taktanfängen Gruppe für Gruppe dazu (riseJoined), ihre Strahlen laufen auf einen Punkt zusammen (riseAim), die Laser folgen in der zweiten Hälfte. Werte in riseConfig. rise.py bindet es ein.
- entry.js führt in allen Genres vom Build-Up in den Drop. Hört das Schnelle kurz vor dem Drop auf, wird das Licht ruhig, aber nicht schwarz (entrySwell, entryLevel), in einer längeren Pause atmet es mit der Stimme (entryHold). Bei Trap/Dubstep klingt der erste Kick in den ersten zwei Takten aus (entryGlow). entryTint rückt die Farben des Aufbaus in die Richtung des folgenden Drops, eigene Farben bleiben. Dazu 14 Kamerafahrten (entryRides) in drei Gruppen: von vorn, von oben und vom DJ-Pult aus. Die Gruppen wechseln sich von Drop zu Drop ab, nach einer ruhigen Stelle kommen zuerst ruhige Fahrten. entry.py bindet es ein.
- tempo.js erkennt Tempowechsel innerhalb eines Tracks, zum Beispiel in Mashups. Jeder Teil mit festem Tempo bekommt ein eigenes Raster, die Takte laufen durch. Zwischen zwei Tempi folgt tpRamp den Schlägen einzeln. tpPunch hört, wo Bass und Mitten zugleich einsetzen. Das tun nur Kick und Snare, damit verwechselt das Raster den Beat nicht mehr mit einem Bass auf dem Off-Beat. Rutscht das Raster bei einem Track mit festem Tempo vom Beat, setzt tpSteady ein exaktes. tpCuts findet Schnitte, die einen Teil eines Beats auslassen, und setzt das Raster danach neu an. Passende Raster, Sets über sieben Minuten und Entwürfe mit eigenen Änderungen bleiben unberührt. rekordbox.py bindet es ein.
- rekordbox.js liest Beatgrid und Cues aus der XML-Sammlung von rekordbox, findet den Track, misst den Versatz an den Kicks und lehnt unpassende Raster ab. rbFit prüft dafür das Raster unmittelbar am Ton, nicht am eigenen Raster. tpSmooth glättet die 10-ms-Stufen dynamischer Raster. rekordbox.py bindet es ein. Bei gleichem Tempo gilt das Raster des DJs auch dann, wenn die eigene Analyse einen halben Beat daneben liegt.
- lead.py bestimmt mit tpLead (tempo.js), wo der Aufbau vor einem Drop beginnt, gibt jedem Drop einen Übergang und lässt ein genaues Raster auch nach der KI-Analyse unverändert.
- live.js sorgt dafür, dass die Show beim Abspielen so läuft wie im Video: Beim Laden wird alles einmal unsichtbar gezeichnet (warmUp), damit die Grafikkarte im Drop nichts Neues vorbereiten muss. Die Verzögerung des Tongeräts wird ausgeglichen (soundLag), und die automatische Bildqualität wechselt nicht rund um einen Drop (nearDrop).
- test/windows.mjs misst das installierte Programm unter Windows. .github/workflows/windows-test.yml baut dafür eine Testversion mit Messzugang (MAINSTAGE_TEST=1) und veröffentlicht nichts.
- dub.js hört Tracks im Genre Trap/Dubstep eigens ab: ein festes Raster aus Kick und Snare, Takt 1 über die Snare auf Schlag 3, Abschnitte in Blöcken von vier Takten und Halftime je Block in den Drops. Läuft ein klarer Halftime-Track in einem anderen Genre, übernimmt dubForeign nur die Abschnitte. Sonst bleiben Analyse und Bild der anderen Genres unverändert, auch die Kästen der Laserreihe stehen nur bei Trap/Dubstep auf der Bühne. dub.py bindet es ein.
- spots.js macht die Auswahl in der Zeitleiste frei. Eigene Bereiche (project.spots) liegen mit exakten Zeiten über den Teilen des Showplans, partAt liefert für jeden Moment den gültigen Teil. Von Hand gesetzte Abschnitte tragen x:1 und behalten ihre Zeit: Geplant wird weiter in ganzen Takten (nächster Takt), a.exact und a.cuts legen den Wechsel auf die gesetzte Stelle. Ohne eigene Abschnitte und Bereiche bleibt die Show unverändert. spots.py bindet es ein.
- showfile.js packt Track, Taktraster, Abschnitte und Showplan in eine Datei (.mainstage) und liest sie geprüft wieder ein. Jede geöffnete Datei bekommt einen eigenen lokalen Stand. showfile.py bindet es ein.
- pultscenes.js beschreibt die Szenen des Pult-Fensters: Schritte mit Länge und Überblendung in Schlägen, fertige Szenen, Folgeszenen, Speicherformat. Alles hängt nur von der Position in Schlägen ab und läuft deshalb live, im Ablauf und im Video gleich. pult.js enthält Wiedergabe, Mixer und Oberfläche, pult.css das Aussehen, pult.py bindet alles ein. pult.inc öffnet dafür das zweite Windows-Fenster.
- export.py passt den Videoexport an: normales MP4, vorab getestete Encoder, sichtbare Fehler.
- main.cpp und bridge.inc verbinden WebView2 mit dem lokalen Analyseprozess.
- worker.py verarbeitet Analyseberichte und startet Runtime/aiworker.py. Runtime/packages.json und Runtime/weights.json enthalten Downloadadressen und SHA-256-Prüfsummen.
- aib enthält die Abhängigkeitslisten der KI-Umgebung. Für den Build gelten die Manifeste in Runtime.
- win/build131/setup.nsi dient als Vorlage für setupgen.py.

## Fremdkomponenten und Rechte

Lizenztexte liegen unter win/beta7/Runtime und win/beta7/wv sowie in der eingebetteten Oberfläche. Für All-In-One-Infer wurde die madmom-infer-Abhängigkeit auf das lokale Wheel umgestellt. Die Kennzeichnungen der Harmonix-Gewichte unterscheiden sich zwischen Modellseite und Paketmanifest (MIT bzw. CC BY-NC-SA 4.0). Vor kommerzieller Verwendung die Rechte klären. Eigene Tracks, Modellgewichte und Analyseergebnisse gehören nicht ins Repository.
