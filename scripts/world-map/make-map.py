"""Makes the world map's two pictures (src/lib/world-map.mjs) from the game's map: python scripts/world-map/make-map.py "<Kenshi>/data/gui/gfx/GUI_Map.dds".

Any square picture of the whole world, north up, from -147456 to 147456 world units on both axes, can replace it (docs/world-map.md).
Needs Pillow, which reads the game's DDS file.
"""
import sys
from pathlib import Path
from PIL import Image

out = Path(__file__).resolve().parents[2] / 'public/images/world-map'
source = Image.open(sys.argv[1]).convert('RGB')
for size, quality in ((1024, 80), (4096, 72)):
    source.resize((size, size), Image.LANCZOS).save(out / f'kenshi-{size}.webp', quality=quality, method=4)
