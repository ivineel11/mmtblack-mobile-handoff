"""Builds the mobile landing's raster files.

    python3 scripts/make-mobile-assets.py <folder with the Figma exports>

- public/assets/icons/gem-mobile@4x.webp: the v11 cream gem (assets/gem/v11-cream, the
  same image Figma uses) at the mobile brand gem's framing, Figma 3003:34020: a CROP of
  0.4685 of the image from 0.2657, i.e. the square 287-793 of 1080. 224 px (56 css px at
  4x), lossless. The app bar's 24 px title gem (3003:34899) uses the same framing.
  gem-mobile-white@4x.webp: the v11 white gem (assets/gem/v11-white), cut the same way.
- public/assets/icons/mycash@3x.webp: the desktop's myCash coin, cropped to the coin
  (6-126 of 132). Figma's mobile icon (3003:34105) is the same coin drawn in a 21 px
  "Bounds" frame at 1.5, 1.5 inside its 24 px box; the page places it that way.
- public/assets/tier-gold@3x.webp, tier-platinum@3x.webp: the About cards' backgrounds
  (Figma 3003:34191, 3003:34210: one 4096 px photo, cropped to 59.1 % of its width and
  stretched to the card, and the same crop turned 90 degrees for Platinum), rendered by
  Figma at 3x (663 x 414 and 714 x 414) as tier-gold-3x.png and tier-platinum-3x.png.
- public/assets/icons/benefit-<id>@4x.webp: the benefit rows' gold renders (Figma 3282:33393, 2026-12-04), the
  512 px PNG fills (download_assets on the list) saved as benefit-fnb.png, -flight, -meal, -credits, -checkin and
  -cab.png, at 144 px (36 css px at 4x). Transparent, so the same file serves light and dark mode. Since 2026-12-07 also
  benefit-gift.png (Holiday Gift Cards, Figma 3336:19946) and benefit-support.png (Priority Customer Support, 3336:19956).
"""
import sys
from PIL import Image

src = sys.argv[1].rstrip("/")
repo = "../assets/gem/v11-cream/MMTBLACK_gem_v11_cream_hero_front_transparent.png"

gem = Image.open(repo).convert("RGBA")
gem.resize((224, 224), Image.LANCZOS, box=(287, 287, 793, 793)).save("public/assets/icons/gem-mobile@4x.webp", lossless=True, method=6)
# The white v11 gem, the Platinum tier themes' mark (2026-11-30), framed the same way
white = Image.open("../assets/gem/v11-white/MMTBLACK_gem_v11_white_hero_front_transparent.png").convert("RGBA")
white.resize((224, 224), Image.LANCZOS, box=(287, 287, 793, 793)).save("public/assets/icons/gem-mobile-white@4x.webp", lossless=True, method=6)

coin = Image.open("../desktop-landing/public/assets/icons/mycash@3x.webp").convert("RGBA")
coin.crop((6, 6, 126, 126)).save("public/assets/icons/mycash@3x.webp", lossless=True, method=6)

for tier in ("gold", "platinum"):
    Image.open(f"{src}/tier-{tier}-3x.png").convert("RGB").save(f"public/assets/tier-{tier}@3x.webp", quality=90, method=6)
for name in ("fnb", "flight", "meal", "credits", "checkin", "cab", "gift", "support"):
    icon = Image.open(f"{src}/benefit-{name}.png").convert("RGBA")
    icon.resize((144, 144), Image.LANCZOS).save(f"public/assets/icons/benefit-{name}@4x.webp", quality=92, alpha_quality=100, method=6)
print("done")
