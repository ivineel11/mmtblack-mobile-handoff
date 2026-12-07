"""Builds the light beam logo's web files from Vineel's Blender render (2026-10-30, the gold beam loop v5: a soft gold
light tracing the star's edge, 15 s a lap, 450 transparent 1080 px frames at 30 fps).

    python3 scripts/make-beam-logo.py ~/BlenderMCP/mmtblack/frames_v5t

- public/assets/logo/logo-beam@4x.webp: the loop's first frame, the still (the brand before the loop plays, with
  reduced motion, the app bar's 24 px logo). Lossless.
- public/assets/logo/logo-beam.webm: the loop, VP9 with alpha (Chrome, Firefox, Android).
- public/assets/logo/logo-beam.mov: the loop, HEVC with alpha (Safari, iOS). Safari doesn't draw WebM's alpha.

All 224 px (56 css px at 4x), framed as the gem is: the square 287..793 of the 1080 px render
(make-mobile-assets.py), where the render puts the same tile. The frames themselves stay out of the repo (they are on
the Mac in ~/BlenderMCP/mmtblack/). Needs Blender (to encode) and macOS's Swift (HEVC with alpha at 100 kbps,
scripts/hevc-alpha.swift).
"""
import glob
import os
import subprocess
import sys
import tempfile
from PIL import Image

BLENDER = "/Applications/Blender.app/Contents/MacOS/Blender"
src = sys.argv[1].rstrip("/")
out = "public/assets/logo"
os.makedirs(out, exist_ok=True)
work = tempfile.mkdtemp(prefix="beam-")

frames = sorted(glob.glob(f"{src}/f*.png"))
for i, f in enumerate(frames):
    cut = Image.open(f).convert("RGBA").resize((224, 224), Image.LANCZOS, box=(287, 287, 793, 793))
    cut.save(f"{work}/f{i + 1:04d}.png")
    if i == 0:
        cut.save(f"{out}/logo-beam@4x.webp", lossless=True, method=6)

# Blender writes the WebM (VP9 + alpha) and a ProRes 4444 master with alpha for avconvert
encode = os.path.join(work, "encode.py")
with open(encode, "w") as e:
    e.write(
        f"""
import bpy, glob, os
files = sorted(glob.glob(os.path.join({work!r}, "f*.png")))
sc = bpy.context.scene
sc.render.fps = 30
sc.render.resolution_x = 224; sc.render.resolution_y = 224; sc.render.resolution_percentage = 100
sc.render.film_transparent = True
sc.sequence_editor_create()
strip = sc.sequence_editor.strips.new_image("frames", files[0], 1, 1)
for f in files[1:]:
    strip.elements.append(os.path.basename(f))
strip.alpha_mode = 'STRAIGHT'
sc.frame_start = 1; sc.frame_end = len(files)
sc.view_settings.view_transform = 'Standard'
r = sc.render; s = r.image_settings
s.media_type = 'VIDEO'; s.file_format = 'FFMPEG'
for fmt, codec, path in (('WEBM', 'WEBM', {f"{out}/logo-beam.webm"!r}), ('QUICKTIME', 'PRORES', {f"{work}/master.mov"!r})):
    r.ffmpeg.format = fmt; r.ffmpeg.codec = codec
    if codec == 'PRORES':
        r.ffmpeg.ffmpeg_prores_profile = '4444'
    else:
        r.ffmpeg.constant_rate_factor = 'HIGH'; r.ffmpeg.ffmpeg_preset = 'BEST'
    s.color_mode = 'RGBA'
    r.filepath = path
    bpy.ops.render.render(animation=True)
"""
    )
subprocess.run([BLENDER, "-b", "--factory-startup", "--python", encode], check=True)
# Blender appends the frame range to the file name
for name in glob.glob(f"{out}/logo-beam.webm*"):
    if name != f"{out}/logo-beam.webm":
        os.replace(name, f"{out}/logo-beam.webm")
master = glob.glob(f"{work}/master.mov*")[0]
hevc = f"{out}/logo-beam.mov"
subprocess.run(["swift", "scripts/hevc-alpha.swift", master, hevc, "100000"], check=True)
for f in sorted(glob.glob(f"{out}/logo-beam*")):
    print(f, os.path.getsize(f) // 1024, "KB")
