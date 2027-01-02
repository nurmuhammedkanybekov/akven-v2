"""
Wraps every product's colours around the rendered socks (render.py) and writes the shop's pictures as WebP with a
transparent ground, so the shop's own backdrop shows through. One stitch takes one colour, as in real knitting.
"""
import io, json, os, sys
import numpy as np, resvg_py
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
from scipy import ndimage as nd

TOP = {"no-show": 230, "ankle": 138, "crew": 56, "mid-long": -4, "knee-high": -126}
WIDTH = 640                 # of the finished pictures
PX = 6                      # cloth pixels per drawing unit
WALE, COURSE = 2.5, 2.0     # one stitch, in drawing units: the same as in render.py
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
rgb = lambda h: lin(np.array([int(h.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255)


def cloth(svg):
    im = np.asarray(Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=svg)))).convert("RGB")).astype(np.float32) / 255
    return lin(nd.gaussian_filter(im, (2.5, 2.5, 0)))


def stitch_colours(c, x, y, cut, fluffy):
    """The colour of the stitch that covers each cloth point; brushed yarn blurs from stitch to stitch."""
    h, w = c.shape[:2]
    if not fluffy:
        foot = (y - (204 - TOP[cut] + 22)) > (100 - x) * .62
        across, along = np.where(foot, y, x), np.where(foot, x, y)
        f = np.abs((across / WALE) % 1 - .5) * 1.5
        across = (np.floor(across / WALE) + .5) * WALE
        along = (np.floor(along / COURSE + f) + .5 - f) * COURSE
        x, y = np.where(foot, along, across), np.where(foot, across, along)
    at = [np.clip(y * PX, 0, h - 1), np.clip(x * PX, 0, w - 1)]
    return np.stack([nd.map_coordinates(c[..., j], at, order=1, mode="nearest") for j in range(3)], 1)


def dress(npz, socks, gain=1.13, smooth=False, width=None):
    """socks: one entry per sock in the picture (cloth, cut, main and accent colour, or a flat colour for a box). smooth: a clean outline, for a picture shown large."""
    L, M = npz["light"].astype(np.float32), npz["map"]
    hit, ids = M[..., 3] > .5, M[..., 2]
    col = np.full(L.shape[:2] + (3,), .5, np.float32)
    for i, s in enumerate(socks, 1):
        if "flat" in s:
            for part, hx in s["flat"].items(): col[hit & (np.abs(ids - i - float(part)) < .05)] = rgb(hx)
            continue
        for part, dim in ((0, 1.0), (.5, .5)):
            k = hit & (np.abs(ids - i - part) < .05)
            if k.any(): col[k] = stitch_colours(s["c"], M[..., 0][k] * 256, (1 - M[..., 1][k]) * s["c"].shape[0] / PX, s["cut"], s["fluffy"]) * dim
        col[hit & (np.abs(ids - i - .25) < .05)] = rgb(s["main"]); col[hit & (np.abs(ids - i - .75) < .05)] = rgb(s["accent"])
    gi = nd.distance_transform_edt(~hit, return_distances=False, return_indices=True)
    col = np.where(nd.binary_dilation(hit, iterations=2)[..., None], col[gi[0], gi[1]], 0)
    a = np.clip(L[..., 3:4], 0, 1)
    out = (col * .95 + .012) * L[..., :3] / .6 * gain          # .012: loose fibres catch a little light even on black yarn
    c = srgb(np.clip(out / np.maximum(a, 1e-4), 0, 1))         # straight alpha
    # the shadow: warm instead of black, lighter, and gone before it reaches the edge of the picture
    h, w = hit.shape; yy, xx = np.mgrid[0:h, 0:w]
    fade = np.clip(np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)) / (.09 * w), 0, 1)[..., None]
    soft = nd.gaussian_filter(np.where(hit, 0, a[..., 0]), 5) / np.maximum(nd.gaussian_filter((~hit).astype(np.float32), 5), 1e-3)   # grain in a shadow only costs bytes
    a = np.where(hit[..., None], a, soft[..., None])
    if smooth:                                                 # the sock laid over its shadow along a softened outline
        on = np.clip((nd.gaussian_filter(hit.astype(np.float32), 3.5) - .5) * 5 + .5, 0, 1)[..., None]
        near = nd.distance_transform_edt(~nd.binary_erosion(hit, iterations=4), return_distances=False, return_indices=True)
        under = soft[..., None] * .62 * fade
        a = on + under * (1 - on)
        c = (c[near[0], near[1]] * on + np.array([.23, .17, .11]) * under * (1 - on)) / np.maximum(a, 1e-4)
    else:
        c = np.where(hit[..., None], c, np.array([.23, .17, .11])); a = np.where(hit[..., None], a, np.maximum(a * .62 * fade, 0))
    im = Image.fromarray((np.dstack([c, a]) * 255 + .5).astype(np.uint8), "RGBA")
    width = width or WIDTH
    return im if im.width <= width else im.resize((width, width * im.height // im.width), Image.LANCZOS)


def key(x):
    return "-".join([x["cut"], x["relief"]] + [k for k in ("fluffy", "toes") if x[k]] + ([x["add"]] if x["add"] else []))


def ready(x):
    return dict(c=cloth(x["cloth"]), cut=x["cut"], fluffy=x["fluffy"], main=x["main"], accent=x["accent"])


_cache = {}
def template(path):
    if path not in _cache:
        if len(_cache) > 1: _cache.clear()
        z = np.load(path); _cache[path] = {k: z[k] for k in z.files}
    return _cache[path]


def picture(args):
    """Both pictures of a product. large: the sharp ones for the product page, 1200 px wide, from the large templates."""
    j, tpl, out, large = args
    s = [ready(x) for x in j["socks"]]
    if j["box"]:
        s.append({"flat": {"0": j["box"]["colour"], ".25": "#f4eee2", ".5": j["box"]["ribbon"], ".75": "#c9a24b"}})
        views = [(1, f"{tpl}/box-{j['name']}@1.npz", s), (2, f"{tpl}/box-{j['name']}@2.npz", s)]
    else:
        views = [(v, f"{tpl}/{key(j['socks'][0])}@{v}.npz", s * 2) for v in (1, 2)]
    n = 0
    for v, path, socks in views:
        if large and os.path.exists(path) and not os.path.exists(f"{out}/{j['name']}-{v}.avif"):
            dress(template(path), socks, width=1200).save(f"{out}/{j['name']}-{v}.avif", quality=46, speed=7); n += 1
        elif not large and os.path.exists(path): dress(template(path), socks).save(f"{out}/{j['name']}-{v}.webp", quality=72, alpha_quality=100, method=5); n += 1
    return n


def hung(args):
    """One sock on the wall: the cloth picture's own colour goes along, so the shop can sort the wall by colour."""
    j, tpl, out = args
    im = dress(template(f"{tpl}/{key(j['socks'][0])}@3.npz"), [ready(x) for x in j["socks"]][:1])
    a = np.asarray(im)[..., 3]; low = int(np.nonzero((a > 40).any(1))[0].max()) + 34          # cut the empty wall below the toe
    im = im.crop((0, 0, im.width, min(im.height, low)))
    px = np.array(im); px[-32:, :, 3] = px[-32:, :, 3] * np.linspace(1, 0, 32)[:, None]; im = Image.fromarray(px, "RGBA")   # the shadow ends softly
    im = im.resize((im.width * 7 // 10, im.height * 7 // 10), Image.LANCZOS)
    im.save(f"{out}/{j['name']}.webp", quality=76, alpha_quality=90, method=6)
    c = np.asarray(im).reshape(-1, 4).astype(float); c = c[c[:, 3] > 250][:, :3]
    return j["name"], im.width, im.height, [int(v) for v in np.median(c, 0)]


def live(tpl, out):
    """
    The undyed pair for "Make a sock", one per cut, as two pictures the browser puts together (src/shop/make/knit.ts):
    <cut>.webp is the light on white yarn with the shadow, and <cut>-map.webp says which stitch each pixel shows:
    red and green are its place on the cloth (green in half units), blue what it is (0 nothing, 85 the inside, 170 trim, 255 cloth).
    """
    for cut in TOP:
        z = np.load(f"{tpl}/{cut}-plain@1.npz"); L, M = z["light"].astype(np.float32), z["map"]
        n = max(1, round(L.shape[1] / 900)); L = L[::n, ::n]; M = M[::n, ::n]
        hit, part = M[..., 3] > .5, M[..., 2] % 1
        H = 326 - TOP[cut]; x, y = M[..., 0] * 256, (1 - M[..., 1]) * H
        foot = (y - (204 - TOP[cut] + 22)) > (100 - x) * .62
        across, along = np.where(foot, y, x), np.where(foot, x, y)
        across, along = (np.floor(across / WALE) + .5) * WALE, (np.floor(along / COURSE) + .5) * COURSE
        x, y = np.where(foot, along, across), np.where(foot, across, along)
        inside, trim = np.abs(part - .5) < .1, (np.abs(part - .25) < .1) | (np.abs(part - .75) < .1)
        b = np.where(~hit, 0, np.where(inside, 85, np.where(trim, 170, 255)))
        m = np.dstack([np.where(hit, np.clip(x, 0, 255), 0), np.where(hit, np.clip(y / 2, 0, 255), 0), b]).astype(np.uint8)
        a = np.clip(L[..., 3], 0, 1); h, w = hit.shape; yy, xx = np.mgrid[0:h, 0:w]
        fade = np.clip(np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)) / (.09 * w), 0, 1)
        soft = nd.gaussian_filter(np.where(hit, 0, a), 5) / np.maximum(nd.gaussian_filter((~hit).astype(np.float32), 5), 1e-3)
        white = srgb(np.clip(L[..., :3] / np.maximum(a[..., None], 1e-4) / .6 * 1.13 * .8, 0, 1))
        c = np.where(hit[..., None], white, np.array([.23, .17, .11])); a = np.where(hit, a, np.maximum(soft * .62 * fade, 0))
        Image.fromarray((np.dstack([c, a]) * 255 + .5).astype(np.uint8), "RGBA").save(f"{out}/{cut}.webp", quality=80, alpha_quality=90, method=6)
        Image.fromarray(m, "RGB").save(f"{out}/{cut}-map.webp", lossless=True, exact=True, quality=100, method=6); print(cut, w, h)


def scenes(jobs, tpl, out):
    """The large picture on the story page (scenes.json), at its full size, cut close to the socks."""
    global WIDTH
    by = {j["name"]: j["socks"][0] for j in jobs if not j["box"]}
    for sc in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "scenes.json"))):
        path = f"{tpl}/scene-{sc['name']}.npz"
        if not os.path.exists(path): continue
        WIDTH = sc["res"][0]
        dress(np.load(path), [ready(by[i["product"]]) for i in sc["items"]], smooth=True).crop(sc["crop"]).save(f"{out}/{sc['name']}.webp", quality=82, alpha_quality=100, method=6)
        print("scene", sc["name"])


if __name__ == "__main__":
    if sys.argv[1] == "--scenes": os.makedirs(sys.argv[4], exist_ok=True); scenes(json.load(open(sys.argv[2])), sys.argv[3], sys.argv[4]); sys.exit()
    if sys.argv[1] == "--live": os.makedirs(sys.argv[3], exist_ok=True); live(sys.argv[2], sys.argv[3]); sys.exit()
    if sys.argv[1] == "--wall":
        jobs, tpl, out = json.load(open(sys.argv[2])), sys.argv[3], sys.argv[4]; os.makedirs(out, exist_ok=True)
        jobs = sorted((j for j in jobs if not j["box"] and "--" not in j["name"]), key=lambda j: key(j["socks"][0]))
        jobs = [j for j in jobs if os.path.exists(f"{tpl}/{key(j['socks'][0])}@3.npz")]
        with ProcessPoolExecutor(4) as ex: done = sorted(ex.map(hung, [(j, tpl, out) for j in jobs], chunksize=6))
        json.dump({n: [w, h, c] for n, w, h, c in done}, open(f"{out}/wall.json", "w"), separators=(",", ":")); print(len(done), "socks on the wall"); sys.exit()
    large = "--large" in sys.argv; sys.argv = [a for a in sys.argv if a != "--large"]
    jobs, tpl, out = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3]
    if len(sys.argv) > 4: jobs = [j for j in jobs if any(w in j["name"] for w in sys.argv[4].split(","))]
    os.makedirs(out, exist_ok=True); jobs.sort(key=lambda j: "" if j["box"] else key(j["socks"][0]))
    with ProcessPoolExecutor(4) as ex: print(sum(ex.map(picture, [(j, tpl, out, large) for j in jobs], chunksize=6)), "pictures")
