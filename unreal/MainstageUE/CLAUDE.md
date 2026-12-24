# Mainstage in Unreal Engine 5.9

Antworte auf Deutsch in einfacher Sprache. Das Projekt baut eine Konzertbuehne aus einem Export der App Mainstage nach.
Zielrechner: RTX 4060 (8 GB), 32 GB RAM. Ziel: so realistisch wie moeglich. Keine echten DMX-Geraete steuern.

## Stand
Skripte und Daten entstanden ohne laufendes Unreal. Geprueft sind Python-Ablauf, Lampenachsen und Shader-Syntax,
**nicht** der Lauf in Unreal. Rechne beim ersten Bau mit einzelnen Fehlern.

## Erster Auftrag
1. Verbindung `unreal-mcp` pruefen (`list_toolsets`).
2. `Saved/Mainstage/build.log` lesen. Fehlt es: im Menue "Mainstage > Buehne neu bauen".
3. Fehler in `Content/Python/mainstage_build.py` beheben, neu bauen, bis `FERTIG` ohne Fehler dasteht.
4. Bilder bei 5 s, 20,8 s (Drop) und 28 s ansehen. Belichtung und Nebel in `mainstage_config.py` einstellen.
5. Vorschau rendern, Bildrate und Grafikspeicher beobachten. Erst danach 4K.

## Aufbau
- `Import/show.json`: Lampen, Beats, Drop, Kamerafahrten, Kurven (60 Bilder/s). `Import/Stage/*.glb`: Buehne nach Material.
- `Import/Textures/show.exr`: eine Zeile je Bild. Spalten: 0 global, dann je Moving Head Farbe+Zoom, je Head Pan/Tilt/Level,
  Blinder, Strobes, Jets, danach je Laser 3 Spalten (Start, Ende, Farbe). Nicht komprimieren, keine Mipmaps, Filter Nearest.
- `Import/Textures/led*.jpg`: LED-Bilder als Atlas (30 Bilder/s, Gamma 2.2, Bereich in show.json).
- `MPC_Show.Frame` ist die Uhr aller Materialien, der Sequencer bewegt sie. Bleiben Strahlen, Laser und LED stehen, zuerst hier suchen.
- Achsen: Mainstage (x, y oben, z Publikum, m) -> Unreal (X=x, Y=z, Z=y, cm).

## Naechste Ausbaustufen
- Publikum, DJ-Figur (MetaHuman oder Crowd-Paket aus Fab; Lizenz und Kosten vorher mit der Person klaeren)
- Niagara fuer CO2, Funken, Flammen statt der Kegel-Materialien
- Gobos in den Moving Heads, Schmutz und Kabel, echte Traversen-Modelle
