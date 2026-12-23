// Взрыв и дым: объёмные клубы, искры, комья земли.
import * as T from 'three';
const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), N = 340, M = 520, C = 190;
export class Fx {
  constructor(scene, height, texA, texB) {
    this.scene = new T.Scene(); this.H = height; this.p = []; this.s = []; this.c = []; this.wind = new T.Vector3(1.1, 0, -.35);
    const quad = n => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; const at = (k, d) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * d), d); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a.array; }; return [g, at]; };
    this.u = { tA: { value: texA }, tB: { value: texB }, tD: { value: null }, res: { value: new T.Vector2 }, nf: { value: new T.Vector2 }, sunV: { value: new T.Vector3 }, sunC: { value: new T.Vector3(2.5, 1.35, .68) }, amb: { value: new T.Vector3(.2, .2, .25) }, flP: { value: new T.Vector3 }, flI: { value: 0 } };
    const soft = `uniform sampler2D tD;uniform vec2 res,nf;float gap(float z,float w){float d=texture2D(tD,gl_FragCoord.xy/res).r;d=nf.x*nf.y/(nf.y-d*(nf.y-nf.x));return clamp((d-z)/w,0.,1.);}`;
    { const [g, at] = quad(N); this.g = g; this.a1 = at('i1', 4); this.a2 = at('i2', 4); this.a3 = at('i3', 4);
      const m = new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: `attribute vec4 i1,i2,i3;varying vec2 q;varying vec4 a,c;varying vec3 p;varying float sz;void main(){a=i2;c=i3;sz=i1.w;vec4 v=viewMatrix*vec4(i1.xyz,1.);float s=sin(i2.x),k=cos(i2.x);q=position.xy;v.xy+=mat2(k,s,-s,k)*position.xy*i1.w;p=v.xyz;gl_Position=projectionMatrix*v;}`,
        fragmentShader: soft + /* glsl */`uniform sampler2D tA,tB;uniform vec3 sunV,sunC,amb,flP;uniform float flI;varying vec2 q;varying vec4 a,c;varying vec3 p;varying float sz;
void main(){vec2 f=vec2(mod(a.y,4.),floor(a.y/4.)),t=(f+vec2(q.x*.5+.5,.5-q.y*.5)*.985+.0075)/4.;t.y=1.-t.y;vec3 A=texture2D(tA,t).rgb,B=texture2D(tB,t).rgb;
 float er=c.w,al=smoothstep(er,er+.45,B.b)*a.z*gap(-p.z,sz*.55);if(al<.003)discard;
 float s=sin(-a.x),k=cos(a.x);mat2 m=mat2(k,s,-s,k);
 vec3 L=sunV;L.xy=m*L.xy;float fr=(A.r+A.g+A.b+B.r)*.25;
 float l=A.r*max(L.x,0.)+A.g*max(-L.x,0.)+A.b*max(L.y,0.)+B.r*max(-L.y,0.)+B.g*max(-L.z,0.)*1.1+fr*max(L.z,0.);
 vec3 F=flP-p;float fd=length(F);F/=fd;F.xy=m*F.xy;float fl=(A.r*max(F.x,0.)+A.g*max(-F.x,0.)+A.b*max(F.y,0.)+B.r*max(-F.y,0.)+B.g*max(-F.z,0.)+fr*max(F.z,0.))*flI/(3.+fd*fd);
 vec3 o=c.rgb*(sunC*l*l*1.25+amb*(.35+A.b)+vec3(1.,.5,.18)*fl);
 float h=a.w*(1.5-fr*1.25)*smoothstep(.15,.8,B.b);h=max(h,a.w*a.w*.55*smoothstep(.3,.95,B.b));
 o+=vec3(9.,2.9,.55)*pow(h,2.2)+vec3(7.,5.,2.6)*pow(max(h-.72,0.),1.5)*2.6;gl_FragColor=vec4(o*al,al);}` });
      this.puffs = new T.Mesh(g, m); this.puffs.frustumCulled = false; this.scene.add(this.puffs); }
    { const [g, at] = quad(M); this.gs = g; this.b1 = at('i1', 4); this.b2 = at('i2', 4); this.b3 = at('i3', 4);
      const m = new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: `attribute vec4 i1,i2,i3;varying vec4 c;varying vec2 q;varying float z;void main(){c=i3;q=position.xy;vec4 v=viewMatrix*vec4(i1.xyz,1.);vec3 d=(viewMatrix*vec4(i2.xyz,0.)).xyz;float l=length(d.xy);vec2 x=l>1e-4?d.xy/l:vec2(1.,0.);v.xy+=x*position.x*(i1.w+l*i2.w)+vec2(-x.y,x.x)*position.y*i1.w;z=-v.z;gl_Position=projectionMatrix*v;}`,
        fragmentShader: soft + `varying vec4 c;varying vec2 q;varying float z;void main(){float k=smoothstep(1.,.2,length(q))*step(.01,gap(z,.05));gl_FragColor=vec4(c.rgb*k,c.a*k);}` });
      const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; this.scene.add(o); }
    { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .8 + .3 * Math.sin(x * 7 + y * 5) * Math.cos(z * 6 + x * 3); p.setXYZ(i, x * k, y * k * .8, z * k); } g.computeVertexNormals();
      this.ch = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0x3a281b, roughness: .8 }), C); this.ch.castShadow = this.ch.receiveShadow = true; this.ch.frustumCulled = false; this.ch.count = 0; scene.add(this.ch); }
    this.light = new T.PointLight(0xff8a3c, 0, 40, 1.75); scene.add(this.light); this.t = 99; this.shake = 0; this.src = null; this.k = 0; this.o = new T.Object3D();
  }
  puff(o) { if (this.p.length < N) this.p.push({ a: 0, r: R(6.28), w: R(-.4, .4), f: Math.floor(R(16)), heat: 0, cool: 3, op: .9, drag: 1.5, up: 0, gr: 1, e0: .0, c: [.2, .15, .11], ...o }); }
  boom(x, y, z) {
    this.t = 0; this.shake = 1; this.at = new T.Vector3(x, y, z); this.light.position.set(x, y + 1.7, z); const V = (a, e, s) => [Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s];
    for (let i = 0; i < 24; i++) { const v = V(R(6.28), R(.1, 1.5), R(5, 15)); this.puff({ x: x + v[0] * .03, y: y + .5, z: z + v[2] * .03, v, s: R(.5, 1.1), gr: R(2.6, 4), life: R(1, 2.3), heat: R(1.1, 1.55), cool: R(.9, 1.7), drag: 4.6, up: 2.6, c: [.07, .058, .05] }); }
    for (let i = 0; i < 46; i++) { const k = i / 46, v = V(R(6.28), R(1.05, 1.5), R(9, 27) * (.45 + k * .55)); this.puff({ x: x + v[0] * .06, y: y + .2, z: z + v[2] * .06, v, s: R(.35, .7), gr: R(1.1, 2.3), life: R(1.7, 3.6), heat: i % 4 ? 0 : .7, cool: 4, drag: 1.9, up: -3.8, op: .97, c: [.085, .058, .039] }); }
    for (let i = 0; i < 40; i++) { const v = V(i / 40 * 6.283 + R(.12), R(.02, .16), R(9, 17)); this.puff({ x: x + v[0] * .05, y: y + .45, z: z + v[2] * .05, v, s: R(.4, .8), gr: R(1.1, 2), life: R(1.4, 2.8), drag: 3.3, up: .2, op: .5, c: [.15, .108, .072], hug: 1 }); }
    for (let i = 0; i < 26; i++) { const v = V(R(6.28), R(.7, 1.5), R(2, 7)); this.puff({ x: x + R(-.8, .8), y: y + R(.4, 1.6), z: z + R(-.8, .8), v, s: R(.9, 1.5), gr: R(1.1, 1.7), life: R(4.5, 9), heat: R(.4, 1), cool: 1.0, drag: 1.7, up: 1.5, op: .84, c: [.05, .042, .037], wind: 1 }); }
    for (let i = 0; i < 150; i++) { const v = V(R(6.28), R(.15, 1.45), R(8, 30)); this.s.push({ x, y: y + .4, z, v, a: 0, life: R(.4, 1.5), w: R(.018, .045), hot: 1, l: .028 }); }
    for (let i = 0; i < 260; i++) { const v = V(R(6.28), R(.5, 1.5), R(5, 21)); this.s.push({ x: x + v[0] * .05, y: y + .3, z: z + v[2] * .05, v, a: 0, life: R(1, 2.8), w: R(.02, .07), hot: 0, l: .012 }); }
    this.c = this.c.slice(-60); for (let i = 0; i < 125; i++) { const v = V(R(6.28), R(.45, 1.45), R(5, 17)); this.c.push({ x: x + v[0] * .06, y: y + .4, z: z + v[2] * .06, v, s: .05 + Math.pow(R(), 3) * .3, q: new T.Euler(R(6), R(6), R(6)), w: [R(-9, 9), R(-9, 9), R(-9, 9)], a: 0, life: R(9, 13) }); }
    this.src = { x, y, z, t: 14 };
  }
  step(dt, cam) {
    this.t += dt; const t = this.t, W = this.wind, H = this.H; this.shake = Math.max(0, this.shake - dt * 1.7); this.light.intensity = t < 2 ? 3000 * Math.exp(-t * 7.5) + 420 * Math.exp(-t * 2.2) : 0; if (t < 2) this.light.position.y = this.at.y + 1.7 + t * 2;
    if (this.src) { this.src.t -= dt; this.k += dt * 5; while (this.k > 1) { this.k--; const s = this.src, f = Math.min(1, s.t / 7); if (s.t > 0) this.puff({ x: s.x + R(-.5, .5), y: s.y + .3, z: s.z + R(-.5, .5), v: [0, 1.4, 0], s: .35, gr: R(.45, .7), life: R(4, 6), heat: R() < .3 ? .5 : 0, cool: 2.5, drag: .3, up: .5, op: .42 * f, c: [.06, .052, .048], wind: 1 }); } if (this.src.t < 0) this.src = null; }
    const P = this.p = this.p.filter(p => (p.a += dt) < p.life); for (const p of P) { const k = Math.exp(-p.drag * dt), v = p.v; v[0] *= k; v[1] = v[1] * k + p.up * dt; v[2] *= k; const w = p.wind ? Math.min(1, p.a * .5) : .25; p.x += (v[0] + W.x * w) * dt; p.y += v[1] * dt; p.z += (v[2] + W.z * w) * dt; p.r += p.w * dt * Math.exp(-p.a); p.sz = p.s + p.gr * (1 - Math.exp(-p.a * 2.6)) + p.gr * .16 * p.a; const g = H(p.x, p.z) + p.sz * (p.hug ? .32 : .2); if (p.y < g) { p.y = g; v[1] = Math.max(0, v[1]); } }
    const e = cam.position; for (const p of P) p.d = (p.x - e.x) ** 2 + (p.y - e.y) ** 2 + (p.z - e.z) ** 2; P.sort((a, b) => b.d - a.d);
    P.forEach((p, i) => { const k = p.a / p.life, h = p.heat * Math.exp(-p.a * p.cool); this.a1.set([p.x, p.y, p.z, p.sz], i * 4); this.a2.set([p.r, p.f, p.op * Math.min(1, p.a * 18) * (1 - k * k * k), h], i * 4); this.a3.set([...p.c, k * .52], i * 4); }); this.g.instanceCount = P.length; for (const n of ['i1', 'i2', 'i3']) this.g.attributes[n].needsUpdate = true;
    const S = this.s = this.s.filter(p => (p.a += dt) < p.life).slice(-M); S.forEach((p, i) => { const v = p.v, k = Math.exp(-(p.hot ? 1.5 : .7) * dt); v[0] *= k; v[2] *= k; v[1] = v[1] * k - 10 * dt; p.x += v[0] * dt; p.y += v[1] * dt; p.z += v[2] * dt; const g = H(p.x, p.z) + .03; if (p.y < g) { p.y = g; if (p.hot) { v[1] = Math.abs(v[1]) * .3; v[0] *= .5; v[2] *= .5; } else p.a = p.life; }
      const f = 1 - p.a / p.life; this.b1.set([p.x, p.y, p.z, p.w], i * 4); this.b2.set([...v, p.l], i * 4); this.b3.set(p.hot ? [14 * f, 5 * f * f, 1.1 * f * f, 0] : [.05, .033, .021, .9], i * 4); }); this.gs.instanceCount = S.length; for (const n of ['i1', 'i2', 'i3']) this.gs.attributes[n].needsUpdate = true;
    this.c = this.c.filter(c => (c.a += dt) < c.life); const o = this.o; this.c.forEach((c, i) => { if (!c.z0) { const v = c.v; v[1] -= 10 * dt; c.x += v[0] * dt; c.y += v[1] * dt; c.z += v[2] * dt; c.q.x += c.w[0] * dt; c.q.y += c.w[1] * dt; c.q.z += c.w[2] * dt; const g = H(c.x, c.z) + c.s * .35; if (c.y < g) { c.y = g; if (Math.hypot(...v) < 2.2) c.z0 = 1; v[1] = Math.abs(v[1]) * .24; v[0] *= .42; v[2] *= .42; c.w = c.w.map(x => x * .4); } } o.position.set(c.x, c.y, c.z); o.rotation.copy(c.q); o.scale.setScalar(c.s * Math.min(1, (c.life - c.a) * .8)); o.updateMatrix(); this.ch.setMatrixAt(i, o.matrix); }); this.ch.count = Math.min(C, this.c.length); this.ch.instanceMatrix.needsUpdate = true;
  }
  uniforms(cam, sun, w, h, depth) { const u = this.u; u.tD.value = depth; u.res.value.set(w, h); u.nf.value.set(cam.near, cam.far); u.sunV.value.copy(sun).transformDirection(cam.matrixWorldInverse); u.flP.value.copy(this.light.position).applyMatrix4(cam.matrixWorldInverse); u.flI.value = this.light.intensity * .013; }
}
