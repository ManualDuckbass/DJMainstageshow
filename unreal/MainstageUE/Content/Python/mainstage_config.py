"""Alle Regler der Unreal-Buehne an einer Stelle.

Nach einer Aenderung im Menue "Mainstage" auf "Buehne neu bauen" klicken.
Lichtstaerken sind in Candela, Leuchtflaechen in Nits.
"""

# --- Belichtung ---------------------------------------------------------
EXPOSURE = 0.0          # +1 = doppelt so hell, -1 = halb so hell

# --- Lampen -------------------------------------------------------------
HEAD_CANDELA = 5000.0   # Moving Head bei vollem Licht
HEAD_CONE = 1.7         # Lichtkegel im Verhaeltnis zum Zoom aus Mainstage
HEAD_FOG = 0.5          # wie stark ein Moving Head den Nebel fuellt
BEAM_GAIN = 2.2         # Helligkeit der sichtbaren Strahlen
LENS_GAIN = 45.0        # Helligkeit der Linse
STROBE_CANDELA = 900.0  # je Strobe und Einheit aus Mainstage
BLINDER_CANDELA = 900.0
FIRE_CANDELA = 9000.0
BOOTH_CANDELA = 160.0   # leises warmes Licht auf dem DJ-Pult

# --- Laser, LED, Effekte ------------------------------------------------
LASER_GAIN = 9.0
LED_GAIN = 3.0
FLAME_GAIN = 14.0
CO2_GAIN = 0.55
SPARK_GAIN = 25.0

# --- Nebel --------------------------------------------------------------
FOG_DENSITY = 0.012
FOG_EXTINCTION = 0.8

# --- Boden (0 = Spiegel, 1 = matt) --------------------------------------
FLOOR_ROUGH_WET = 0.07
FLOOR_ROUGH_DRY = 0.42

# --- Kamera -------------------------------------------------------------
APERTURE = 2.8
BLOOM = 0.7
GRAIN = 0.12
VIGNETTE = 0.45
MOTION_BLUR = 0.45
LENS_FLARE = 0.25

# --- Film ---------------------------------------------------------------
PREVIEW = (1920, 1080, 1, 1)   # Breite, Hoehe, raeumliche und zeitliche Samples
FINAL = (3840, 2160, 1, 8)
MP4_MBIT = 80.0
