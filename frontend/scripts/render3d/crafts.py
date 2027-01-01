"""
The two crafts of Our Story, as cloth: a bojagi sewn from patches and a small shyrdak cut from felt.
  python crafts.py horn.png folder [width] [samples]      horn.png: the shyrdak's pattern, light on dark, square
"""
import os, sys
_out, _horn = sys.argv[2], sys.argv[1]; _w = sys.argv[3] if len(sys.argv) > 3 else "500"; _s = sys.argv[4] if len(sys.argv) > 4 else "16"
sys.argv = [sys.argv[0], "x.png", _w, _s]
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "family.py")).read()
exec(compile(_src[:_src.rindex("\nmain()")], "family.py", "exec"))
from mathutils import Vector
PATCHES = [(0,0,70,46,"#2f4f8a"),(70,0,58,30,"#efe8da"),(128,0,72,58,"#b8323a"),(70,30,58,50,"#e1b742"),(0,46,40,64,"#e9c7c0"),(40,46,30,64,"#23211d"),(128,58,72,34,"#efe8da"),(70,80,58,30,"#cfd8c4"),(128,92,40,62,"#2f4f8a"),(168,92,32,62,"#e1b742"),(0,110,56,90,"#efe8da"),(56,110,72,44,"#b8323a"),(56,154,50,46,"#e9c7c0"),(106,154,94,46,"#efe8da")]
N = 1600; yy, xx = np.mgrid[0:N, 0:N]; srgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.

def bojagi():
    A = np.zeros((N, N, 3)); H = np.ones((N, N)) * .5; k = N / 200
    for i, (x, y, w, h, c) in enumerate(PATCHES):
        a, b, e, f = [int(v * k) for v in (x, y, x + w, y + h)]; sl = np.s_[b:f, a:e]; Y, X = np.mgrid[0:f - b, 0:e - a]
        edge = np.minimum(np.minimum(X, e - a - 1 - X), np.minimum(Y, f - b - 1 - Y)); weave = .5 + .25 * np.sin(X * 1.25) + .25 * np.sin(Y * 1.25)
        A[sl] = (srgb(c) * (1 + .05 * noise((f - b, e - a), (1, 40), i, False)[..., None]))* (.9 + .12 * weave[..., None])
        H[sl] = .5 + .08 * weave + .35 * np.exp(-((edge - 9) / 7.) ** 2) - .5 * np.exp(-(edge / 2.5) ** 2)
        st = (np.abs(edge - 16) < 2.2) & (((X + Y) % 22) < 12); A[sl][st] = np.clip(A[sl][st] * .45 + .5, 0, 1); H[sl][st] -= .12
    return np.clip(A, 0, 1), H
def felt():
    M = np.asarray(Image.open(_horn).convert("L").resize((N, N), Image.LANCZOS)) > 128; A = np.where(M[..., None], srgb("#e6d8ba"), srgb("#8e2a2a")).astype(float)
    ed = nd.binary_dilation(M, iterations=5) & ~nd.binary_erosion(M, iterations=4); dist = nd.distance_transform_edt(~ed); cord = .5 + .5 * np.sin((xx + yy) * .55); A[ed] = (srgb("#d9a441") * (.72 + .4 * cord[ed][:, None]))
    A *= (1 + .05 * noise((N, N), 1.3, 3) + .05 * noise((N, N), 10, 4) + .03 * noise((N, N), 70, 5))[..., None]
    return np.clip(A, 0, 1), np.clip(dist / 16, 0, 1) ** .5 * .5 + ed * .55 + .05 * noise((N, N), 1.6, 6) + .07 * noise((N, N), 8, 7)

def cloth(name, A, H, thick, wave, bump, rough, seed):
    n = 420; v, u = np.mgrid[0:n, 0:n] / (n - 1); z = wave * (.5 * noise((n, n), (60, 36), seed, False) + .28 * noise((n, n), (20, 46), seed + 1, False)); rim = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    z = z + thick * np.sqrt(np.clip(rim / .012, 0, 1)) + wave * 1.6 * np.clip(u + (1 - v) - 1.72, 0, 1) ** 1.3 * 6                     # one corner lifts
    wob = (.0025 if what == "shyrdak" else .006) * noise((n, n), (30, 30), seed + 2, False); P = np.stack([(u - .5 + wob) * 4, (.5 - v + wob[::-1]) * 4, z], -1); o = grid(name, P, None, textured(name, A, H, bump, rough), close=False)
    me = o.data; uv = me.uv_layers.new(name="UVMap"); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", li); uv.data.foreach_set("uv", np.c_[(li % n) / (n - 1), 1 - (li // n) / (n - 1)].reshape(-1).astype(np.float32))

for what in ("bojagi", "shyrdak"):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"
    if what == "bojagi": cloth(what, *bojagi(), .03, .16, .02, .75, 3)
    else: cloth(what, *felt(), .11, .04, .035, 1, 8)
    def look(o, a): o.rotation_euler = (Vector(a) - o.location).to_track_quat("-Z", "Y").to_euler()
    sun = bpy.data.lights.new("s", "SUN"); sun.energy = 4.2; sun.angle = .05; sun.color = (1, .9, .76); so = bpy.data.objects.new("s", sun); s.collection.objects.link(so); so.location = (-5, 4, 5.5); look(so, (0, 0, 0))
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.9, .94, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .75
    cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); s.collection.objects.link(co); s.camera = co; cam.lens = 90; co.location = (0, -2.2, 11.3); look(co, (0, 0, 0))
    s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = W; s.cycles.samples = SPP; s.cycles.use_denoising = True; s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Base Contrast"; s.view_settings.exposure = -.2
    s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"; s.render.filepath = os.path.abspath(f"{_out}/{what}.png"); bpy.ops.render.render(write_still=True)
    im = Image.open(f"{_out}/{what}.png"); ImageEnhance.Color(ImageEnhance.Contrast(im.crop(im.getbbox())).enhance(1.12)).enhance(1.12).save(f"{_out}/{what}.webp", quality=84, method=6); print("done", what, im.getbbox())
