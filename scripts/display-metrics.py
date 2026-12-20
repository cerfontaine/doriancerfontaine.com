"""
Génère src/data/display-metrics.json : chasse et crénage de la police de
titrage (Archivo, wdth 62, wght 820, capitales) pour calculer au build la
taille exacte qui fait tenir un titre sur toute la largeur, sans JavaScript
ni décalage de mise en page. À relancer seulement si la police change.

  python -m pip install fonttools brotli uharfbuzz
  python scripts/display-metrics.py
"""
import json, io, pathlib
import uharfbuzz as hb
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONT = ROOT / "src/assets/fonts/archivo.woff2"
OUT = ROOT / "src/data/display-metrics.json"
AXES = {"wdth": 62, "wght": 820}
CHARS = ("ABCDEFGHIJKLMNOPQRSTUVWXYZ" "ÀÂÄÆÇÉÈÊËÎÏÔÖŒÙÛÜŸ" "0123456789"
         " '’-–.,:;!?&·()«»/")

# HarfBuzz lit le TTF : on décompresse le WOFF2 en mémoire.
buf = io.BytesIO()
f = TTFont(str(FONT)); f.flavor = None; f.save(buf)
face = hb.Face(buf.getvalue())
font = hb.Font(face)
font.set_variations(AXES)
upem = face.upem

def width(text):
    b = hb.Buffer(); b.add_str(text); b.guess_segment_properties()
    hb.shape(font, b, {"kern": True, "liga": False})
    return sum(p.x_advance for p in b.glyph_positions) / upem

adv = {c: round(width(c), 5) for c in CHARS}
kern = {}
for a in CHARS:
    for c in CHARS:
        k = width(a + c) - adv[a] - adv[c]
        if abs(k) > 0.0005:
            kern[a + c] = round(k, 5)

OUT.write_text(json.dumps({"_info": "Généré par scripts/display-metrics.py (Archivo wdth 62 wght 820). Ne pas modifier à la main.",
                           "axes": AXES, "advance": adv, "kern": kern}, ensure_ascii=False, indent=0), encoding="utf-8")
print(len(adv), "chasses,", len(kern), "paires de crénage")
