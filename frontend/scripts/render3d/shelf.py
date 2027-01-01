"""
The stall's shelf: six compartments of folded socks, one for each section of the shop, knitted stitch by stitch like the
family in family.py (whose yarn, wood and light it borrows).
  python shelf.py out.png [width] [samples] [wide|tall|close]
  wide: six in a row; tall: two by three, for a phone; close: two sections by the window, with room for words beside them
band.png, the paper band with the logo, lies next to the output.
"""
import os, sys
if sys.argv[1] == "--finish":                      # --finish close.png wide.png tall.png folder
    from PIL import Image, ImageEnhance
    close, wide, tall = (ImageEnhance.Color(ImageEnhance.Contrast(Image.open(p).convert("RGB")).enhance(1.09)).enhance(1.05) for p in sys.argv[2:5]); to = sys.argv[5]
    for name, im in (("window", close), ("shelf", wide)):
        im.save(f"{to}/{name}.webp", quality=82, method=6); im.resize((1440, round(1440 * im.height / im.width)), Image.LANCZOS).save(f"{to}/{name}-1440.webp", quality=84, method=6)
    x, y = round(close.width * .055), round(close.height * .02)                                  # a phone sees the socks only, without the empty wall
    close.crop((x, y, x + round((close.height - y) * 4 / 3), close.height)).resize((1200, 900), Image.LANCZOS).save(to + "/window-phone.webp", quality=82, method=6)
    tall.save(to + "/shelf-phone.webp", quality=82, method=6)
    sys.exit()
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "family.py")).read()
exec(compile(_src[:_src.rindex("\nmain()")], "family.py", "exec"))
from mathutils import Vector
import random

CW, CH, CD, T = 27.0, (42.0 if VIEW == "wide" else 31.0), 21.0, 1.9                          # a compartment: inside width, height, depth, and the board. cm
WHITE, BLACK, GREY, NAVY2, WINE, SAGE, ROSE, SKY, SAND, FOREST, CHAR, SUN, RED, MILK = map(rgb, (
    "#ebe4d6", "#26262a", "#96948f", "#242e4c", "#6f2436", "#8d9f86", "#d9a9a4", "#8ba0b4", "#cdb592", "#2f5144", "#4a4a4e", "#d9a833", "#a83a34", "#f0e6d2"))

# ---- patterns: (wale, course) -> colour
def solid(a): return lambda x, y: np.broadcast_to(a, x.shape + (3,)).copy()
def lines(a, b, per=8, on=3, c=None):
    def f(x, y):
        C = solid(a)(x, y); C[y % per < on] = b
        if c is not None: C[y % (per * 2) == per + on + 1] = c
        return C
    return f
def spots(a, b, p=6):
    def f(x, y):
        C = solid(a)(x, y); r = y // p; X = (x + (r % 2) * (p // 2)) % p; Y = y % p; C[(np.abs(X - 2) + np.abs(Y - 2)) <= 1] = b; return C
    return f
def argyle(a, b, c, p=18):
    def f(x, y):
        C = solid(a)(x, y); X = np.abs(x % p - p // 2); Y = np.abs(y % p - p // 2); C[(X + Y) < p // 2 - 1] = b; k = np.abs(X - Y) < 1; C[k & ((x + y) % 2 == 0)] = c; return C
    return f
def check(a, b, p=6): return lambda x, y: np.where((((x // p) + (y // p)) % 2 == 0)[..., None], a, b)
def hearts(a, b):
    H = np.array([[0,1,1,0,1,1,0],[1,1,1,1,1,1,1],[1,1,1,1,1,1,1],[0,1,1,1,1,1,0],[0,0,1,1,1,0,0],[0,0,0,1,0,0,0]], bool)
    def f(x, y):
        C = solid(a)(x, y); r = y // 10; X = (x + (r % 2) * 6) % 12; Y = 5 - (y % 10); ok = (X < 7) & (Y >= 0); m = np.zeros(x.shape, bool); m[ok] = H[Y[ok], X[ok]]; C[m] = b; return C
    return f
def band(a, b, c):
    def f(x, y):
        C = solid(a)(x, y); Y = y % 26; B = Y < 15; C[B] = b; C[(Y == 1) | (Y == 13)] = c; X = np.abs(x % 10 - 5); m = X + np.abs(Y - 7); C[B & (m <= 4)] = c; C[B & (m <= 1)] = b; return C
    return f

CLASSIC = [solid(NAVY2), solid(CHAR), argyle(NAVY2, GREY, SUN), solid(GREY), solid(BLACK), argyle(WINE, SAND, WHITE), solid(WHITE), solid(SAND)]
CASUAL = [hearts(BLACK, RED), lines(WHITE, SKY), check(SAND, FOREST), spots(ROSE, WHITE), lines(SUN, WHITE, 6, 2), hearts(ROSE, WINE), lines(NAVY2, WHITE, 6, 2), check(WHITE, BLACK, 4)]
SPORT = [lines(WHITE, NAVY2, 22, 3, NAVY2), solid(WHITE), lines(GREY, RED, 22, 4), solid(BLACK), lines(WHITE, FOREST, 22, 4), lines(BLACK, SUN, 20, 3), solid(SKY), lines(WHITE, RED, 22, 3, RED)]
THERMAL = [solid(SAND), solid(WINE), lines(MILK, CHAR, 12, 2), solid(FOREST), solid(OAT), lines(CHAR, GREY, 10, 2)]
HOME = [solid(MILK), solid(ROSE), solid(SAGE), lines(MILK, ROSE, 12, 5), solid(SKY), solid(SAND)]
HERITAGE = [band(NAVY, BRICK, GOLD), band(RED, MILK, BLACK), solid(BRICK), band(MILK, NAVY, BRICK), band(FOREST, MILK, GOLD), solid(NAVY), band(WINE, GOLD, NAVY)]
# designs, plumpness of a fold (cm), fold per pair, the yarn's thickness, loose fibres, relief
BOXES = [("classic", CLASSIC, 1.55, 1.0, 1.0, "rib"), ("casual", CASUAL, 1.6, 1.0, 1.0, ""), ("sport", SPORT, 1.75, 1.05, 1.0, ""),
         ("thermal", THERMAL, 2.25, 1.4, 1.8, "cable"), ("home", HOME, 2.3, 1.3, 5.0, ""), ("heritage", HERITAGE, 1.8, 1.08, 1.2, "")]
Q = (7, 5) if W > 1500 else (5, 4)

def fold(name, design, c, w, h, depth, seed, yarnw, fuzz, relief, start=0):
    """Half a pair, folded once: a soft roll at the front, flat behind. c: the middle of the front, at the bottom. cm."""
    wale, course = .30 * yarnw, .235 * yarnw; nw = int(w / wale); r = h / 2; top = depth * .62; bot = 2.2; L = top + np.pi * r + bot; nc = int(L / course)
    al = np.arange(nw * Q[0] + 1) / Q[0]; ac = np.arange(nc * Q[1] + 1) / Q[1]; AL, AC = np.meshgrid(al, ac); u = AL / nw * 2 - 1; s = AC * course
    a = np.clip((s - top) / r, 0, np.pi)                       # 0: on the top, pi: underneath
    y = np.where(s < top, top - s, np.where(s > top + np.pi * r, s - top - np.pi * r, 0)) + r - r * np.sin(a); z = r + r * np.cos(a)
    edge = (1 - np.abs(u) ** 7) ** .42; x = u * w / 2 * (1 + .012 * np.sin(a)); z = r + (z - r) * np.maximum(edge, .02); y = y + (1 - edge) * r * .7
    sag = noise(AL.shape, (Q[1] * 14, Q[0] * 9), seed, ) * .10; sag2 = np.linspace(-1, 1, AL.shape[1])[None] * np.random.default_rng(seed).normal() * .10
    P = np.stack([x, y, z + (sag + sag2) * (z / h)], -1)
    dv = np.gradient(P, axis=0); du = np.gradient(P, axis=1); N = np.cross(dv, du); N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
    if N[0, N.shape[1] // 2, 2] < 0: N = -N
    hh, iw, ic = stitches(AL, AC); C = design(iw, ic + start); d = (hh - .6) * .10 * yarnw
    if relief == "rib": d = d + .035 * np.sin(2 * np.pi * AL / 4)
    if relief == "cable":
        per = 9; v = AL % per - per / 2; ph = 2 * np.pi * AC / 11
        d = d * .8 + sum(.11 * np.sqrt(np.clip(1 - ((v - 1.5 * np.sin(ph + k * np.pi)) / 1.3) ** 2, 0, 1)) * (1 + .5 * np.cos(ph + k * np.pi)) for k in range(2)) - .10 * np.exp(-((np.abs(v) - 3.6) / .5) ** 2)
    d = d + noise(AL.shape, (Q[1] * 5, Q[0] * 6), seed + 1) * .045
    P = P + N * d[..., None] + np.array([c[0], c[1], c[2]]); P *= U
    var = 1 + .07 * noise(C.shape[:2], (3, 3), seed + 5)[..., None]; C = np.clip(C * var * (.60 + .40 * hh[..., None]), 0, 1)
    grid(name, P, C, yarn(), close=False)
    k = (AC * course > top * .5) & (AC * course < top + np.pi * r * .95)
    fibres(name + "f", P[k], N[k], C[k], int(2600 * w / 11 * (1 + (fuzz - 1) * 1.6)), .010 * (1 + (fuzz - 1) * .33), seed + 9, .0013)

def paper_band(c, w, h, depth, mat, gap=.12):
    """A kraft paper band around a whole pair, with the shop's name on the front."""
    n = 60; a = np.linspace(0, np.pi, n); r = h / 2 + gap; y = np.r_[depth * .6, r - r * np.sin(a), depth * .6] - gap; z = np.r_[h + gap, h / 2 + r * np.cos(a), -.05]
    X = np.linspace(-w / 2, w / 2, 24); P = np.stack([np.broadcast_to(c[0] + X, (len(y), 24)), np.broadcast_to((c[1] + y)[:, None], (len(y), 24)), np.broadcast_to((c[2] + z)[:, None], (len(y), 24))], -1)
    o = grid("band", P * U, None, mat, close=False); me = o.data; uv = me.uv_layers.new(name="UVMap"); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", li)
    s = np.r_[0, np.cumsum(np.hypot(np.diff(y), np.diff(z)))]; mid = (s[1] + s[-2]) / 2; v = .5 - (s - mid) / (w * .5)        # the picture is twice as wide as high
    uv.data.foreach_set("uv", np.c_[(li % 24) / 23, v[li // 24]].reshape(-1).astype(np.float32))

def compartment(i, x0, z0, paper):
    """x0, z0: the left bottom inside corner."""
    name, designs, h, yarnw, fuzz, relief = BOXES[i]; rg = random.Random(40 + i)
    w = 11.2; xs = (x0 + 1.55 + w / 2, x0 + CW - 1.55 - w / 2)
    order = []                                                 # a shuffled pile: no design next to itself, not in the other pile at the same height either
    while len(order) < 40:
        d = rg.randrange(len(designs))
        if d not in order[-2:] and (len(order) < 12 or d not in order[-13:-10]): order.append(d)
    for st, x in enumerate(xs):
        pairs = int((CH - (5.5 if st == i % 2 else 8.6)) / (2 * h)); z = z0
        for p in range(pairs):
            d = designs[order[p + 12 * st]]; jx, jy = rg.uniform(-.28, .28), rg.uniform(-.35, .45); start = rg.randrange(40)
            for half in (0, 1): fold(f"{name}{st}{p}{half}", d, (x + jx + rg.uniform(-.1, .1), 2.2 + jy + half * rg.uniform(-.15, .2), z + half * h * .93), w * rg.uniform(.975, 1.0), h, 15, 1000 * i + 100 * st + 10 * p + half, yarnw, fuzz, relief, start)
            if p == pairs - 1 - (i + st) % 2 and (i + st) % 3 != 1: paper_band((x + jx, 2.2 + jy, z), 5.4, h * 1.96, 15, paper, {"cable": .42, "rib": .2}.get(relief, .34 if fuzz > 2 else .22))
            z += 2 * h * .93

def shoot(s, t0):
    s.cycles.samples = SPP; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02; s.cycles.use_denoising = True; s.cycles.max_bounces = 6; s.cycles.sample_clamp_indirect = 4
    s.cycles.denoising_prefilter = "ACCURATE"; s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Base Contrast"
    if os.environ.get("CROP"): s.render.use_border = s.render.use_crop_to_border = True; s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = map(float, os.environ["CROP"].split(","))
    s.render.image_settings.file_format = "PNG"; s.render.filepath = os.path.abspath(OUT); print("built %.0fs" % (time.time() - t0), flush=True)
    bpy.ops.render.render(write_still=True); print("done %.0fs" % (time.time() - t0), flush=True)

def close(s, wood, paper, t0):
    D = math.radians; compartment(5, -2, T, paper); compartment(3, 25, T, paper)
    sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 6.5; sun.angle = D(1.0); sun.color = (1, .86, .68); so = bpy.data.objects.new("sun", sun); s.collection.objects.link(so)
    dirn = Vector((.46, .86, -.40)).normalized(); rot = dirn.to_track_quat("-Z", "Y").to_euler(); so.rotation_euler = rot
    blk = plain("block", "#c9b79c"); c = Vector((5.5, CD * U, 2.6)) - dirn * 26; M = rot.to_matrix()
    def bar(x0, x1, y0, y1):                                   # the window: what the sun does not pass
        bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object; o.scale = (x1 - x0, y1 - y0, 1); o.rotation_euler = rot; o.location = c + M @ Vector(((x0 + x1) / 2, (y0 + y1) / 2, 0)); o.data.materials.append(blk)
    for b in ((-40, -4.6, -30, 30), (4.2, 40, -30, 30), (-4.6, 4.2, 3.4, 30), (-4.6, 4.2, -30, -3.6), (-.25, .1, -4, 4), (-4.6, 4.2, .4, .7)): bar(*b)
    l = bpy.data.lights.new("a", "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = 9, 7; l.energy = 520; l.color = (1, .95, .88); o = bpy.data.objects.new("a", l); s.collection.objects.link(o)
    o.location = (-6, -12, 8); o.rotation_euler = (Vector((3, 1, 1)) - o.location).to_track_quat("-Z", "Y").to_euler()
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.82, .89, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .5
    cam = bpy.data.cameras.new("cam"); co = bpy.data.objects.new("cam", cam); s.collection.objects.link(co); s.camera = co; cam.sensor_width = 36; cam.sensor_fit = "HORIZONTAL"; cam.lens = 85
    across = 10.4; aim = Vector((4.1, 0, 1.62)); co.location = aim + Vector((-.6, -cam.lens / 36 * across, 1.5)); co.rotation_euler = (aim - co.location).to_track_quat("-Z", "Y").to_euler()
    cam.dof.use_dof = True; cam.dof.focus_distance = (Vector((1, .1, 1.5)) - co.location).length; cam.dof.aperture_fstop = .35
    s.render.resolution_x, s.render.resolution_y = W, round(W * .42); s.view_settings.exposure = .30; shoot(s, t0)

def main():
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; D = math.radians
    cols, rows = (0, 0) if VIEW == "close" else (6, 1) if VIEW == "wide" else (2, 3); tw = cols * CW + (cols + 1) * T; th = rows * CH + (rows + 1) * T
    A, H = oak(3000, 1500, 3); wood = textured("oak", np.clip(A * np.array([.95, .86, .73]), 0, 1), H, .012, .45)
    label = os.path.join(os.path.dirname(os.path.abspath(OUT)), "band.png"); L = np.asarray(Image.open(label).convert("RGB")) / 255.; paper = textured("kraft", L, np.ones(L.shape[:2]) * .5 + noise(L.shape[:2], 2, 5) * .1, .004, .8)
    def board(n, x0, x1, z0, z1, own):
        """A plank with the grain along its length, on the front edge too."""
        o = slab(n, x0 * U, x1 * U, 0, CD * U, z0 * U, z1 * U, wood, .018); me = o.data; uv = me.uv_layers[0]; up = (z1 - z0) > (x1 - x0); k = sum(map(ord, n)) * .137 % 1
        for l in me.loops:
            v = me.vertices[l.vertex_index].co; a, b = (v.z, v.x) if up else (v.x, v.z); uv.data[l.index].uv = (a / 9 + k, 1 / 3 + .03 + ((v.y + b * 1.0) % 2.6) / 2.6 * .26)
    for r in range(rows + 1): board(f"h{r}", *((-60, 170) if VIEW == "close" else (0, tw)), r * (CH + T), r * (CH + T) + T, 1)
    for c in range(cols + 1):
        for r in range(rows): board(f"v{c}{r}", c * (CW + T), c * (CW + T) + T, r * (CH + T) + T, (r + 1) * (CH + T), 1)
    slab("back", -40, 60, CD * U, CD * U + .2, -20, 40, plain("plaster", "#d6c5a8", .95, 9), 0)
    if VIEW == "close": return close(s, wood, paper, t0)
    for i in range(6):
        c, r = (i, 0) if VIEW == "wide" else (i % 2, 2 - i // 2); compartment(i, c * (CW + T) + T, r * (CH + T) + T, paper)
    # the low sun through the stall's door, and the soft light of the day
    sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 5.6; sun.angle = D(1.6); sun.color = (1, .88, .72); so = bpy.data.objects.new("sun", sun); s.collection.objects.link(so); so.rotation_euler = Vector((.55, .80, -.52)).to_track_quat("-Z", "Y").to_euler()
    mid = Vector((tw / 2 * U, 0, th / 2 * U))
    def area(loc, size, e, col):
        l = bpy.data.lights.new("a", "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = size; l.energy = e; l.color = col; o = bpy.data.objects.new("a", l); s.collection.objects.link(o); o.location = mid + Vector(loc); o.rotation_euler = (mid - o.location).to_track_quat("-Z", "Y").to_euler()
    area((-6, -14, 6), (12, 8), 900, (1, .96, .9)); area((9, -14, 2), (8, 8), 260, (.9, .95, 1))
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.88, .93, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .6
    cam = bpy.data.cameras.new("cam"); co = bpy.data.objects.new("cam", cam); s.collection.objects.link(co); s.camera = co; cam.sensor_width = 36; cam.sensor_fit = "HORIZONTAL"
    dist = 60; co.location = (mid.x, -dist, mid.z + 3.2); co.rotation_euler = (Vector((mid.x, 0, mid.z)) - co.location).to_track_quat("-Z", "Y").to_euler()
    cam.lens = 36 * math.hypot(dist, 3.2) / (tw * U); res = (W, round(W * th / tw))
    s.render.resolution_x, s.render.resolution_y = res; s.view_settings.exposure = .22; shoot(s, t0)
main()
