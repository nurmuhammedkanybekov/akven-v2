"""
Models the socks in 3D and lights them (Blender's Cycles, through the bpy package). Each kind of sock is rendered once,
in white yarn, together with a map that says which point of the cloth every pixel shows; dress.py then wraps each
product's own colours and pattern around it. See README.md.
"""
import sys, os, json, numpy as np, bpy, math, time, warnings
warnings.filterwarnings('ignore')
from scipy import ndimage as nd
from PIL import Image, ImageDraw
A=200; TOP={"no-show":230,"ankle":138,"crew":56,"mid-long":-4,"knee-high":-126}
def bez(p0,p1,p2,p3,n=40):
    t=np.linspace(0,1,n)[:,None]; p0,p1,p2,p3=map(np.array,(p0,p1,p2,p3))
    return (1-t)**3*p0+3*(1-t)**2*t*p1+3*(1-t)*t*t*p2+t**3*p3
def outline(cut):
    f=[bez((100,A),(101,A+20),(116,A+31),(148,A+34)),bez((148,A+34),(160,A+35),(172,A+33),(186,A+34)),bez((186,A+34),(212,A+34),(226,A+50),(226,A+68)),
       bez((226,A+68),(226,A+88),(210,A+100),(186,A+100)),bez((186,A+100),(130,A+102),(90,A+99),(50,A+101)),bez((50,A+101),(14,A+102),(-6,A+84),(-4,A+54))]
    if cut=="no-show": return np.vstack(f+[bez((-4,A+54),(-4,A+40),(-3,A+34),(2,A+30)),bez((2,A+30),(30,A+48),(80,A+44),(100,A+22))])
    return np.vstack([[(0,TOP[cut])],[(100,TOP[cut])]]+f+[bez((-4,A+54),(-3,A+30),(1,A+20),(1,A-8))])
def smooth(e0,e1,x): t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)
def warp(x,y,cut):
    """Drawing space to a natural lying sock: slimmer leg, narrow ankle, fuller foot, toes turned down a little."""
    top=TOP[cut]
    k=smooth(A+60,A-20,y)                               # 1 on the leg
    sx=0.70+0.05*smooth(A-10,top,y)-0.03*np.exp(-((y-A+4)/26)**2)
    lx=6+(x-0)*sx
    fx=6+x*0.94-14*smooth(70,130,x)
    X=lx*k+fx*(1-k); Y=y.copy()
    Y=np.where(y>A+30, A+30+(y-A-30)*1.0, y); Y=np.where(y<A, A-(A-y)*1.14, Y)
    ang=np.radians(13)*smooth(60,150,x)*smooth(A-10,A+40,y)
    px,py=60.,A+60.
    dx,dy=X-px,Y-py
    X2=px+dx*np.cos(ang)-dy*np.sin(ang); Y2=py+dx*np.sin(ang)+dy*np.cos(ang)
    # the leg leans back a touch, the way a sock falls when it is put down
    lean=smooth(A+20,top-40,y)*6*(A-top)/140 if cut!="no-show" else 0
    return X2-lean, Y2
def noise(shape,sig,seed):
    r=np.random.default_rng(seed).normal(size=shape); r=nd.gaussian_filter(r,sig,mode="reflect"); return r/r.std()
def build(cut, relief='plain', seed=1, layer="front", fluffy=False, toes=False):
    top=TOP[cut]; st=0.5
    xs=np.arange(-12,234+st,st); ys=np.arange(top-6,A+110,st); X,Y=np.meshgrid(xs,ys)
    im=Image.new("L",(len(xs),len(ys))); dr=ImageDraw.Draw(im); dr.polygon([((x-xs[0])/st,(y-ys[0])/st) for x,y in outline(cut)],fill=1)
    if toes:   # five knitted toes instead of one rounded end
        dr.rectangle([(206-xs[0])/st,(A+20-ys[0])/st,len(xs),len(ys)],fill=0)
        for y0,ln,rr in ((A+43,224,8.4),(A+58,227,6.6),(A+71,225,6.3),(A+83,221,6),(A+94,215,5.6)):
            dr.rounded_rectangle([(196-xs[0])/st,(y0-rr-ys[0])/st,(ln-xs[0])/st,(y0+rr-ys[0])/st],radius=rr/st,fill=1)
    m=np.array(im)>0
    if cut!="no-show":
        c=(X-50)/50
        dip=3.0*(1-c**2) if layer=="front" else -3.4*(1-c**2)
        m&=(Y>top+dip) if layer=="front" else np.ones_like(m)
        if layer=="back": m|=(Y>top+dip)&(Y<top+4)&(np.abs(X-50)<50); m&=Y<top+16
    pad=np.pad(m,((40,0),(0,0)),mode="edge") if cut!="no-show" else np.pad(m,((40,0),(0,0)))
    d=nd.distance_transform_edt(pad)[40:]*st
    R=(26 if fluffy else 20); H=(17 if fluffy else 13) if layer=="front" else 6
    q=np.clip(d/R,0,1); z=H*np.sqrt(np.clip(1-(1-q)**2,0,1))
    if layer=="front":
        edge=smooth(2,16,d)
        z+=edge*(1.1*noise(X.shape,(30,24),seed)+0.4*noise(X.shape,(9,14),seed+1))
        # creases where the leg turns into the foot
        for i,(cx,cy,an,L,amp) in enumerate([(74,214,-38,34,1.7),(60,232,-30,36,1.3),(88,232,-52,26,1.2),(40,196,-14,40,.8),(120,252,-70,22,.7)]):
            t=np.radians(an); u=(X-cx)*np.cos(t)+(Y-cy)*np.sin(t); v=-(X-cx)*np.sin(t)+(Y-cy)*np.cos(t)
            z+=edge*amp*np.exp(-(u/L)**2*2)*(np.exp(-(v/3.6)**2)-0.8*np.exp(-((v-6)/4.2)**2))
        if cut!="no-show":
            cu=smooth(top+30,top+26,Y)
            z+=cu*(0.7*np.sin(2*np.pi*X/4.6)-1.3)
        if fluffy: z+=smooth(1,8,d)*(0.55*noise(X.shape,(3.2,3.2),seed+2)+0.35*noise(X.shape,(1.6,1.6),seed+3))
        if toes:
            z-=smooth(200,212,X)*3
        if relief=="cable":
            body=smooth(top+30,top+38,Y)*smooth(3,10,d)*smooth(A+70,A+10,Y); cx=(X+4)%27-13.5; ph=2*np.pi*Y/30
            for k in (0,1,2):
                off=5.2*np.sin(ph+k*2*np.pi/3); over=np.cos(ph*2+k*4*np.pi/3)
                z+=body*(1.5+.7*over)*np.exp(-((cx-off)/2.6)**2)*.9
            z-=body*1.1*np.exp(-((np.abs(cx)-10.5)/1.6)**2)
        if relief=="rib":
            z+=smooth(top+26,top+34,Y)*smooth(2,8,d)*0.55*np.sin(2*np.pi*X/6.2)*smooth(A+70,A+20,Y)
    PX,PY=warp(X,Y,cut)
    if layer=="back": z-=1
    idx=-np.ones(m.shape,int); idx[m]=np.arange(m.sum())
    V=np.stack([PX[m],-PY[m],z[m]],1)/100
    a,b,c_,e=idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]; ok=(a>=0)&(b>=0)&(c_>=0)&(e>=0)
    F=np.stack([a[ok],e[ok],c_[ok],b[ok]],1)
    U=np.stack([X[m],Y[m]],1)
    return V,F,U
def stitches(cut,px=8):
    """Height of the knit, in drawing space: V-shaped stitches running down the leg and along the foot."""
    y0=TOP[cut]-22; w,h=256,A+104-y0
    X,Y=np.meshgrid(np.arange(w*px)/px-22,np.arange(h*px)/px+y0)
    def knit(u,v,wu=2.5,wv=2.0):
        fu=(u/wu)%1; t=v/wv+np.abs(fu-.5)*1.5
        return (0.5+0.5*np.cos(2*np.pi*t))**.7*np.abs(np.sin(2*np.pi*fu))**.6
    leg=knit(X,Y); foot=knit(Y,X); k=smooth(-14,14,(Y-A-4)-(-0.62*(X-100)*0+ (100-X)*0.62))
    return (leg*(1-k)+foot*k).astype(np.float32),(w,h)
def image(name,arr):
    h,w=arr.shape[:2]; im=bpy.data.images.new(name,w,h,float_buffer=True,is_data=True)
    rgba=np.ones((h,w,4),np.float32); rgba[...,:3]=arr[...,None]; im.pixels.foreach_set(rgba[::-1].ravel()); im.pack(); return im
def scene(res,samples):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
    s.render.engine="CYCLES"; s.cycles.device="CPU"; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'
    s.render.resolution_x,s.render.resolution_y=res; s.render.film_transparent=True
    s.view_settings.view_transform="Raw"; s.render.image_settings.file_format="OPEN_EXR"; s.render.image_settings.color_depth="32"
    s.world=bpy.data.worlds.new("w"); s.world.use_nodes=True; bg=s.world.node_tree.nodes["Background"]; bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=0.55
    def area(loc,size,power):
        l=bpy.data.lights.new("a","AREA"); l.size=size; l.energy=power; o=bpy.data.objects.new("a",l); o.location=loc
        from mathutils import Vector; o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(o)
    area((-4.4,4.4,3.2),1.3,470); area((4,-2,5),4,50)
    cam=bpy.data.cameras.new("c"); cam.type="ORTHO"; co=bpy.data.objects.new("c",cam); co.location=(0,0,10); s.collection.objects.link(co); s.camera=co
    return s,cam
def material(flat_id,bump=None):
    """White yarn for the light pass; for the map pass the same surface shows its cloth coordinates and its number."""
    mt=bpy.data.materials.new("m"); mt.use_nodes=True; n=mt.node_tree.nodes; l=mt.node_tree.links; n.clear()
    out=n.new("ShaderNodeOutputMaterial"); di=n.new("ShaderNodeBsdfDiffuse"); di.inputs[0].default_value=(.6,.6,.6,1); di.inputs[1].default_value=.6
    if bump:
        tx=n.new("ShaderNodeTexImage"); tx.image=bump[0]; bu=n.new("ShaderNodeBump"); bu.inputs["Strength"].default_value=bump[1]; bu.inputs["Distance"].default_value=.012
        l.new(tx.outputs[0],bu.inputs["Height"]); l.new(bu.outputs[0],di.inputs["Normal"])
    l.new(di.outputs[0],out.inputs[0]); em=n.new("ShaderNodeEmission")
    if bump:
        uvn=n.new("ShaderNodeUVMap"); sep=n.new("ShaderNodeSeparateXYZ"); com=n.new("ShaderNodeCombineXYZ")
        l.new(uvn.outputs[0],sep.inputs[0]); l.new(sep.outputs[0],com.inputs[0]); l.new(sep.outputs[1],com.inputs[1]); com.inputs[2].default_value=flat_id; l.new(com.outputs[0],em.inputs[0])
    else: em.inputs[0].default_value=(0,0,flat_id,1)
    return mt,di.name,em.name,out.name
def solid(s,V,F,flat_id,T,smooth_=True):
    """Any other surface in one colour (ears, a pompom, a gift box). flat_id picks the colour in dress.py."""
    me=bpy.data.meshes.new("x"); me.from_pydata(np.asarray(V).tolist(),[],np.asarray(F).tolist()); me.polygons.foreach_set("use_smooth",np.full(len(me.polygons),smooth_))
    o=bpy.data.objects.new("x",me); s.collection.objects.link(o); o.location,o.rotation_euler,o.scale=T
    mt,o["_d"],o["_e"],o["_o"]=material(flat_id); me.materials.append(mt); return o
def pillow(poly,cut,H=7,R=9,z0=0,fuzz=0):
    """A small stuffed shape from an outline in drawing space."""
    p=np.array(poly,float); st=.6; xs=np.arange(p[:,0].min()-2,p[:,0].max()+2,st); ys=np.arange(p[:,1].min()-2,p[:,1].max()+2,st); X,Y=np.meshgrid(xs,ys)
    im=Image.new("L",(len(xs),len(ys))); ImageDraw.Draw(im).polygon([((x-xs[0])/st,(y-ys[0])/st) for x,y in p],fill=1); m=np.array(im)>0
    d=nd.distance_transform_edt(m)*st; q=np.clip(d/R,0,1); z=z0+H*np.sqrt(1-(1-q)**2)
    if fuzz: z+=smooth(0,4,d)*fuzz*noise(X.shape,(2,2),9)
    PX,PY=warp(X,Y,cut); idx=-np.ones(m.shape,int); idx[m]=np.arange(m.sum()); a,b,c,e=idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]; ok=(a>=0)&(b>=0)&(c>=0)&(e>=0)
    return np.stack([PX[m],-PY[m],z[m]],1)/100,np.stack([a[ok],e[ok],c[ok],b[ok]],1)
def ell(cx,cy,rx,ry,rot=0,n=60):
    t=np.linspace(0,2*np.pi,n,endpoint=False); x,y=rx*np.cos(t),ry*np.sin(t); a=np.radians(rot); return [(cx+u*np.cos(a)-v*np.sin(a),cy+u*np.sin(a)+v*np.cos(a)) for u,v in zip(x,y)]
def extras(cut,kind):
    """What sticks out of the sock: (outline, height, colour) with colour .25 the main yarn and .75 the accent."""
    top=TOP[cut]; o=[]
    if kind=="bear":
        for x in (15,85): o+=[(ell(x,top+3,17,17),6,.25),(ell(x,top+1,8.5,8.5),8,.75)]
    if kind=="cat":
        for x in (15,85): o+=[([(x-16,top+14),(x-2,top-19),(x+2,top-19),(x+16,top+14)],5,.25),([(x-8,top+9),(x-1,top-9),(x+1,top-9),(x+8,top+9)],7,.75)]
    if kind=="bunny":
        for x,t in ((26,-12),(74,12)): o+=[(ell(x,top-18,11,31,t),6,.25),(ell(x,top-15,5.5,22,t),8,.75)]
    if kind=="dino":
        f=A+40 if cut=="no-show" else top+34
        o+=[([(8,y),(-15,y+9),(-15,y+13),(8,y+22)],6,.75) for y in range(int(f),A+30,22)]
    if kind=="pompom":
        o+=[(ell(0,(A+42 if cut=="no-show" else top+10),15,15),20,.75)]
    return o
def add(s,cut,relief,seed,oid,loc,rot,scale,fluffy=False,toes=False,kind=""):
    H,(w,h)=stitches(cut); im=image(f"st{oid}",H); objs=[]
    for poly,hh,cid in extras(cut,kind):
        V,F=pillow(poly,cut,hh,z0=(3 if kind=="pompom" else 0),R=15 if kind=="pompom" else 9,fuzz=1.4 if kind=="pompom" or fluffy else .15)
        objs.append(solid(s,V,F,oid+cid,(loc,(0,0,math.radians(rot)),(scale,)*3)))
    for layer in (["front","back"] if cut!="no-show" else ["front"]):
        V,F,U=build(cut,relief,seed,layer,fluffy,toes); me=bpy.data.meshes.new("m"); me.from_pydata(V.tolist(),[],F.tolist())
        uv=me.uv_layers.new(name="uv"); li=np.empty(len(me.loops),np.int32); me.loops.foreach_get("vertex_index",li)
        y0=TOP[cut]-22; u=np.stack([(U[:,0]+22)/w,1-(U[:,1]-y0)/h],1)[li]; uv.data.foreach_set("uv",u.astype(np.float32).ravel())
        me.polygons.foreach_set("use_smooth",np.ones(len(F),bool))
        o=bpy.data.objects.new("s",me); s.collection.objects.link(o); objs.append(o)
        o.location=(loc[0],loc[1],loc[2]-(0.0 if layer=="front" else 0.0)); o.rotation_euler=(0,0,math.radians(rot)); o.scale=(scale,)*3
        mt,o["_d"],o["_e"],o["_o"]=material(oid+(0 if layer=="front" else .5),(im,.22 if fluffy else .55)); me.materials.append(mt)
    return objs
def read(p):
    im=bpy.data.images.load(p); w,h=im.size; a=np.empty(w*h*4,np.float32); im.pixels.foreach_get(a); return a.reshape(h,w,4)[::-1]
def frame(cam,objs,res,margin,zoom):
    """Points the camera at the socks: all of them with some air around, or (zoom) close to the ankle of the last one."""
    bpy.context.view_layer.update(); P=[]
    for o in objs:
        n=len(o.data.vertices); a=np.empty(n*3,np.float32); o.data.vertices.foreach_get("co",a); M=np.array(o.matrix_world); P.append(a.reshape(-1,3)@M[:3,:3].T+M[:3,3])
    P=np.vstack(P); lo,hi=P.min(0),P.max(0); c=(lo+hi)/2; size=max((hi[0]-lo[0])*res[1]/res[0],hi[1]-lo[1])*(1+margin); co=bpy.context.scene.camera
    if zoom: size*=zoom[0]; c=lo+(hi-lo)*np.array([zoom[1],zoom[2],0])
    co.location=(c[0]+(0 if zoom else .03),c[1]-(0 if zoom else .03),10); cam.ortho_scale=size
def shoot(name,s,cam,objs,out,samples):
    """Two passes: the light on white yarn with its shadow, and the map of the cloth."""
    pm=bpy.data.meshes.new("p"); pm.from_pydata([(-20,-20,0),(20,-20,0),(20,20,0),(-20,20,0)],[],[(0,1,2,3)]); po=bpy.data.objects.new("p",pm); s.collection.objects.link(po); po.is_shadow_catcher=True
    g=bpy.data.materials.new("g"); g.use_nodes=True; pm.materials.append(g); t=time.time(); f=f"{out}/{os.getpid()}"
    s.cycles.samples=samples; s.render.filepath=os.path.abspath(f+"-l.exr"); bpy.ops.render.render(write_still=True)
    po.hide_render=True; s.cycles.samples=1; s.cycles.use_denoising=False; s.cycles.pixel_filter_type="BOX"; s.cycles.filter_width=0.01
    for o in objs: tr=o.data.materials[0].node_tree; tr.links.new(tr.nodes[o["_e"]].outputs[0],tr.nodes[o["_o"]].inputs[0])
    s.render.filepath=os.path.abspath(f+"-m.exr"); bpy.ops.render.render(write_still=True)
    np.savez_compressed(f"{out}/{name}.npz",light=read(f+"-l.exr").astype(np.float16),map=read(f+"-m.exr").astype(np.float32)); os.remove(f+"-l.exr"); os.remove(f+"-m.exr")
    print(name,"%.0fs"%(time.time()-t),flush=True)
PAIR={ # where the two socks of a pair lie, in hundredths of the drawing space: the one below, the one on top
 "crew":[(0,0,-9),(.62,-.42,4)],"ankle":[(0,0,-9),(.60,-.62,4)],"no-show":[(0,0,-10),(.42,-.86,3)],"mid-long":[(0,0,-8),(.62,-.38,3)],"knee-high":[(0,0,-7),(.66,-.34,3)]}
def key(x): return "-".join([x["cut"],x["relief"]]+[k for k in ("fluffy","toes") if x[k]]+([x["add"]] if x["add"] else []))
def pair(x,out,views=(1,2),res=(800,1000),samples=20):
    s,cam=scene(res,samples); objs=[]
    for i,((px,py,rt),z) in enumerate(zip(PAIR[x["cut"]],(0,.10 if not x["fluffy"] else .13))): objs+=add(s,x["cut"],x["relief"],1+i,i+1,(px,py,z),rt,1,x["fluffy"],x["toes"],x["add"])
    objs0=list(objs)
    for v in views:
        if v!=views[0]: return pair(x,out,(v,),res,samples)
        frame(cam,objs,res,.24,None if v==1 else ((.56,.55,.64) if x["cut"]!="no-show" else (.45,.64,.36))); shoot(f"{key(x)}@{v}",s,cam,objs0,out,samples)
        if len(views)>1: return pair(x,out,views[1:],res,samples)
def hang(x,out,res=(520,980),samples=20):
    """One sock hanging by its cuff, every kind at the same scale with the cuff at the same height, for the wall of socks."""
    s,cam=scene(res,samples); objs=add(s,x["cut"],x["relief"],3,1,(0,0,.05),-5,1,x["fluffy"],x["toes"],x["add"]); bpy.context.view_layer.update()
    P=np.vstack([np.array([o.matrix_world@v.co for v in o.data.vertices])[:,:2] for o in objs]); lo,hi=P.min(0),P.max(0)
    cam.ortho_scale=5.3; s.camera.location=((lo[0]+hi[0])/2+.06,hi[1]+.14-2.65,10); shoot(f"{key(x)}@3",s,cam,objs,out,samples)
LARGE=dict(res=(1440,1800),samples=9)   # for the product page: more pixels, and the denoiser does with fewer samples
if __name__=="__main__":
    large=LARGE if "--large" in sys.argv else {}; sys.argv=[a for a in sys.argv if a!="--large"]   # large: the two product views only, into a folder of their own
    jobs,out=json.load(open(sys.argv[1])),sys.argv[2]; part,parts=(int(v) for v in sys.argv[3].split("/")); os.makedirs(out,exist_ok=True)
    only=sys.argv[4].split(",") if len(sys.argv)>4 else None
    kinds={key(j["socks"][0]):j["socks"][0] for j in jobs if not j["box"]}
    for i,(k,x) in enumerate(sorted(kinds.items())):
        if not large and i%parts==part and not os.path.exists(f"{out}/{k}@3.npz") and (not only or k in only): hang(x,out)
        todo=[v for v in (1,2) if not os.path.exists(f"{out}/{k}@{v}.npz")]
        if i%parts==part and todo and (not only or k in only): pair(x,out,tuple(todo),**large)
