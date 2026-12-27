import { sockCloth, type SockSpec } from "../../brand/sockDrawing";

/**
 * Knits a design onto the rendered sock, on the graphics card. scripts/render3d has photographed one undyed pair per
 * cut: <cut>.webp is the light on white yarn, <cut>-map.webp says which stitch of the cloth every pixel shows. Colouring
 * the sock is then one look-up per pixel, so a new pattern can run down the sock row by row while you watch.
 */
export const KNIT_W = 800, KNIT_H = 1000;
const TOP: Record<SockSpec["cut"], number> = { "no-show": 230, ankle: 138, crew: 56, "mid-long": -4, "knee-high": -126 };
const heightOf = (cut: SockSpec["cut"]) => 326 - TOP[cut];

const VERTEX = "attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const FRAGMENT = `precision highp float;varying vec2 v;uniform sampler2D light,map,was,now;uniform float height,row,bare;
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){
  vec4 l=texture2D(light,v);vec3 m=texture2D(map,v).rgb;
  if(m.b<.2){gl_FragColor=vec4(l.rgb*l.a,l.a);return;}
  vec2 at=vec2(m.r*255.,m.g*510.);vec2 uv=vec2(at.x/256.,at.y/height);
  float d=at.y+at.x*.32-row;
  vec3 old=mix(lin(texture2D(was,uv).rgb),vec3(.8),bare);
  vec3 c=d<0.?lin(texture2D(now,uv).rgb):old;
  c=mix(c,vec3(1.),.75*smoothstep(7.,0.,abs(d)));
  if(m.b<.5)c*=.5;
  gl_FragColor=vec4(srgb(clamp((c*.95+.012)*lin(l.rgb)/.8,0.,1.))*l.a,l.a);
}`;

const picture = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const kept = new Map<string, Promise<HTMLImageElement>>();
const once = (src: string) => { let p = kept.get(src); if (!p) { p = picture(src); p.catch(() => kept.delete(src)); kept.set(src, p); } return p; };

/** The pattern's cloth as a flat picture. */
async function clothPicture(spec: SockSpec): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(new Blob([sockCloth(spec, "m")], { type: "image/svg+xml" }));
  try {
    const img = await picture(url);
    const c = document.createElement("canvas");
    c.width = 1024; c.height = heightOf(spec.cut) * 4;
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

export interface Knitter { show(spec: SockSpec, animate: boolean): Promise<void>; stop(): void }

/** Null when the browser has no WebGL; the page then shows the drawn sock instead. */
export function knitter(canvas: HTMLCanvasElement): Knitter | null {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);

  const texture = (unit: number, filter: number) => {
    const t = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
    return t;
  };
  const light = texture(0, gl.LINEAR), map = texture(1, gl.NEAREST), cloths = [texture(2, gl.LINEAR), texture(3, gl.LINEAR)];
  const fill = (unit: number, t: WebGLTexture, src: TexImageSource) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); };
  const u = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(u("light"), 0); gl.uniform1i(u("map"), 1);
  const uWas = u("was"), uNow = u("now"), uHeight = u("height"), uRow = u("row"), uBare = u("bare");

  let turn = 0, frame = 0, side = 0, cut: SockSpec["cut"] | null = null, stopped = false;
  return {
    async show(spec, animate) {
      const mine = ++turn;
      const [l, m, cloth] = await Promise.all([once(`/media/make/${spec.cut}.webp`), once(`/media/make/${spec.cut}-map.webp`), clothPicture(spec)]);
      if (mine !== turn || stopped) return;
      cancelAnimationFrame(frame);
      const fresh = cut !== spec.cut;       // another height starts again from undyed yarn
      if (fresh) { fill(0, light, l); fill(1, map, m); cut = spec.cut; }
      side = 1 - side;
      fill(2 + side, cloths[side], cloth);
      gl.uniform1i(uNow, 2 + side); gl.uniform1i(uWas, 3 - side); gl.uniform1f(uBare, fresh ? 1 : 0);
      gl.uniform1f(uHeight, heightOf(spec.cut));
      const end = heightOf(spec.cut) + 100, begin = performance.now(), time = animate ? 700 + end * 1.6 : 0;
      const draw = (at: number) => {
        const k = time ? Math.min(1, (at - begin) / time) : 1;
        gl.uniform1f(uRow, k * (2 - k) * end);      // quick at the cuff, slower at the toe
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (k < 1) frame = requestAnimationFrame(draw);
      };
      if (time) frame = requestAnimationFrame(draw); else draw(begin);
    },
    stop() { stopped = true; cancelAnimationFrame(frame); },
  };
}
