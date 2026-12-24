# Mainstage → Unreal Engine 5.9

Macht aus einem Ausschnitt der Mainstage-Show ein fertiges Unreal-Projekt. Die App selbst bleibt unverändert.

| Ordner | Inhalt |
| --- | --- |
| `export/` | liest Bühne, Lichtprogramm, LED-Bild und Beats aus der gebauten `app.html` und berechnet die Kamerafahrten |
| `MainstageUE/` | Unreal-Projekt mit Bau-Skript (`Content/Python`), Reglern (`mainstage_config.py`) und Anleitung |
| `test/` | Prüfungen, die ohne Unreal laufen |

```bash
node unreal/export/export.js <app.html> <track.wav> unreal/MainstageUE/Import <Start s> <Länge s>
python3 unreal/test/dryrun.py unreal/MainstageUE/Import /tmp/code.json
node unreal/test/shaders.js /tmp/code.json
```

Der Export braucht Node mit Playwright sowie ffmpeg. `Import/` enthält Musik und bleibt deshalb außerhalb von Git.

Die Prüfungen ersetzen keinen Lauf in Unreal: `dryrun.py` benutzt eine Attrappe des `unreal`-Moduls, `shaders.js` übersetzt HLSL nach GLSL.
