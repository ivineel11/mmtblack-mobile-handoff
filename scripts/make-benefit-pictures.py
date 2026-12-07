"""Builds the benefit cards' pictures that Figma fills from a raw photo or a cut-out (2026-12-07).

    python3 scripts/make-benefit-pictures.py <folder with the Figma fills>

The folder holds the image fills as get_design_context gives them:
- flight-top.png: Flight's new photo (Figma 3282:30003, 2026-12-07, a 2732 x 4096 JPEG). Figma Fills the 270 x 390
  frame with it, so the picture is that frame's crop of it (full width, centred): 270 x 390.
- support.png: Priority Customer Support's photo (Figma 3339:20910, a 2000 x 1334 JPEG), a Crop: in focus the 270 x 370
  frame shows 39.1 % to 87.8 % of its width (left -80.36 %, width 205.45 %), beside it (3339:20823, 270 x 270) the whole
  height. The picture is 370 x 370 around the focus crop's centre: in focus it covers the frame by its height (the middle
  270 shows, as in Figma), beside it by its width, the whole height showing as in Figma.
- gift-stack.png: Holiday Gift Cards' stack of two cards (Figma 3339:21002, 768 x 855, transparent), drawn 256 x 285 in
  the middle of a #f3faff frame (landing.ts: ground and short).

Each picture is saved at the widths its srcset names in landing.ts: 2x, 3x, a 393 px wide 3x phone and 4x, stopping at
the source's own size.
"""
import sys
from PIL import Image

src = sys.argv[1].rstrip("/")
out = "public/assets/benefits"


def save(img, name, css_w, widths, **opts):
    for w in widths:
        h = round(img.height * w / img.width)
        img.resize((w, h), Image.LANCZOS).save(f"{out}/{name}-{w}.webp", method=6, **opts)
        print(f"{name}-{w}.webp {w} x {h} ({css_w} css px wide)")


# Flight: the 270 x 390 crop of the photo, full width, centred
flight = Image.open(f"{src}/flight-top.png").convert("RGB")
fh = round(flight.width * 390 / 270)
top = (flight.height - fh) // 2
save(flight.crop((0, top, flight.width, top + fh)), "flight-addon", 270, (540, 810, 888, 1080), quality=86)

# Priority Customer Support: 370 x 370 around the focus crop's centre (63.45 % across), the photo's whole height
support = Image.open(f"{src}/support.png").convert("RGB")
centre = (80.36 + 50) / 205.45 * support.width
side = support.height  # 370 css px of picture = the photo's whole height
left = round(centre - side / 2)
save(support.crop((left, 0, left + side, side)), "priority-support", 370, (740, 1110, 1212, 1334), quality=86)

# Holiday Gift Cards: the transparent stack as it is, 256 css px wide
stack = Image.open(f"{src}/gift-stack.png").convert("RGBA")
save(stack, "gift-cards", 256, (512, 768), quality=90, alpha_quality=100)
