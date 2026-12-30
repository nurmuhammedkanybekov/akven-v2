"""
The first picture of the shop: a family standing in its socks on a shyrdak, in the light of a window. The socks are
knitted stitch by stitch (geometry, not a texture), with loose fibres; the clothes are draped by a cloth simulation.
  python family.py out.png [width] [samples] [wide|tall] [mask]

"mask" draws who stands where instead: dad red, mum green, the children blue. The page uses it to light up one of them.
  python family.py --finish wide.png tall.png public/media/scenes     the shop's WebP files, a little richer in colour
"""
import sys, math, time, warnings, numpy as np, bpy
from scipy.interpolate import PchipInterpolator
from scipy import ndimage as nd
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
if sys.argv[1] == "--finish":                      # --finish wide.png tall.png mask.png folder
    wide, tall = (ImageEnhance.Color(ImageEnhance.Contrast(Image.open(p).convert("RGB")).enhance(1.09)).enhance(1.07) for p in sys.argv[2:4])
    who, to = Image.open(sys.argv[4]).convert("RGB"), sys.argv[5]
    m = Image.new("L", (24, 20), 0); ImageDraw.Draw(m).ellipse([3, 3, 21, 17], fill=255)         # two folds of the tunic touch here
    if wide.width == 2560: wide.paste(wide.crop((2091, 350, 2115, 370)), (2094, 371), m.filter(ImageFilter.GaussianBlur(2)))
    cut = lambda im: im.crop((0, 0, im.width, round(im.width * 980 / 2560)))                     # the picture ends with the carpet
    wide = cut(wide); wide.save(to + "/family.webp", quality=82, method=6)
    wide.resize((1440, round(1440 * wide.height / wide.width)), Image.LANCZOS).save(to + "/family-1440.webp", quality=84, method=6)
    tall.crop((0, 0, 1200, 1200)).save(to + "/family-phone.webp", quality=82, method=6)
    for name, one in zip(("him", "her", "kids"), who.split()):                                   # everything but this person, as a mask
        a = cut(one).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.1)); im = Image.new("RGBA", a.size, (0, 0, 0, 0)); im.putalpha(a.point(lambda v: 255 - v))
        im.save(to + f"/not-{name}.webp", quality=70, alpha_quality=70, method=6)
    sys.exit()
warnings.filterwarnings("ignore")
OUT = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 900; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 24
VIEW = sys.argv[4] if len(sys.argv) > 4 else "wide"
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
rgb = lambda h: lin(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float64) / 255)
U = .1                                                       # one Blender unit is 10 cm

# ---- the foot: for each station the front (top) and back (sole) point, half the width, and the drift towards the big toe
FOOT = np.array([  # xf, zf, xb, zb, w, drift
 (11.4,48,-2.6,48,5.6,0),(11.4,38,-2.9,38,5.6,0),(11.0,30,-2.2,30,5.2,0),(10.3,22,-.6,22,4.3,0),(9.8,16,.7,16,3.65,0),(9.8,12.4,1.3,11.6,3.4,0),
 (10.3,10.4,.7,7.6,3.45,0),(11.3,9.0,-.1,4.4,3.5,0),(12.5,7.9,.6,1.4,3.55,0),(13.9,7.0,3.2,0,3.6,.05),(15.7,6.1,7.5,0,3.8,.15),
 (17.9,5.2,12,0,4.2,.3),(20.2,4.3,16.5,0,4.7,.5),(22.4,3.6,20.5,0,4.85,.75),(24.4,3.05,23.6,0,4.45,1.0),(25.9,2.65,25.7,.1,3.7,1.2),(26.9,2.2,26.9,.45,2.6,1.3),(27.4,1.35,27.4,1.3,.05,1.35)])

def sections(cuff):
    mid = (FOOT[:, [0, 1]] + FOOT[:, [2, 3]]) / 2; s = np.r_[0, np.cumsum(np.hypot(*np.diff(FOOT[:, :2] * .5 + FOOT[:, 2:4] * .5, axis=0).T))]
    f = PchipInterpolator(s, FOOT); z = PchipInterpolator(s[:6], -FOOT[:6, 1])
    a = np.interp(cuff, FOOT[:6, 1][::-1], s[:6][::-1]); return f, a, s[-1]

def stitches(al, ac, slant=.9):
    """Height and colour row of a knitted stitch: a V of two strands. al: wales, ac: courses."""
    a = al % 1; v = np.abs(2 * a - 1); c = ac - slant * v
    strand = np.sqrt(np.clip(1 - ((a % .5) / .25 - 1) ** 2, 0, 1)); h = strand * (.62 + .38 * np.abs(np.cos(np.pi * c)))
    return h, np.floor(al).astype(int), np.floor(c).astype(int)

def noise(shape, sig, seed, wrap=True):
    r = nd.gaussian_filter(np.random.default_rng(seed).normal(size=shape), sig, mode=("nearest", "wrap")); return r / r.std()

def smooth(e0, e1, x): t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

mats = {}
def yarn(name="yarn"):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; b = n.nodes["Principled BSDF"]
    at = n.nodes.new("ShaderNodeAttribute"); at.attribute_name = "col"; n.links.new(at.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = .95; b.inputs["Specular IOR Level"].default_value = .15
    b.inputs["Sheen Weight"].default_value = .35; b.inputs["Sheen Roughness"].default_value = .5
    mats[name] = m; return m

def grid(name, P, col, mat, close=True):
    """A mesh from a grid of points; columns wrap around."""
    r, c = P.shape[:2]; i = np.arange(r * c).reshape(r, c); j = np.roll(i, -1, 1) if close else i[:, 1:]; i0 = i if close else i[:, :-1]
    F = np.stack([i0[:-1], i0[1:], j[1:], j[:-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.vertices.add(r * c); me.vertices.foreach_set("co", P.reshape(-1).astype(np.float32))
    me.loops.add(F.size); me.loops.foreach_set("vertex_index", F.reshape(-1).astype(np.int32)); me.polygons.add(len(F))
    me.polygons.foreach_set("loop_start", np.arange(0, F.size, 4, dtype=np.int32)); me.polygons.foreach_set("use_smooth", np.ones(len(F), bool)); me.update()
    if col is not None:
        at = me.attributes.new("col", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.c_[col.reshape(-1, 3), np.ones(r * c)].reshape(-1).astype(np.float32))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat); return o

def fibres(name, P, N, col, n, length, seed, thick=.0016):
    """Loose fibres standing off the yarn: what makes wool look like wool."""
    r = np.random.default_rng(seed); k = r.integers(0, len(P), n); p, q = P[k], N[k]; t = r.normal(size=(n, 3)); t -= (t * q).sum(1, keepdims=True) * q; t /= np.linalg.norm(t, axis=1, keepdims=True)
    L = length * r.gamma(2.2, .45, n)[:, None]; b = r.normal(size=(n, 3)) * .35
    pts = np.stack([p - q * .006, p + (q * .5 + t * .45) * L, p + (q * .75 + t * 1.1 + b) * L], 1)
    h = bpy.data.hair_curves.new(name); h.add_curves([3] * n); h.attributes["position"].data.foreach_set("vector", pts.reshape(-1).astype(np.float32))
    ra = h.attributes.get("radius") or h.attributes.new("radius", "FLOAT", "POINT"); ra.data.foreach_set("value", np.tile([thick, thick * .8, thick * .25], n).astype(np.float32))
    at = h.attributes.new("col", "FLOAT_COLOR", "CURVE"); at.data.foreach_set("color", np.c_[np.clip(col[k] * 1.25 + .015, 0, 1), np.ones(n)].reshape(-1).astype(np.float32))
    o = bpy.data.objects.new(name, h); bpy.context.scene.collection.objects.link(o); h.materials.append(yarn()); return o

def sock(name, design, size, at, yaw, side, cuff, lean=(0, 0), seed=1, wale=.30, course=.235, q=(8, 5), fuzz=70000, skip=0, girth=1.0, plump=1.0):
    """side: +1 left foot, -1 right foot. size: length against a 27 cm foot. All lengths below are cm on a man's foot."""
    f, a, b = sections(cuff / size); wale, course = wale / size, course / size
    nw = int(round(24 / wale / 4)) * 4; nc = int((b - a) / course)
    al = np.arange(nw * q[0]) / q[0]; ac = np.arange(nc * q[1] + 1) / q[1]; AL, AC = np.meshgrid(al, ac)
    s = np.minimum(a + AC * course, b); th = 2 * np.pi * (AL / nw)          # 0: the front and the top of the foot
    S = f(s[:, 0]); xf, zf, xb, zb, w, dr = [S[:, i][:, None] for i in range(6)]
    onfoot = smooth(9, 5, zf); ct, st = np.cos(th), np.sin(th)
    n = 2 + onfoot * np.where(ct < 0, 1.3, .15); den = (np.abs(ct) ** n + np.abs(st) ** n) ** (1 / n); ct, st = ct / den, st / den
    gx = girth * (1 - onfoot) + onfoot
    X = (xf + xb) / 2 + (xf - xb) / 2 * ct * gx; Z = (zf + zb) / 2 + (zf - zb) / 2 * ct * plump; Z = np.where(onfoot > .5, np.maximum(Z, .0), Z); Y = w * st * gx * (plump if plump > 1 else 1) + side * -dr
    P = np.stack([X, Y, Z], -1)
    def normals(P):
        dv = np.gradient(P, axis=0); du = np.roll(P, -1, 1) - np.roll(P, 1, 1); m = np.cross(dv, du); return m / np.maximum(np.linalg.norm(m, axis=-1, keepdims=True), 1e-9)
    N = normals(nd.gaussian_filter(P, (2, 2, 0), mode=("nearest", "wrap", "nearest")))
    if ((P - P.mean((0, 1))) * N).sum() < 0: N = -N
    # folds: the sock is a little loose at the ankle and settles in soft rings
    d = np.zeros_like(AL)
    ring = noise(d.shape, (q[1] * 2.4, q[0] * 10), seed) * np.exp(-((zf - 13.5) / 5.5) ** 2) * .2
    d += ring + noise(d.shape, (q[1] * 9, q[0] * 9), seed + 1) * .07
    front = np.exp(-(np.minimum(th, 2 * np.pi - th) / .95) ** 2)
    for zz, amp in ((11.7, .20), (9.9, .24), (14.0, .12)): d += front * amp * (np.exp(-((zf - zz) / .55) ** 2) - .7 * np.exp(-((zf - zz + .9) / .6) ** 2))
    info = dict(nw=nw, nc=nc, zf=zf, zb=zb, xb=xb, xf=xf, al=AL, ac=AC, course=course, th=th, onfoot=onfoot)
    h, iw, ic = stitches(AL, AC); C, relief, flat = design(info, iw, ic + skip)
    d += relief + (h - .6) * .11 / max(size, .7) * flat
    d *= smooth(0, .6, b - s)
    P = P + N * d[..., None]; P[-1:] = P[-2:-1].mean(1, keepdims=True)
    # the cuff turns inside, so the edge has a thickness
    top = P[:1]; inner = top - N[:1] * .28; rim = top - N[:1] * .13 + np.array([0, 0, .12]); deep = inner - np.array([0, 0, 3.])
    P = np.concatenate([deep, inner, rim, P]); N = np.concatenate([-N[:1], -N[:1], N[:1] * 0 + np.array([0, 0, 1.]), N]); C = np.concatenate([C[:1]] * 3 + [C])
    P[..., 0] -= 8; k = np.clip(P[..., 2] - 9, 0, None); P[..., 0] += k * lean[0]; P[..., 1] += k * lean[1]
    P *= size * U; ca, sa = math.cos(yaw), math.sin(yaw); R = np.array([[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]]); P = P @ R.T + np.array([at[0] * U, at[1] * U, .12]); N = N @ R.T
    var = 1 + .07 * noise(C.shape[:2], (3, 3), seed + 5)[..., None]; hh = np.concatenate([np.ones((3, h.shape[1])), h])[..., None]
    C = np.clip(C * var * (.62 + .38 * hh), 0, 1)
    grid(name, P, C, yarn()); fibres(name + "f", P[4:].reshape(-1, 3), N[4:].reshape(-1, 3), C[4:].reshape(-1, 3), int(fuzz * size * size * 1.6), .016, seed + 9)
    return P

# ---- the designs, stitch by stitch, after socks that are on the shelf
NAVY, BRICK, GOLD, CREAM, MUST, OAT, DARK = map(rgb, ("#27345a", "#a94a36", "#d8a548", "#ece3d0", "#d39a2c", "#cdb592", "#3a2a22"))
def heel_toe(i): return ((i["xb"] < 4.2) & (i["zb"] < 6.6) & (np.cos(i["th"]) < .12 - .25 * np.abs(i["zb"] - 1.5) / 5)) , i["xf"] > 22.6
def cuffrib(i, ic, rows): r = smooth(rows + .5, rows - .5, i["ac"]); return r, r * (.13 * np.sin(2 * np.pi * i["al"] / 4) - .06)
def oimo(i, iw, ic, ground=NAVY, band=BRICK, pat=GOLD, heel=BRICK, rows=17):
    C = np.broadcast_to(ground, iw.shape + (3,)).copy(); r, rel = cuffrib(i, ic, rows); y = ic - rows - 5; per = 12
    C[(y >= 0) & (y < 21)] = band; C[(y == 1) | (y == 2) | (y == 18) | (y == 19)] = pat
    x = np.abs(iw % per - per // 2); m = x + np.abs(y - 10); C[(y >= 0) & (y < 21) & (m <= 6)] = pat; C[(y >= 0) & (y < 21) & (m <= 2)] = band
    hl, toe = heel_toe(i); C[hl | toe] = heel; return C, rel, 1
def cable(i, iw, ic, ground=OAT):
    C = np.broadcast_to(ground, iw.shape + (3,)).copy(); r, rel = cuffrib(i, ic, 16); per = 14; u = i["al"] % per - per / 2; ph = 2 * np.pi * i["ac"] / 17
    body = (1 - r) * (1 - i["onfoot"] * (np.cos(i["th"]) < .35)); h = np.zeros_like(u)
    for k in range(3):
        off = 2.6 * np.sin(ph + k * 2 * np.pi / 3); h = np.maximum(h, (.30 + .16 * np.cos(2 * ph + k * 4 * np.pi / 3)) * np.sqrt(np.clip(1 - ((u - off) / 1.35) ** 2, 0, 1)))
    h -= .15 * np.exp(-((np.abs(u) - 5.0) / .7) ** 2); return C, rel + h * body, 1 - .25 * body
def stripes(i, iw, ic, a=CREAM, b=MUST):
    C = np.broadcast_to(a, iw.shape + (3,)).copy(); r, rel = cuffrib(i, ic, 11); C[((ic - 14) % 10 < 4) & (ic > 13)] = b; hl, toe = heel_toe(i); C[hl | toe | (ic < 11)] = b; return C, rel, 1
def dots(i, iw, ic, a=BRICK, b=CREAM):
    C = np.broadcast_to(a, iw.shape + (3,)).copy(); r, rel = cuffrib(i, ic, 8); y = ic - 11; row = y // 7; x = (iw + (row % 2) * 4) % 8; yy = y % 7
    C[(y >= 0) & (np.abs(x - 3) + np.abs(yy - 3) <= 1)] = b; hl, toe = heel_toe(i); C[hl | toe | (ic < 8)] = b; return C, rel, 1

# ---- cloth
def fabric(name, hexc, scale=60, bump=.25, rough=.9, stripe=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; b = n.nodes["Principled BSDF"]; c = rgb(hexc)
    b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = .15; b.inputs["Sheen Weight"].default_value = .3
    uv = n.nodes.new("ShaderNodeUVMap"); mp = n.nodes.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (0, 0, .7); n.links.new(uv.outputs[0], mp.inputs[0])
    w = n.nodes.new("ShaderNodeTexWave"); w.inputs["Scale"].default_value = scale; w.inputs["Distortion"].default_value = 1.5; w.inputs["Detail"].default_value = 3; n.links.new(mp.outputs[0], w.inputs[0])
    no = n.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value = 90; no.inputs["Detail"].default_value = 6; n.links.new(uv.outputs[0], no.inputs[0])
    mx = n.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs[6].default_value = (*(c * .5), 1); mx.inputs[7].default_value = (*np.clip(c * 1.5, 0, 1), 1)
    ad = n.nodes.new("ShaderNodeMath"); ad.operation = "MULTIPLY_ADD"; ad.inputs[1].default_value = .45; n.links.new(w.outputs["Fac"], ad.inputs[0]); 
    ml = n.nodes.new("ShaderNodeMath"); ml.operation = "MULTIPLY"; ml.inputs[1].default_value = .55; n.links.new(no.outputs["Fac"], ml.inputs[0]); n.links.new(ml.outputs[0], ad.inputs[2])
    n.links.new(ad.outputs[0], mx.inputs[0]); n.links.new(mx.outputs[2], b.inputs["Base Color"])
    bp = n.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = .01; n.links.new(ad.outputs[0], bp.inputs["Height"]); n.links.new(bp.outputs[0], b.inputs["Normal"])
    return m
def tube(name, mat, centre, hem, top, radius, folds, seed, squash=.9, lean=(0, 0), turn=0, drag=.5, flare=0, crease=0):
    """Clothing around a leg, from the hem up out of the picture, with folds that gather and slide. cm."""
    R, C = 260, 420; th = np.linspace(0, 2 * np.pi, C, endpoint=False); v = np.linspace(0, 1, R); T, V = np.meshgrid(th, v); H = hem + (top - hem) * V
    r = radius * (1 + flare * (1 - V)); d = np.zeros_like(T)
    if folds:                                                 # a skirt: folds run down and open towards the hem
        ph = T * folds + .9 * noise(T.shape, (60, 40), seed) + .5 * V; f = np.cos(ph); d += radius * .115 * (1.25 - .55 * V) * (np.sign(f) * np.abs(f) ** .75) * (1 + .3 * noise(T.shape, (80, 30), seed + 1))
    else:                                                     # trousers: slack rings above the hem, a crease down the front
        n1 = nd.gaussian_filter(noise(T.shape, (15, 46), seed), 2); n2 = nd.gaussian_filter(noise(T.shape, (8, 30), seed + 1), 1.5)
        sl = np.stack([np.roll(n1[k], int(k * drag)) for k in range(R)]); sl2 = np.stack([np.roll(n2[k], int(-k * drag * .8)) for k in range(R)])
        ridge = np.exp(-np.sqrt(sl ** 2 + .05) * 1.3) - .45; ridge2 = np.exp(-np.sqrt(sl2 ** 2 + .08) * 1.4) - .45
        fade = .35 + .65 * np.exp(-((V - .16) / .16) ** 2)
        d += radius * (.17 * ridge + .05 * ridge2) * fade * smooth(0, .07, V) + radius * .045 * noise(T.shape, (60, 26), seed + 3)
        d += radius * .035 * np.exp(-((np.minimum(np.abs(T - 1.5 * np.pi), 9)) / .035) ** 2) * crease
    r = r + d
    P = np.stack([centre[0] + r * np.cos(T) + lean[0] * (H - hem), centre[1] + r * np.sin(T) * squash + lean[1] * (H - hem), H + (.35 * noise((1, C), (1, 30), seed + 7)) * (1 - V)], -1)
    if turn:                                                  # a turned-up hem: a second, wider layer
        k = int(R * turn / (top - hem)); O = P[:k][::-1].copy(); c0 = P[:k].mean(1, keepdims=True)[::-1]; O = c0 + (O - c0) * np.array([1.055, 1.055, 1]); O[..., 2] -= .05
        O[0] = (O[0] * .5 + P[k - 1] * .5); P = np.concatenate([O, P])
    if not turn: inn = P[:1] + (P[:1].mean(1, keepdims=True) - P[:1]) * .05; P = np.concatenate([inn + np.array([0, 0, 2.5]), inn, P])
    o = grid(name, P * U, None, mat); me = o.data; uvl = me.uv_layers.new(name="UVMap"); r_, c_ = P.shape[:2]
    li = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", li); uu = (li % c_) / c_; first = np.repeat(uu.reshape(-1, 4).max(1) > .9, 4); uu = np.where(first & (uu < .1), uu + 1, uu)
    uvl.data.foreach_set("uv", np.c_[uu * radius * 6.28 * .1, (li // c_) / r_ * (top - hem) * .1].reshape(-1).astype(np.float32)); return o

# ---- the shyrdak: felt cut into ram's horns, two colours, with a cord along every edge
def shyrdak(w=2600, h=1500):
    a, b, cord = "#6a5646", "#c9b796", "#3b2c24"; ss = 1
    im = Image.new("RGB", (w, h), a); d = ImageDraw.Draw(im); H = Image.new("L", (w, h), 0); hd = ImageDraw.Draw(H)
    def stroke(pts, t): 
        for x, y in pts: hd.ellipse([x - t, y - t, x + t, y + t], fill=255)
    def horn(cx, cy, s, rot, mir):
        t = np.linspace(0, 1, 260); an = t * 3.9 * np.pi / 1.55; r = 1.0 * np.exp(-.42 * an); x = .62 - r * np.cos(an) * .62; y = -.55 - r * np.sin(an) * .62
        stem = np.linspace(0, 1, 80); X = np.r_[stem * 0, x]; Y = np.r_[.75 - stem * 1.3, y]; X = X * mir; c, q = np.cos(rot), np.sin(rot)
        stroke(np.c_[cx + s * (X * c - Y * q), cy + s * (X * q + Y * c)], s * .13)
    bd = 150; cell = 560
    for i in range(4):
        for j in range((h - 380) // cell):
            cx, cy = 180 + cell * (i + .5), 190 + cell * (j + .5)
            for k in range(4):
                for m in (1, -1): horn(cx + 112 * math.sin(k * math.pi / 2), cy - 112 * math.cos(k * math.pi / 2), 128, k * math.pi / 2, m)
            hd.regular_polygon((cx, cy, 62), 4, rotation=45, fill=255)
    M = np.asarray(H) > 0; A = np.asarray(im).copy(); A[M] = tuple(int(b[i:i + 2], 16) for i in (1, 3, 5))
    yy, xx = np.mgrid[0:h, 0:w]; e = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)); tri = np.abs(xx % 90 - 45); tri2 = np.abs(yy % 90 - 45)
    side = np.where(np.minimum(yy, h - 1 - yy) < np.minimum(xx, w - 1 - xx), tri, tri2); A[(e < 128)] = tuple(int(b[i:i + 2], 16) for i in (1, 3, 5)); A[(e < 128) & (e > 30 + side * 1.6)] = tuple(int(a[i:i + 2], 16) for i in (1, 3, 5)); A[e < 22] = tuple(int(cord[i:i + 2], 16) for i in (1, 3, 5))
    K = A[..., 0].astype(int) + A[..., 1]; ed = nd.binary_dilation((np.abs(nd.sobel(K, 0)) + np.abs(nd.sobel(K, 1))) > 40, iterations=2); dist = nd.distance_transform_edt(~ed)
    A = A / 255.; A[ed] *= .55
    fz = noise((h, w), 1.2, 3) * .035 + noise((h, w), 9, 4) * .03 + noise((h, w), 60, 5) * .025; A = np.clip(A * (1 + fz[..., None]), 0, 1)
    height = np.clip(dist / 14, 0, 1) ** .5 * .8 + noise((h, w), 1.5, 6) * .05 + noise((h, w), 7, 7) * .06; return A, height
def image(name, A, colour=True):
    h, w = A.shape[:2]; im = bpy.data.images.new(name, w, h, float_buffer=not colour); im.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    B = np.ones((h, w, 4), np.float32); B[..., :3] = A if A.ndim == 3 else A[..., None]; im.pixels.foreach_set(B[::-1].reshape(-1)); im.pack(); return im
def textured(name, A, H, bump, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; b = n.nodes["Principled BSDF"]; t = n.nodes.new("ShaderNodeTexImage"); t.image = image(name, A); n.links.new(t.outputs[0], b.inputs["Base Color"])
    k = n.nodes.new("ShaderNodeTexImage"); k.image = image(name + "h", H, False); bp = n.nodes.new("ShaderNodeBump"); bp.inputs["Distance"].default_value = bump; n.links.new(k.outputs[0], bp.inputs["Height"]); n.links.new(bp.outputs[0], b.inputs["Normal"])
    b.inputs["Roughness"].default_value = rough; return m
def slab(name, x0, x1, y0, y1, z0, z1, mat, bevel=.02, own=False):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o = bpy.context.object; o.name = name; o.scale = (x1 - x0, y1 - y0, z1 - z0); bpy.ops.object.transform_apply(scale=True)
    me = o.data; uv = me.uv_layers[0]
    ox, oy = ((x0 + x1) / 2, (y0 + y1) / 2) if own else (0, 0)      # own: the pattern is laid from the slab's middle, not the room's
    for l in me.loops: c = me.vertices[l.vertex_index].co; uv.data[l.index].uv = (((c.x - ox) / (x1 - x0)) + .5, ((c.y - oy) / (y1 - y0)) + .5)
    if bevel: q = o.modifiers.new("b", "BEVEL"); q.width = bevel; q.segments = 3
    me.materials.append(mat); return o
def oak(w=3000, h=1500, planks=10):
    rg = np.random.default_rng(4); A = np.zeros((h, w, 3)); H = np.ones((h, w)); ph = h // planks; yy = np.arange(ph)[:, None]; xx = np.arange(w)[None]
    for p in range(planks):
        base = rgb("#efdcbf") ** (1 / 2.2) * rg.uniform(.88, 1.06); g = noise((ph, w), (1.1, 90), 20 + p) * .018 + noise((ph, w), (7, 260), 50 + p) * .03 + np.sin((yy + 22 * noise((ph, w), (30, 300), 80 + p)) / 5.5) * .010
        A[p * ph:(p + 1) * ph] = base * (1 + g[..., None] * np.array([1, 1.15, 1.35])); gap = np.minimum(yy, ph - 1 - yy) < 2; cut = np.abs(xx - rg.integers(0, w)) < 2; m = gap | cut; A[p * ph:(p + 1) * ph][np.broadcast_to(m, (ph, w))] *= .35; H[p * ph:(p + 1) * ph] = np.where(m, 0, .8 + g)
    return np.clip(A, 0, 1), H
def plain(name, hexc, rough=.9, bump=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; b = n.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*rgb(hexc), 1); b.inputs["Roughness"].default_value = rough
    if bump: t = n.nodes.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = bump; t.inputs["Detail"].default_value = 8; p = n.nodes.new("ShaderNodeBump"); p.inputs["Distance"].default_value = .02; p.inputs["Strength"].default_value = .25; n.links.new(t.outputs[0], p.inputs["Height"]); n.links.new(p.outputs[0], b.inputs["Normal"])
    return m

def who_is_where(s, cam):
    paint = {}
    for k, c in {"dad": (1, 0, 0), "mum": (0, 1, 0), "kid": (0, 0, 1), "rest": (0, 0, 0)}.items():
        m = bpy.data.materials.new("who-" + k); m.use_nodes = True; n = m.node_tree; n.nodes.clear(); e = n.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (*c, 1); n.links.new(e.outputs[0], n.nodes.new("ShaderNodeOutputMaterial").inputs[0]); paint[k] = m
    for o in s.objects:
        if not hasattr(o.data, "materials"): continue
        k = "dad" if o.name.startswith("dad") else "mum" if o.name.startswith("mum") or o.name == "skirt" else "kid" if o.name.startswith(("son", "baby", "romper")) else "rest"
        o.data.materials.clear(); o.data.materials.append(paint[k])
    s.world.node_tree.nodes["Background"].inputs[1].default_value = 0; s.cycles.max_bounces = 0; s.cycles.use_denoising = False; s.view_settings.view_transform = "Raw"; s.view_settings.look = "None"; s.view_settings.exposure = 0

def main():
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"
    D = math.radians; F = -90                                 # the feet point at the camera (-y)
    q = (8, 5) if W > 1500 else (6, 4)
    def pair(n, design, size, x, y, gap, yaws, cuff, seed, **k):
        for side, yw in ((1, yaws[0]), (-1, yaws[1])): sock(f"{n}{side}", design, size, (x + side * gap / 2, y), D(F + yw), side, cuff, seed=seed + (side > 0) * 7, q=q, **k)
    # where each person stands: a line for the wide picture, closer together for a phone; and how far up the clothes go
    (dx, dy), (mx, my), (sx, sy), (bx, by) = ((-30, 3), (3, 5), (30, 0), (50.5, -6)) if VIEW == "wide" else ((-26, 4), (1, 5), (23, 0), (40, -7)); up = 0 if VIEW == "wide" else 45
    pair("dad", oimo, 1.0, dx, dy, 17, (17, -12), 28.4, 11)
    pair("mum", cable, .88, mx, my, 12, (10, -14), 42, 31, wale=.31, course=.25)
    pair("son", stripes, .72, sx, sy, 11, (18, -9), 25, 51, girth=1.0)
    pair("baby", dots, .50, bx, by, 9, (24, -18), 13, 71, girth=1.12, plump=1.06, wale=.27, course=.21)
    ro = fabric('romper', '#d9cbb2', 26, .5); ch, li, je, be = fabric("chino", "#4a4a4c", 34, .5), fabric("skirt", "#a58d70", 30, .5), fabric("jeans", "#76889c", 40, .6), fabric("baby", "#8b8f8a", 30, .5)
    for sd in (1, -1):
        tube(f"dadt{sd}", ch, (dx + sd * 8.6, dy + 3.0), 27.3, 95 + up, 8.0, 0, 100 + sd, turn=3.4, crease=1)
        tube(f"sont{sd}", je, (sx + sd * 5.6, sy + 2.2), 16.5, 90 + up, 5.7, 0, 120 + sd, turn=2.6, drag=.9)
        tube(f"babyt{sd}", be, (bx + sd * 4.7, by + 1.4), 10.2, 32, 4.4, 0, 140 + sd, turn=1.6, drag=.4)
    tube("romper", ro, (bx, by + 1.6), 23.0, 75 + up, 10.8, 6, 183, squash=.86, flare=.14)
    tube("skirt", li, (mx, my + 2), 31, 95 + up, 15.5, 13, 160, squash=.72, flare=.16)
    front = -4.2 if VIEW == "wide" else -11.5                    # phones look down on the carpet, so it runs on to the viewer
    A, H = shyrdak(2600, 1500 if VIEW == "wide" else 2620); slab("rug", -8.6, 8.4, front, 5.6, 0, .11, textured("felt", A, H, .03, 1), .04, own=VIEW != "wide")
    A, H = oak(); slab("floor", -20, 20, -20, 9.2, -.2, 0, textured("oak", A, H, .02, .42), 0)
    slab("wall", -30, 30, 9.2, 9.6, -.2, 30, plain("plaster", "#e4d9c6", .95, 9), 0); slab("skirting", -30, 30, 9.0, 9.2, 0, 1.15, plain("paint", "#efe8da", .5), .03)
    # the sun through a window on the left, and the soft light of the room
    sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 5.2; sun.angle = D(1.1); sun.color = (1, .86, .68); so = bpy.data.objects.new("sun", sun); s.collection.objects.link(so)
    from mathutils import Vector
    dirn = Vector((.80, .62, -.52)).normalized(); so.rotation_euler = dirn.to_track_quat("-Z", "Y").to_euler()
    blk = plain("block", "#c9b79c"); c = Vector((0, 2, 2)) - dirn * 22; rot = dirn.to_track_quat("-Z", "Y").to_euler()
    def bar(x0, x1, y0, y1):
        bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.scale = (x1 - x0, y1 - y0, 1); o.rotation_euler = rot; M = rot.to_matrix(); o.location = c + M @ Vector(((x0 + x1) / 2, (y0 + y1) / 2, 0)); o.data.materials.append(blk)
    bar(-40, -9.5, -30, 30); bar(9.5, 40, -30, 30); bar(-9.5, 9.5, 7.5, 30); bar(-9.5, 9.5, -30, -6.5)
    for x in (-3.2, 3.2): bar(x - .22, x + .22, -8, 8)
    bar(-9.5, 9.5, .6, 1.0)
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.80, .88, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .55
    key = bpy.data.lights.new("key", "AREA"); key.shape = "RECTANGLE"; key.size = 10; key.size_y = 8; key.energy = 900; key.color = (1, .95, .88); ko = bpy.data.objects.new("key", key); s.collection.objects.link(ko); ko.location = (-11, -13, 9); ko.rotation_euler = (Vector((0, 1, 1)) - ko.location).to_track_quat("-Z", "Y").to_euler()
    cam = bpy.data.cameras.new("cam"); co = bpy.data.objects.new("cam", cam); s.collection.objects.link(co); s.camera = co; cam.sensor_width = 36
    if VIEW == "wide": co.location = (.9, -30, 11.5); tgt = Vector((.9, 0, .05)); cam.lens = 78; res = (W, round(W * .56))
    else:
        co.location = (.35, -27, 13); tgt = Vector((.35, .9, 0)); cam.lens = 92; cam.sensor_fit = 'HORIZONTAL'; res = (W, round(W * 1.14))
    co.rotation_euler = (tgt - co.location).to_track_quat("-Z", "Y").to_euler()
    cam.dof.use_dof = True; cam.dof.focus_distance = (Vector((0, -1, 1)) - co.location).length; cam.dof.aperture_fstop = .16
    s.render.resolution_x, s.render.resolution_y = res; s.cycles.samples = SPP; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02; s.cycles.use_denoising = True; s.cycles.max_bounces = 6; s.cycles.sample_clamp_indirect = 4
    s.cycles.denoising_prefilter = "ACCURATE"; s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Base Contrast"; s.view_settings.exposure = .42
    import os
    if os.environ.get('CROP'): s.render.use_border = s.render.use_crop_to_border = True; s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = map(float, os.environ['CROP'].split(','))
    s.render.image_settings.file_format = "PNG"; s.render.filepath = OUT; print("built %.0fs" % (time.time() - t0), flush=True)
    if sys.argv[-1] == "mask": who_is_where(s, cam)
    import os; s.render.filepath = os.path.abspath(OUT); bpy.ops.render.render(write_still=True); print("done %.0fs" % (time.time() - t0), flush=True)
main()
