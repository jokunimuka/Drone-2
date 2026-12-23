// Кусок поля боя как настольная миниатюра. Модели: Blender. Фото фактур: ambientCG (CC0), небо: Poly Haven (CC0).
import * as T from 'three';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import { EXRLoader } from './lib/loaders/EXRLoader.js';
import { MapControls } from './lib/controls/MapControls.js';
import { W, D, NX, NZ, data, TRENCH } from './height.js';
import sky from './sky.js';
import { Post, HAZE } from './post.js';
import { Fx } from './fx.js';

const $ = id => document.getElementById(id), canvas = $('c'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let done = 0; const tick = p => { done++; $('pr').style.width = Math.min(100, done / 19 * 100) + '%'; return p; };
const fail = e => { $('msg').textContent = 'Не получилось открыть сцену: ' + (e?.message || e); console.error(e); };
const ren = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.toneMapping = T.NoToneMapping; ren.outputColorSpace = T.LinearSRGBColorSpace; ren.info.autoReset = false;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 260), SUN = new T.Vector3(-.74, .40, -.48).normalize(), WL = -.74, HIT = [8.6, -3.2];

// Высоты
const hb = Uint8Array.from(atob(data), c => c.charCodeAt(0)), hu = new Uint16Array(hb.buffer), hs = Float32Array.from(hu, v => v / 65535 * 8 - 4);
const height = (x, z) => { const a = Math.min(Math.max((x + W / 2) / W * (NX - 1), 0), NX - 1.001), b = Math.min(Math.max((z + D / 2) / D * (NZ - 1), 0), NZ - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j; return (hs[j * NX + i] * (1 - u) + hs[j * NX + i + 1] * u) * (1 - v) + (hs[(j + 1) * NX + i] * (1 - u) + hs[(j + 1) * NX + i + 1] * u) * v; };
const ground = (x, z) => Math.abs(x) < W / 2 && Math.abs(z) < D / 2 ? height(x, z) : -3.9;

const tl = new T.TextureLoader(), tex = async (n, srgb, rep = true) => { const t = tick(await tl.loadAsync('tex/' + n)); if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
const gl = new GLTFLoader(), glb = async n => tick(await gl.loadAsync(n));

// Небо читаем из строки напрямую, без сетевого запроса
const readSky = () => { const d = new EXRLoader().parse(Uint8Array.from(atob(sky.split(',')[1]), c => c.charCodeAt(0)).buffer), t = new T.DataTexture(d.data, d.width, d.height, d.format, d.type); t.colorSpace = d.colorSpace; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };

async function start() {
  const [lc, ln, lm, gc, gn, grc, wc, wn, fc, fn, tc, sa, sb, stat, drone, exr] = await Promise.all([tex('land-color.jpg', 1, 0), tex('land-normal.jpg', 0, 0), tex('land-mask.png', 0, 0), tex('ground-color.jpg', 1), tex('ground-normal.jpg'), tex('grass-color.jpg', 1), tex('wood-color.jpg', 1), tex('wood-normal.jpg'), tex('fabric-color.jpg', 1), tex('fabric-normal.jpg'), tex('floor-color.jpg', 1), tex('smoke-a.png', 0, 0), tex('smoke-b.png', 0, 0), glb('static.glb'), glb('drone.glb'), readSky()]);
  for (const t of [sa, sb]) t.generateMipmaps = true;
  exr.mapping = T.EquirectangularReflectionMapping; const pm = new T.PMREMGenerator(ren); scene.environment = pm.fromEquirectangular(exr).texture; scene.environmentIntensity = .42; scene.environmentRotation.y = 1.2; pm.dispose(); exr.dispose();

  const sun = new T.DirectionalLight(0xffba86, 5.4); sun.castShadow = true; sun.position.copy(SUN).multiplyScalar(60); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 2.2; Object.assign(sun.shadow.camera, { left: -37, right: 37, top: 21, bottom: -21, near: 15, far: 105 }); scene.add(sun, sun.target);
  scene.add(new T.HemisphereLight(0x8296c4, 0x4a3524, .55)); const fill = new T.DirectionalLight(0x9db2e6, .85); fill.position.set(10, 16, 30); scene.add(fill); const lamp = new T.PointLight(0xff9440, 9, 7, 1.6); lamp.position.set(-5.27, -.6, 7.25); scene.add(lamp);

  // Земля
  const uni = { uM: { value: lm }, uG: { value: gc }, uGn: { value: gn }, uGr: { value: grc }, uN: { value: ln }, uS: { value: new T.Vector4(HIT[0], 0, HIT[1], 0) }, uT: { value: 0 } };
  const land = new T.MeshStandardMaterial({ map: lc, roughness: 1 });
  land.onBeforeCompile = s => { Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D uM,uG,uGn,uGr,uN;uniform vec4 uS;uniform float uT;vec3 mk;float wetK,dl,sc;')
      .replace('#include <map_fragment>', `#include <map_fragment>
mk=texture2D(uM,vMapUv).rgb;vec2 q=vW.xz;vec2 q2=mat2(.8,.6,-.6,.8)*q;
dl=dot(texture2D(uG,q*.42).rgb,vec3(.33))/.17;float d2=dot(texture2D(uG,q2*.15).rgb,vec3(.33))/.17;
vec3 gt=texture2D(uGr,q*.55).rgb;float gsl=dot(gt,vec3(.33))/.075;
diffuseColor.rgb*=mix(clamp(mix(1.,dl,.75)*mix(1.,d2,.5),.3,1.9),clamp(gsl,.35,1.8),mk.b*.85);
diffuseColor.rgb*=vec3(.84,.95,.92);wetK=smoothstep(.12,.8,mk.g+(dl-1.)*-.22);diffuseColor.rgb*=mix(1.,.36,wetK);
float sd=length(q-uS.xz);sc=uS.w*(1.-smoothstep(1.2,4.6,sd+(dl-1.)*1.3));diffuseColor.rgb*=1.-sc*.8;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.27,wetK*clamp(1.35-dl*.35,0.,1.));')
      .replace('#include <normal_fragment_maps>', `vec3 wn=texture2D(uN,vMapUv).xyz*2.-1.;vec2 n1=texture2D(uGn,vW.xz*.42).xy*2.-1.,n2=texture2D(uGn,(mat2(.8,.6,-.6,.8)*vW.xz)*1.35).xy*2.-1.;
wn.xz+=(n1*vec2(1.,-1.)*.85+n2*.5)*(1.-wetK*.45);normal=normalize((viewMatrix*vec4(normalize(wn),0.)).xyz);`)
      .replace('#include <aomap_fragment>', `float ao=mk.r*mk.r*.3+mk.r*.7;reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao*ao;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=vec3(3.,.55,.06)*max(0.,sc-.35)*smoothstep(1.25,1.9,dl+.25*sin(uT*2.+q.x*9.+q.y*7.))*uS.y;`); };
  const pg = new T.PlaneGeometry(W, D, NX - 1, NZ - 1).rotateX(-Math.PI / 2); for (let i = 0; i < hs.length; i++) pg.attributes.position.setY(i, hs[i]); pg.computeVertexNormals();
  const ground3 = new T.Mesh(pg, land); ground3.receiveShadow = ground3.castShadow = true; scene.add(ground3);
  { // Срез земли по краям
    const P = [], C = [], U = [], I = [], bands = [[.0, .17, .115, .07], [.35, .2, .13, .08], [.55, .33, .225, .13], [1.3, .29, .19, .11], [1.7, .42, .31, .19], [2.6, .34, .245, .15], [4.4, .24, .175, .12]];
    const side = (x0, z0, x1, z1) => { const n = 240, m = 26; for (let i = 0; i <= n; i++) { const k = i / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, h = height(x, z); for (let j = 0; j <= m; j++) { const y = h + (-3.3 - h) * j / m, d = Math.max(0, .25 - y + .22 * Math.sin(k * 23 + x0) + .1 * Math.sin(k * 71)), b = bands.findIndex(q => q[0] > d), q = bands[(b < 0 ? bands.length : b) - 1] || bands[0], s = .85 + .25 * Math.sin(i * 12.9 + j * 78.2); P.push(x, y, z); U.push((x + z) * .3, y * .3); C.push(q[1] * s * 3.4, q[2] * s * 2.5, q[3] * s * 3.1); if (i < n && j < m) { const a = P.length / 3 - 1, e = a + m + 1; I.push(a, a + 1, e, e, a + 1, e + 1); } } } };
    const b = (x, z) => [x * W / 2, z * D / 2]; side(...b(-1, 1), ...b(1, 1)); let g; const mk = () => { g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); };
    side(...b(1, 1), ...b(1, -1)); side(...b(1, -1), ...b(-1, -1)); side(...b(-1, -1), ...b(-1, 1)); mk(); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: gc, normalMap: gn, normalScale: new T.Vector2(1.6, 1.6), vertexColors: true, roughness: .95, side: T.DoubleSide })); m.receiveShadow = true; scene.add(m); }
  const tt = tc.clone(); tt.repeat.set(9, 9); tt.needsUpdate = true; const table = new T.Mesh(new T.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: tt, color: 0x6b5140, roughness: .5 })); table.position.y = -3.95; table.receiveShadow = true; scene.add(table);

  // Модели
  const N2 = (a, b = a) => new T.Vector2(a, b), mats = {
    wood: { map: wc, normalMap: wn, normalScale: N2(1.4), color: 0xb49d86, roughness: .95 }, bag: { map: fc, normalMap: fn, normalScale: N2(1.5), color: 0xc9a673, roughness: .95 }, rust: { map: gc, color: 0x8a5a42, roughness: .55, metalness: .75 }, rock: { map: gc, normalMap: gn, color: 0xb09a84, roughness: .9 }, bark: { map: wc, normalMap: wn, normalScale: N2(3), color: 0x6a5c50, roughness: .92 }, paint: { map: gc, normalMap: fn, normalScale: N2(.4), color: 0x8d9468, roughness: .55 }, frame: { map: wc, normalMap: wn, normalScale: N2(.35), color: 0x4a2d1f, roughness: .36 }, rope: { color: 0x8a7450, roughness: 1 } };
  fc.colorSpace = T.SRGBColorSpace; stat.scene.traverse(o => { if (!o.isMesh) return; const k = o.material.name; if (mats[k]) o.material = new T.MeshStandardMaterial({ ...mats[k], vertexColors: true }); else { o.material.vertexColors = false; if (k === 'void') o.material = new T.MeshBasicMaterial({ color: 0x0a0604 }); if (k === 'lamp') { o.material.emissive.set(0xff7424); o.material.emissiveIntensity = 3.2; } } if (k === 'bag') o.material.color.multiplyScalar(2.3); if (k === 'rock' || k === 'rust' || k === 'paint') o.material.color.multiplyScalar(1.25); o.castShadow = o.receiveShadow = true; }); scene.add(stat.scene);

  // Дрон
  const dr = new T.Group(), props = []; drone.scene.scale.setScalar(1.1); dr.add(drone.scene); drone.scene.traverse(o => { if (o.name.startsWith('prop')) props.push(o); if (!o.isMesh) return; const m = o.material; m.vertexColors = false; o.castShadow = true; o.receiveShadow = true; m.envMapIntensity = 2.6; if (m.name === 'tape' || m.name === 'strap') { m.emissive.copy(m.color); m.emissiveIntensity = .12; } if (m.name === 'carbon') { m.normalMap = fn; m.normalScale = N2(.35); } });
  const dc = document.createElement('canvas'); dc.width = dc.height = 128; { const g = dc.getContext('2d'); for (let i = 0; i < 360; i += 2) { const k = Math.max(0, Math.cos(i * Math.PI / 60)) ** 3; g.fillStyle = `rgba(255,190,130,${.05 + .3 * k})`; g.beginPath(); g.moveTo(64, 64); g.arc(64, 64, 62, i * Math.PI / 180, (i + 2.6) * Math.PI / 180); g.fill(); } }
  const dm = new T.MeshBasicMaterial({ map: new T.CanvasTexture(dc), transparent: true, side: T.DoubleSide, depthWrite: false, color: 0x7a4a30 }); const disks = props.map(p => { const m = new T.Mesh(new T.CircleGeometry(.93, 40).rotateX(-Math.PI / 2), dm); m.position.copy(p.position); m.position.y += .02; p.parent.add(m); return m; }); scene.add(dr);

  // Вода: одно зеркало на все лужи и воронки
  const mir = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), mc = new T.PerspectiveCamera(), hf = new Uint16Array(hs.length); const nearTrench = (x, z) => TRENCH.some((a, i) => { const b = TRENCH[i + 1]; if (!b) return false; const u = b[0] - a[0], v = b[1] - a[1], k = Math.min(1, Math.max(0, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v))); return Math.hypot(x - a[0] - k * u, z - a[1] - k * v) < 1.8; }); hs.forEach((v, i) => hf[i] = T.DataUtils.toHalfFloat(nearTrench((i % NX / (NX - 1) - .5) * W, ((i / NX | 0) / (NZ - 1) - .5) * D) ? 3 : v)); const ht = new T.DataTexture(hf, NX, NZ, T.RedFormat, T.HalfFloatType); ht.minFilter = ht.magFilter = T.LinearFilter; ht.needsUpdate = true;
  const wu = { tR: { value: mir.texture }, tH: { value: ht }, vp: { value: new T.Matrix4 }, sun: { value: SUN }, t: uni.uT, bm: { value: new T.Vector4(0, 0, 99, 0) }, on: { value: 1 } };
  const water = new T.Mesh(new T.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: wu, transparent: true, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: HAZE + /* glsl */`varying vec3 w;uniform sampler2D tR,tH;uniform mat4 vp;uniform vec3 sun;uniform float t,on;uniform vec4 bm;
void main(){vec2 u=vec2(w.x/${W}.+.5,w.z/${D}.+.5);float h=texture2D(tH,u).r,d=w.y-h;if(d<0.)discard;
 vec2 g=vec2(sin(w.x*3.1+t*.9+w.z*1.7)+sin(w.x*7.3-t*1.4+w.z*5.1)*.6,cos(w.z*3.7-t*.8+w.x*1.3)+cos(w.z*8.1+t*1.2-w.x*4.)*.6)*.011;
 float r=distance(w.xz,bm.xy),k=(r-bm.z*7.);g+=normalize(w.xz-bm.xy+1e-4)*sin(k*7.)*exp(-k*k*.35)*exp(-bm.z*1.2)*.22;
 vec3 n=normalize(vec3(g.x,1.,g.y)),v=normalize(cameraPosition-w);float f=.03+.97*pow(1.-max(dot(n,v),0.),4.2);
 vec4 p=vp*vec4(w+vec3(g.x,0.,g.y)*14.,1.);vec2 q=p.xy/p.w*.5+.5;vec4 R=on>.5?texture2D(tR,q):vec4(0.);vec3 rd=reflect(-v,n),s=skyColor(rd,sun)*1.7;vec3 c=mix(s,R.rgb,R.a);
 vec3 mud=vec3(.052,.036,.022)*(1.+.6*exp(-d*3.));float sp=pow(max(dot(rd,sun),0.),420.)*30.*(1.-R.a);
 gl_FragColor=vec4(mix(mud,c,clamp(f*1.7+.12,0.,1.))+vec3(1.,.55,.25)*sp,smoothstep(0.,.13,d)*.97);}` })); water.position.y = WL; scene.add(water);

  // Трава и листья
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 732; const cg = cv.getContext('2d', { willReadFrequently: true }); cg.drawImage(lm.image, 0, 0); const px = cg.getImageData(0, 0, 1024, 732).data; let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const at = (x, z) => { const i = ((z / D + .5) * 731 | 0) * 1024 + ((x / W + .5) * 1023 | 0); return [px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255]; };
  const tuft = (() => { const P = [], C = [], I = []; for (let b = 0; b < 8; b++) { const a = b * 2.4 + rnd(), r = rnd() * .13, l = .55 + rnd() * .5, bend = .12 + rnd() * .34, w = .014 + rnd() * .011, cx = Math.cos(a), cz = Math.sin(a), n = P.length / 3; for (let k = 0; k < 3; k++) { const t = k / 2, o = r + bend * t * t, ww = w * (1 - t * .92); P.push(cx * o - cz * ww, l * t * (1 - bend * t * .4), cz * o + cx * ww, cx * o + cz * ww, l * t * (1 - bend * t * .4), cz * o - cx * ww); const s = .32 + t * .95; C.push(s, s, s, s, s, s); if (k < 2) I.push(n + k * 2, n + k * 2 + 1, n + k * 2 + 2, n + k * 2 + 1, n + k * 2 + 3, n + k * 2 + 2); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; })();
  const gm = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); gm.onBeforeCompile = s => { s.uniforms.uT = uni.uT; s.uniforms.uB = wu.bm; s.uniforms.uSn = { value: SUN };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;uniform vec4 uB;varying float vH;varying vec3 vWp;').replace('#include <project_vertex>', `vec4 wp=modelMatrix*instanceMatrix*vec4(transformed,1.);vH=position.y;float k=position.y*position.y;wp.xz+=vec2(1.,-.3)*(sin(uT*1.7+wp.x*.5+wp.z*.7)*.05+sin(uT*4.1+wp.x*2.3)*.018+.05)*k;vec2 o=wp.xz-uB.xy;float r=length(o),w=r-uB.z*22.;wp.xz+=o/max(r,.1)*exp(-w*w*.06)*exp(-uB.z*2.)*k*1.1;vWp=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;varying vec3 vWp;uniform vec3 uSn;').replace('#include <opaque_fragment>', 'float tr=pow(max(dot(normalize(vWp-cameraPosition),uSn),0.),2.)*vH;outgoingLight+=diffuseColor.rgb*reflectedLight.directDiffuse*tr*5.+diffuseColor.rgb*tr*.35;\n#include <opaque_fragment>'); };
  const GM = 17000, grass = new T.InstancedMesh(tuft, gm, GM), o3 = new T.Object3D(), col = new T.Color(), pal = [0x8f7a38, 0xa88743, 0x6f6e34, 0x7d5f2c, 0xb39a58]; let n = 0;
  for (let i = 0; i < 260000 && n < GM; i++) { const x = (rnd() - .5) * (W - .3), z = (rnd() - .5) * (D - .3), m = at(x, z); if (rnd() > m[2] ** 1.6 * 1.1 || m[0] < .5) continue; const y = height(x, z); if (y < WL + .1) continue; o3.position.set(x, y - .03, z); o3.rotation.set((rnd() - .5) * .3, rnd() * 6.3, (rnd() - .5) * .3); const s = (.38 + rnd() * .5) * (.55 + m[2] * .6); o3.scale.set(s * 1.1, s * (.75 + rnd() * .5), s * 1.1); o3.updateMatrix(); grass.setMatrixAt(n, o3.matrix); grass.setColorAt(n, col.set(pal[rnd() * 5 | 0]).multiplyScalar(.75 + rnd() * .5)); n++; }
  const GN = n; grass.receiveShadow = true; grass.frustumCulled = false; scene.add(grass);
  const lg = new T.PlaneGeometry(.16, .11, 2, 1).rotateX(-Math.PI / 2); { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) > .01) p.setY(i, .035); lg.computeVertexNormals(); }
  const leaves = new T.InstancedMesh(lg, new T.MeshLambertMaterial({ side: T.DoubleSide }), 1500); for (let i = 0; i < 1500; i++) { const c = i % 3 ? [-25.5, 12, 6] : [25, 3, 4.5], far = i % 5 === 0, x = far ? (rnd() - .5) * 55 : c[0] + (rnd() + rnd() - 1) * c[2] * 1.5, z = far ? (rnd() - .5) * 39 : c[1] + (rnd() + rnd() - 1) * c[2] * 1.5, ok = Math.abs(x) < 27.8 && Math.abs(z) < 19.8 && height(x, z) > WL; o3.position.set(x, ok ? height(x, z) + .03 : -9, z); o3.rotation.set((rnd() - .5) * .8, rnd() * 6, (rnd() - .5) * .8); o3.scale.setScalar(.7 + rnd() * .8); o3.updateMatrix(); leaves.setMatrixAt(i, o3.matrix); leaves.setColorAt(i, col.set([0xc4561b, 0xd98a24, 0x9c3d18, 0xb87a2a][rnd() * 4 | 0])); } leaves.receiveShadow = true; leaves.frustumCulled = false; scene.add(leaves);

  const fx = new Fx(scene, ground, sa, sb), post = new Post(ren);

  // Камера
  const ctl = new MapControls(cam, canvas); Object.assign(ctl, { enableDamping: true, dampingFactor: .07, minDistance: 6, maxDistance: 95, minPolarAngle: .35, maxPolarAngle: 1.42, zoomSpeed: 1.1, screenSpacePanning: false });
  const VIEW = { all: [[.5, -2, 2.6], [11, 30, 47]], trench: [[-2.6, -.9, 6.6], [2.6, 8.2, 15.2]] }; let fly = null, chase = 0;
  const go = (k, now) => { chase = k === 'drone' ? 1 : 0; ctl.enabled = !chase; if (chase) return; const [a, b] = VIEW[k], s = Math.max(1, 1.45 / cam.aspect) ** .8, e = new T.Vector3(...b).sub(new T.Vector3(...a)).multiplyScalar(k === 'all' ? s : 1).add(new T.Vector3(...a)); if (now) { ctl.target.set(...a); cam.position.copy(e); ctl.update(); } else fly = { t: 0, a: ctl.target.clone(), b: cam.position.clone(), A: new T.Vector3(...a), B: e }; };

  // Полёт дрона: круг над окопом, затем удар
  const ring = t => new T.Vector3(-1 + Math.cos(t * .42 + 1) * 10.5, 4.9 + Math.sin(t * .8) * .7, 1.2 + Math.sin(t * .42 + 1) * 5.6); let dt0 = 0, mode = 'fly', dive = null, wait = 0, prev = ring(0), vel = new T.Vector3, q0 = new T.Quaternion, eul = new T.Euler(0, 0, 0, 'YZX'), yaw = 0, next = 9;
  const hitP = new T.Vector3(HIT[0], height(...HIT) + .25, HIT[1]);
  const strike = () => { if (mode !== 'fly') return; const p = dr.position.clone(), v = vel.clone().multiplyScalar(.9); dive = { t: 0, c: new T.CubicBezierCurve3(p, p.clone().add(v), hitP.clone().add(new T.Vector3((p.x - hitP.x) * .28, 6.2, (p.z - hitP.z) * .28 + 1.4)), hitP) }; mode = 'dive'; };
  function moveDrone(dt) {
    if (mode === 'gone') { if ((wait -= dt) < 0) { mode = 'fly'; dr.visible = true; dt0 += 3; next = 16; prev = ring(dt0); in_ = 1; } return; }
    dt0 += dt; let p; if (mode === 'dive') { dive.t += dt / 1.75; const k = Math.min(1, dive.t); p = dive.c.getPoint(k * k * .55 + k * .45); if (k >= 1) { fx.boom(HIT[0], height(...HIT), HIT[1]); mode = 'gone'; dr.visible = false; wait = 6.5; uni.uS.value.w = 1; if (chase) go('all'); return; } }
    else { p = ring(dt0); in_ = Math.max(0, in_ - dt * .5); p.y += in_ * in_ * 9; p.x -= in_ * in_ * 26; if ((next -= dt) < 0) strike(); }
    if (dt > 0) vel.subVectors(p, prev).divideScalar(dt); prev.copy(p); dr.position.copy(p); const want = Math.atan2(-vel.z, vel.x); let dy = want - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += dy * Math.min(1, dt * 6); const sp = Math.hypot(vel.x, vel.z); eul.set(Math.max(-.7, Math.min(.7, -dy * 1.6 - (mode === 'fly' ? .28 : 0))), yaw, mode === 'dive' ? Math.max(-1.25, Math.atan2(vel.y, sp) * .95) : -.1 - sp * .035); q0.setFromEuler(eul); dr.quaternion.slerp(q0, Math.min(1, dt * 7));
  }
  let in_ = 0;

  // Зеркало воды
  const pl = new T.Plane, cp = new T.Vector4, qq = new T.Vector4, bias = new T.Matrix4;
  function mirror() { mc.copy(cam, false); mc.position.set(cam.position.x, 2 * WL - cam.position.y, cam.position.z); const f = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); f.y *= -1; const up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); up.y *= -1; mc.up.copy(up); mc.lookAt(mc.position.clone().add(f)); mc.updateMatrixWorld(); mc.projectionMatrix.copy(cam.projectionMatrix); wu.vp.value.copy(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    pl.setFromNormalAndCoplanarPoint(new T.Vector3(0, 1, 0), new T.Vector3(0, WL - .02, 0)).applyMatrix4(mc.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = mc.projectionMatrix, e = P.elements; qq.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(qq)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; mc.projectionMatrixInverse.copy(P).invert();
    water.visible = grass.visible = leaves.visible = table.visible = false; const s = ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate = false; ren.setRenderTarget(mir); ren.setClearColor(0, 0); ren.clear(); ren.render(scene, mc); ren.shadowMap.autoUpdate = s; water.visible = grass.visible = leaves.visible = table.visible = true; }

  let Q = 2, W0 = 0, H0 = 0; const size = () => { const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio || 1, [.8, 1, 1.5][Q]); cam.aspect = w / h; cam.updateProjectionMatrix(); ren.setPixelRatio(r); ren.setSize(w, h, false); W0 = Math.floor(w * r); H0 = Math.floor(h * r); post.size(W0, H0, Q); mir.setSize(W0 >> 1, H0 >> 1); };
  const quality = q => { Q = q; const s = [1024, 2048, 4096][q]; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; sceneWarm = 0; } grass.count = Math.floor(GN * [.35, .7, 1][q]); wu.on.value = q ? 1 : 0; size(); document.querySelectorAll('[data-q]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.q === q)); };
  addEventListener('resize', size);

  let t = 0; const jig = new T.Vector3, back = new T.Vector3;
  function sim(dt) {
    t += dt; uni.uT.value = t; moveDrone(dt); fx.step(dt, cam); props.forEach((p, i) => p.rotation.y += (i === 0 || i === 3 ? 1 : -1) * dt * 47); disks.forEach((d, i) => d.rotation.y -= dt * (i % 2 ? 9 : -9)); lamp.intensity = 9 + Math.sin(t * 11) * .5 + Math.sin(t * 17.3) * .6;
    wu.bm.value.set(HIT[0], HIT[1], Math.min(fx.t, 9), 0); uni.uS.value.y = Math.exp(-Math.max(0, fx.t - .5) * .16);
    if (chase) { const f = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), s = new T.Vector3(-f.z, 0, f.x), e = dr.position.clone().addScaledVector(f, 4.6).addScaledVector(s, s.z > 0 ? 7.6 : -7.6).add(new T.Vector3(0, 2.6, 0)); ctl.target.lerp(dr.position, Math.min(1, dt * 7)); cam.position.lerp(e, Math.min(1, dt * 3)); cam.lookAt(ctl.target); }
    else if (fly) { fly.t += dt / 1.3; const k = Math.min(1, fly.t), s = k * k * (3 - 2 * k); ctl.target.lerpVectors(fly.a, fly.A, s); cam.position.lerpVectors(fly.b, fly.B, s); cam.lookAt(ctl.target); if (k >= 1) fly = null; }
    else { ctl.update(); const x = ctl.target; const a = Math.max(-25, Math.min(25, x.x)) - x.x, b = Math.max(-17, Math.min(17, x.z)) - x.z; x.x += a; x.z += b; cam.position.x += a; cam.position.z += b; const g = ground(cam.position.x, cam.position.z) + .8; if (cam.position.y < g) cam.position.y = g; }
  }
  function draw() {
    ren.info.reset(); back.copy(cam.position); if (!calm && fx.shake > 0) { const k = fx.shake ** 2 * Math.min(1, cam.position.distanceTo(hitP) / 40) * .55; jig.set(Math.sin(t * 71), Math.sin(t * 89 + 1), Math.sin(t * 63 + 2)).multiplyScalar(k); cam.position.add(jig); } cam.updateMatrixWorld();
    const focus = back.distanceTo(ctl.target);
    ren.shadowMap.autoUpdate = true; ren.setClearColor(0, 1); if (Q) { sceneWarm || ren.render(scene, cam); sceneWarm = 1; mirror(); }
    ren.setClearColor(0, 1); ren.setRenderTarget(post.main); ren.clear(); ren.render(scene, cam);
    fx.uniforms(cam, SUN, post.fx.width, post.fx.height, post.main.depthTexture); ren.setClearColor(0, 0); ren.setRenderTarget(post.fx); ren.clear(); ren.render(fx.scene, cam);
    post.finish(cam, focus, SUN, Math.min(3, fx.light.intensity / 1500), t); cam.position.copy(back);
  }
  let sceneWarm = 0;

  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { auto = false; quality(+b.dataset.q); try { localStorage.setItem('look-q', Q); } catch { } }); document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => go(b.dataset.v)); $('hit').onclick = strike;
  $('cmp').onclick = () => { const o = $('old'); o.hidden = !o.hidden; $('cmp').setAttribute('aria-pressed', !o.hidden); $('cmp').textContent = o.hidden ? 'Показать, как было' : 'Показать, как стало'; $('hit').hidden = $('views').hidden = $('side').hidden = $('fps').hidden = $('tip').hidden = !o.hidden; };
  let q = innerWidth < 760 ? 1 : 2, auto = true, slow = 0; try { const s = localStorage.getItem('look-q'); if (s !== null) { q = +s; auto = false; } } catch { } quality(q); go('all', 1);
  let last = performance.now(), fc_ = 0, ft = last, run = true;
  self.lab = { water, lamp, scene, sim, draw, strike, go, fx, cam, ctl, ren, stop: () => run = false, quality };
  const loop = now => { if (!run) return; requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; if ($('old').hidden) { sim(dt); draw(); } fc_++; if (now - ft > 700) { $('fps').textContent = Math.round(fc_ * 1000 / (now - ft)) + ' кадров/с'; if (auto && !document.hidden && $('old').hidden) { slow = fc_ * 1000 / (now - ft) < 22 ? slow + 1 : 0; if (slow > 4 && Q) { slow = 0; quality(Q - 1); } } fc_ = 0; ft = now; } };
  if (self.LAB_STILL) { run = false; } else requestAnimationFrame(loop); $('load').hidden = true;
}
start().catch(fail);
