// Картинка после рендера: дымка, малая глубина резкости как у макросъёмки, свечение, цвет.
import * as T from 'three';
const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fragmentShader, uniforms, defines = {}) => new T.ShaderMaterial({ vertexShader: V, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
const U = v => ({ value: v });
export const HAZE = /* glsl */`
vec3 skyColor(vec3 d,vec3 s){float a=max(dot(normalize(vec3(d.x,d.y*.6,d.z)),normalize(vec3(s.x,s.y*.6,s.z))),0.);float h=clamp(d.y*1.6,0.,1.);
 vec3 c=mix(vec3(.30,.205,.155),vec3(.085,.105,.15),pow(h,.6));c+=vec3(1.,.42,.13)*(pow(a,5.)*.55+pow(a,40.)*1.1)*(1.-h*.5);return c;}`;
export class Post {
  constructor(ren) {
    this.r = ren; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new T.Scene(); this.s.add(this.q);
    this.mix = pass(HAZE + /* glsl */`
varying vec2 u;uniform sampler2D tC,tD,tF;uniform mat4 iP,iV;uniform vec3 eye,sun;uniform float d0,flash;
void main(){float z=texture2D(tD,u).r;vec4 p=iP*vec4(u*2.-1.,z*2.-1.,1.);p/=p.w;float d=length(p.xyz);vec3 w=(iV*vec4(p.xyz,1.)).xyz,v=normalize((iV*vec4(p.xyz,0.)).xyz);
 vec3 c=min(texture2D(tC,u).rgb,vec3(7.)),h=skyColor(v,sun);
 float e=max(0.,d-d0*.85)/max(d0,34.),k=1.-exp(-e*e*.75*exp(-max(w.y,0.)*.07));k=max(k,smoothstep(70.,190.,length(w.xz)));
 c=mix(c,h*(1.+flash*.25),z>=1.?1.:k);
 vec4 f=texture2D(tF,u);c=c*(1.-f.a)+f.rgb;gl_FragColor=vec4(c,1.);}`, { tC: U(), tD: U(), tF: U(), iP: U(new T.Matrix4), iV: U(new T.Matrix4), eye: U(new T.Vector3), sun: U(new T.Vector3), d0: U(40), flash: U(0) });
    this.dof = pass(/* glsl */`
varying vec2 u;uniform sampler2D tC,tD;uniform vec2 px;uniform float near,far,focus,amt,maxr;
float lin(vec2 q){float z=texture2D(tD,q).r;return near*far/(far-z*(far-near));}
float coc(float d){float s=(d-focus)/d;return clamp((abs(s)-.12)*amt,0.,1.)*maxr;}
void main(){float d=lin(u),c=coc(d);vec3 a=texture2D(tC,u).rgb;float n=1.;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)*6.283;
 for(int i=1;i<=TAPS;i++){float r=sqrt(float(i)/float(TAPS))*maxr,t=float(i)*2.39996+j*.35;vec2 q=u+vec2(cos(t),sin(t))*r*px;float e=lin(q),k=coc(e);if(e>d)k=min(k,c*1.6);
  float w=smoothstep(r-1.,r+1.,k);vec3 s=texture2D(tC,q).rgb;w*=1.+min(dot(s,vec3(.3)),4.)*.35;a+=s*w;n+=w;}
 gl_FragColor=vec4(a/n,1.);}`, { tC: U(), tD: U(), px: U(new T.Vector2), near: U(1), far: U(100), focus: U(40), amt: U(1.7), maxr: U(9) }, { TAPS: 36 });
    this.down = pass(`varying vec2 u;uniform sampler2D tC;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec3 s=min(texture2D(tC,u+vec2(x,y)*px).rgb,vec3(30.));float l=max(s.r,max(s.g,s.b));c+=s*(th>0.?max(0.,l-th)/max(l,1e-4):1.)*(x==0&&y==0?.25:(x==0||y==0?.125:.0625));}gl_FragColor=vec4(c,1.);}`, { tC: U(), px: U(new T.Vector2), th: U(0) });
    this.up = pass(`varying vec2 u;uniform sampler2D tC,tB;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(tC,u+vec2(x,y)*px).rgb*(x==0&&y==0?.25:(x==0||y==0?.125:.0625));gl_FragColor=vec4(texture2D(tB,u).rgb+c*k,1.);}`, { tC: U(), tB: U(), px: U(new T.Vector2), k: U(1) });
    this.out = pass(/* glsl */`
varying vec2 u;uniform sampler2D tC,tB;uniform float t,asp,expo;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 q=u-.5;vec3 c=texture2D(tC,u).rgb+texture2D(tB,u).rgb*.13;c*=expo*(1.-dot(q*vec2(1.,.85),q)*1.05);
 c=aces(c);float l=dot(c,vec3(.25,.65,.1));c=mix(vec3(l),c,1.08);c+=mix(vec3(-.008,.002,.018),vec3(.016,.003,-.014),smoothstep(.05,.6,l));
 c=pow(max(c,0.),vec3(1./2.2));float g=fract(sin(dot(gl_FragCoord.xy+t*61.,vec2(12.9898,78.233)))*43758.5453)-.5;c+=g*.022;gl_FragColor=vec4(c,1.);}`, { tC: U(), tB: U(), t: U(0), asp: U(1), expo: U(1.32) });
  }
  size(w, h, q) {
    this.main?.dispose(); this.all?.forEach(x => x.dispose()); this.w = w; this.h = h; this.level = q;
    const rt = (a, b, o = {}) => new T.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: T.HalfFloatType, depthBuffer: false, ...o });
    this.main = rt(w, h, { depthBuffer: true, samples: [0, 2, 4][q] }); this.main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
    this.fx = rt(w / (q > 1 ? 1.5 : 2), h / (q > 1 ? 1.5 : 2)); this.a = rt(w, h); this.b = rt(w, h); this.d = []; this.up_ = [];
    for (let i = 1; i <= (q ? 6 : 5); i++) { this.d.push(rt(w >> i, h >> i)); this.up_.push(rt(w >> i, h >> i)); }
    this.all = [this.fx, this.a, this.b, ...this.d, ...this.up_]; const n = [0, 22, 40][q]; if (n) { this.dof.defines.TAPS = n; this.dof.needsUpdate = true; } this.dof.uniforms.maxr.value = h * .008;
  }
  run(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.s, this.cam); }
  finish(cam, focus, sun, flash, t) {
    let u = this.mix.uniforms; u.tC.value = this.main.texture; u.tD.value = this.main.depthTexture; u.tF.value = this.fx.texture; u.iP.value.copy(cam.projectionMatrixInverse); u.iV.value.copy(cam.matrixWorld); u.sun.value.copy(sun); u.d0.value = focus; u.flash.value = flash; this.run(this.mix, this.a);
    let src = this.a; if (this.level) { u = this.dof.uniforms; u.tC.value = src.texture; u.tD.value = this.main.depthTexture; u.px.value.set(1 / this.w, 1 / this.h); u.near.value = cam.near; u.far.value = cam.far; u.focus.value = focus; this.run(this.dof, this.b); src = this.b; }
    let p = src; u = this.down.uniforms; this.d.forEach((r, i) => { u.tC.value = p.texture; u.px.value.set(1 / p.width, 1 / p.height); u.th.value = i ? 0 : .75; this.run(this.down, r); p = r; });
    u = this.up.uniforms; for (let i = this.d.length - 2; i >= 0; i--) { u.tC.value = p.texture; u.tB.value = this.d[i].texture; u.px.value.set(1 / p.width, 1 / p.height); this.run(this.up, this.up_[i]); p = this.up_[i]; }
    u = this.out.uniforms; u.tC.value = src.texture; u.tB.value = p.texture; u.t.value = t % 10; this.run(this.out, null);
  }
}
