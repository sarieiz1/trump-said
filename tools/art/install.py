"""Turns raw generated pictures into the optimised files the game loads. usage: install.py rawDir [name ...]"""
import pathlib, sys
from PIL import Image
raw = pathlib.Path(sys.argv[1]); only = set(sys.argv[2:]); A = pathlib.Path(__file__).resolve().parents[2]/"assets"
JOBS = {"title_p": ("ui/title-portrait.webp", 940, 84), "title_l": ("ui/title-landscape.webp", 1672, 84), "logo": ("ui/logo.webp", 900, 90), "curtain": ("ui/curtain.webp", 1100, 78), "icons": ("ui/icons.webp", 0, 88)}
for place, files in {"home": ("home_p2", "home_l2")}.items(): JOBS |= {files[0]: (f"places/{place}-portrait.webp", 1122, 85), files[1]: (f"places/{place}-landscape.webp", 1536, 85)}
for p in ("work", "market", "wedding", "vacation"): JOBS |= {f"{p}_p": (f"places/{p}-portrait.webp", 1122, 85), f"{p}_l": (f"places/{p}-landscape.webp", 1536, 85)}
for name, (out, size, q) in JOBS.items():
    src = raw/f"{name}.png"
    if (only and name not in only) or not src.exists(): continue
    im = Image.open(src)
    if name == "logo": im = im.crop(im.getchannel("A").point(lambda v: 255*(v > 20)).getbbox())
    if name == "icons":
        # five separate objects -> five square cells
        al = im.getchannel("A").point(lambda v: 255*(v > 24)); cols = [al.crop((x, 0, x+1, im.height)).getbbox() is not None for x in range(im.width)]
        runs, start = [], None
        for x, on in enumerate(cols+[False]):
            if on and start is None: start = x
            if not on and start is not None:
                if x-start > 40: runs.append((start, x))
                start = None
        assert len(runs) == 5, runs
        sheet = Image.new("RGBA", (5*220, 220))
        for i, (a, b) in enumerate(runs):
            box = al.crop((a, 0, b, im.height)).getbbox(); c = im.crop((a, box[1], b, box[3])); c.thumbnail((204, 204), Image.LANCZOS)
            sheet.paste(c, (i*220+(220-c.width)//2, (220-c.height)//2))
        im = sheet
    elif im.width > size: im = im.resize((size, round(im.height*size/im.width)), Image.LANCZOS)
    dst = A/out; dst.parent.mkdir(parents=True, exist_ok=True); im.save(dst, quality=q, method=6); print(out, im.size, dst.stat().st_size//1024, "KB")
