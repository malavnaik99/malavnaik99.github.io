// BREAK RSA, Siege of Lanka in 3D (loaded by rsa.js only when that mode opens; WebGL2 + Three.js 0.170.0, vendored).
// One scene: a physically based dusk sky, a reflective ocean, Lanka (temples, walls, gate, steps, a palace on the summit),
// Ram Setu's floating stones, and a towering ten-headed Ravana behind the island. The lock is a gold-and-glass seal in
// the world; arrows fly to it in 3D and it shatters on a hit. Camera: a fly-in when the mode opens and a push when a head
// falls. All geometry is generated here (no model files). If anything fails, rsa.js keeps its 2D scene.
import * as THREE from "../vendor/three-0.170.0/three.module.min.js";
import { Sky } from "../vendor/three-0.170.0/objects/Sky.js";
import { Water } from "../vendor/three-0.170.0/objects/Water.js";
import { EffectComposer } from "../vendor/three-0.170.0/postprocessing/EffectComposer.js";
import { RenderPass } from "../vendor/three-0.170.0/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "../vendor/three-0.170.0/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "../vendor/three-0.170.0/postprocessing/OutputPass.js";

// ---------- helpers ----------
function hash(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  var a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y) { var s = 0, a = 0.5; for (var i = 0; i < 5; i++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return s; }
function gauss(dx, dz, w) { return Math.exp(-(dx * dx + dz * dz) / (w * w)); }
function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function canvasTex(w, h, draw) { var c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function hot(r, g, b) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false }); } // values above 1 glow through bloom

function waterNormals() { // tileable normal map drawn from noise
  var N = 256, c = document.createElement("canvas"); c.width = c.height = N;
  var g = c.getContext("2d"), img = g.createImageData(N, N), h = new Float32Array(N * N), x, y;
  for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var u = x / N, v = y / N; h[y * N + x] = fbm(Math.cos(u * 6.283) * 2 + 9, Math.sin(u * 6.283) * 2 + Math.cos(v * 6.283) * 2) * 0.6 + fbm(Math.sin(v * 6.283) * 4 + 3, Math.cos(u * 6.283) * 4) * 0.4; }
  for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
    var dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    var nx = -dx * 6, ny = -dy * 6, l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---------- materials made in code: tileable noise baked into colour, roughness and normal maps ----------
// (No downloaded textures: rock, temple stone, aged bronze, engraved gold and woven cloth are all generated here.)
function pnoise(x, y, P) { // value noise that repeats every P units, so textures tile without seams
  var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  var x0 = ((ix % P) + P) % P, y0 = ((iy % P) + P) % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
  var a = hash(x0, y0), b = hash(x1, y0), c = hash(x0, y1), d = hash(x1, y1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function pfbm(u, v, P, oct) { var s = 0, a = 0.5, f = 1; for (var i = 0; i < oct; i++) { s += a * pnoise(u * P * f, v * P * f, P * f); f *= 2; a *= 0.5; } return s / (1 - Math.pow(0.5, oct)); }
function cracks(u, v, P) { // distance to the nearest cell edge (Worley F2 - F1): thin dark lines like cracks or joints
  var x = u * P, y = v * P, ix = Math.floor(x), iy = Math.floor(y), f1 = 9, f2 = 9;
  for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) {
    var cx = ((ix + i) % P + P) % P, cy = ((iy + j) % P + P) % P, px = ix + i + hash(cx, cy * 7.3), py = iy + j + hash(cx * 3.1, cy), d = Math.hypot(px - x, py - y);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return f2 - f1;
}
function bake(N, fn, strength) { // fn(u, v) -> [height 0..1, r, g, b, roughness 0..1]
  var H = new Float32Array(N * N), C = document.createElement("canvas"), Rc = document.createElement("canvas"), Nc = document.createElement("canvas");
  C.width = C.height = Rc.width = Rc.height = Nc.width = Nc.height = N;
  var cg = C.getContext("2d"), rg = Rc.getContext("2d"), ng = Nc.getContext("2d"), ci = cg.createImageData(N, N), ri = rg.createImageData(N, N), ni = ng.createImageData(N, N), x, y, i;
  for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
    var o = fn(x / N, y / N); i = y * N + x; H[i] = o[0];
    ci.data[i * 4] = o[1]; ci.data[i * 4 + 1] = o[2]; ci.data[i * 4 + 2] = o[3]; ci.data[i * 4 + 3] = 255;
    ri.data[i * 4] = ri.data[i * 4 + 1] = ri.data[i * 4 + 2] = o[4] * 255; ri.data[i * 4 + 3] = 255;
  }
  for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
    var dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * strength, dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * strength, l = Math.hypot(dx, dy, 1);
    i = (y * N + x) * 4; ni.data[i] = (-dx / l * 0.5 + 0.5) * 255; ni.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; ni.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; ni.data[i + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); rg.putImageData(ri, 0, 0); ng.putImageData(ni, 0, 0);
  var mk = function (cv, srgb) { var t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: mk(C, true), roughnessMap: mk(Rc), normalMap: mk(Nc) };
}
function rep2(set, rx, ry, aniso) { var o = {}; for (var k in set) { o[k] = set[k].clone(); o[k].repeat.set(rx, ry); o[k].anisotropy = aniso; o[k].needsUpdate = true; } return o; }
var mix = function (a, b, t) { return a + (b - a) * t; };
var clamp01 = function (t) { return t < 0 ? 0 : t > 1 ? 1 : t; };
var TEX = {
  rock: function (u, v) { // ridged rock with cracks; lighter on ridges, dark in crevices
    var n = pfbm(u, v, 8, 5), r = 1 - Math.abs(2 * pfbm(u + 0.37, v, 4, 4) - 1), c = clamp01(cracks(u, v, 10) * 6);
    var h = 0.55 * n + 0.35 * r * r + 0.1 * c, t = clamp01(h * 1.15 - 0.1), k = 0.55 + 0.45 * c;
    return [h, mix(52, 150, t) * k, mix(44, 128, t) * k, mix(38, 106, t) * k, 0.78 + 0.2 * (1 - t)];
  },
  stone: function (u, v) { // laid blocks in offset courses, with mortar joints and weathering
    var rows = 8, row = Math.floor(v * rows), bu = u * 4 + (row % 2) * 0.5, fu = bu - Math.floor(bu), fv = v * rows - row;
    var joint = Math.min(fu, 1 - fu, fv * 2, (1 - fv) * 2), m = clamp01(joint * 14), w = pfbm(u, v, 16, 4), blk = hash(Math.floor(bu) % 4, row);
    var h = 0.65 * m + 0.25 * w + 0.1 * blk, k = (0.62 + 0.38 * m) * (0.85 + 0.3 * blk);
    return [h, (118 + 60 * w) * k, (96 + 46 * w) * k, (72 + 30 * w) * k, 0.72 + 0.25 * (1 - m)];
  },
  bronze: function (u, v) { // aged bronze: polished high points, green-teal patina settling in the hollows
    var n = pfbm(u, v, 6, 5), d = pfbm(u + 0.5, v + 0.2, 24, 3), pat = clamp01((0.55 - n) * 3.2), h = 0.7 * n + 0.3 * d;
    return [h, mix(58, 46, pat) + 26 * d, mix(40, 92, pat) + 18 * d, mix(26, 84, pat) + 12 * d, mix(0.3, 0.75, pat)];
  },
  gold: function (u, v) { // engraved bands and fine wear, so gold catches light unevenly
    var band = Math.abs(Math.sin(v * Math.PI * 24)), orn = Math.abs(Math.sin(u * Math.PI * 32 + Math.sin(v * Math.PI * 8) * 3)), wear = pfbm(u, v, 32, 3);
    var h = 0.5 * band + 0.3 * orn * (band > 0.6 ? 1 : 0) + 0.2 * wear;
    return [h, 255 * (0.82 + 0.18 * wear), 210 * (0.82 + 0.18 * wear), 140 * (0.82 + 0.18 * wear), 0.14 + 0.3 * wear + 0.1 * (1 - band)];
  },
  cloth: function (u, v) { // a woven weave with a few deep folds
    var wx = Math.abs(Math.sin(u * Math.PI * 96)), wy = Math.abs(Math.sin(v * Math.PI * 96)), fold = 0.5 + 0.5 * Math.sin(u * Math.PI * 6 + pfbm(u, v, 4, 3) * 4);
    var h = 0.35 * (wx * wy) + 0.65 * fold, k = 0.65 + 0.35 * fold;
    return [h, 112 * k, 26 * k, 24 * k, 0.8];
  }
};

var CLOUD_VS = "varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
var CLOUD_FS = [
  "uniform float uT,uStorm;uniform vec3 uSun,uCam;varying vec3 vW;",
  "float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
  "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}",
  "float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}",
  "void main(){vec3 d=normalize(vW-uCam);if(d.y<.01)discard;vec2 q=d.xz/(d.y+.08)*.9+vec2(uT*.004,uT*.002);",
  " float storm=smoothstep(-.3,.4,d.x)*smoothstep(.2,-.6,d.z)*uStorm;float den=fbm(q)+storm*.3;",
  " float cov=smoothstep(.52,.92,den)*smoothstep(.01,.08,d.y);if(cov<.01)discard;",
  " float lit=clamp((den-fbm(q+uSun.xz*.08))*3.+.4,0.,1.),sf=pow(max(dot(d,uSun),0.),6.);",
  " vec3 c=mix(vec3(.04,.06,.09),vec3(.3,.26,.25),lit*.5)+vec3(1.,.55,.25)*lit*(.12+sf*.45);",
  " c=mix(c,vec3(.22,.04,.03),storm*.55);gl_FragColor=vec4(c,cov*.8);}"
].join("\n");

// Glowing particles (embers, sparks, trails, splashes) with per-particle fade; additive.
var PVS = "attribute float aA;attribute float aS;attribute vec3 aC;varying float vA;varying vec3 vC;void main(){vA=aA;vC=aC;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aS*(300./-mv.z);gl_Position=projectionMatrix*mv;}";
var PFS = "varying float vA;varying vec3 vC;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d);if(r>.25)discard;gl_FragColor=vec4(vC*(1.-r*4.)*vA,1.);}";

export function create(canvas, opts) {
  opts = opts || {};
  var reduced = !!opts.reduced, alive = true;
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: "high-performance" });
  if (!renderer.capabilities.isWebGL2) throw new Error("WebGL2 needed");
  // Graphics drawn by software (no graphics chip) cannot run this world smoothly: say so at once, and rsa.js keeps the
  // lighter scene. ?gfx=high (opts.force) overrides, for testing.
  var ctx3 = renderer.getContext(), dbg = ctx3.getExtension("WEBGL_debug_renderer_info"), gpu = dbg ? String(ctx3.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
  if (!opts.force && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) { renderer.dispose(); throw new Error("software graphics (" + gpu + ")"); }
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.3;
  var small = Math.min(window.innerWidth, window.innerHeight) < 600;
  var quality = small ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
  renderer.setPixelRatio(quality);

  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x2a2226, 0.0007);
  var camera = new THREE.PerspectiveCamera(50, 1, 0.3, 20000);
  var camBase = new THREE.Vector3(0, 7, 34), camLook = new THREE.Vector3(14, 30, -120);

  // ---------- sky, sun, light ----------
  var sky = new Sky(); sky.scale.setScalar(10000);
  var su = sky.material.uniforms; su.rayleigh.value = 3; su.mieCoefficient.value = 0.003; su.mieDirectionalG.value = 0.8;
  var sunDir = new THREE.Vector3(), pmrem = new THREE.PMREMGenerator(renderer), envRT = null, envScene = new THREE.Scene();
  var sunLight = new THREE.DirectionalLight(0xffb27a, 3.2); scene.add(sunLight);
  var rimLight = new THREE.DirectionalLight(0xff7a3a, 2.6); rimLight.position.set(-120, 120, -1400); scene.add(rimLight); // back-light that outlines Ravana
  scene.add(new THREE.HemisphereLight(0x5d7fa3, 0x0a0705, 0.5));
  var cityLight = new THREE.PointLight(0xff5a1f, 9000, 0, 2); cityLight.position.set(80, 30, -230); scene.add(cityLight);

  // ---------- clouds ----------
  var clouds = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.ShaderMaterial({ vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
      uniforms: { uT: { value: 0 }, uStorm: { value: 1 }, uSun: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() } } }));
  clouds.renderOrder = -1; scene.add(clouds);

  // ---------- ocean ----------
  var water = new Water(new THREE.PlaneGeometry(10000, 10000), {
    textureWidth: small ? 256 : 512, textureHeight: small ? 256 : 512, waterNormals: waterNormals(), sunDirection: new THREE.Vector3(),
    sunColor: 0xffd2a0, waterColor: 0x02161d, distortionScale: 2.6, fog: true });
  water.rotation.x = -Math.PI / 2; scene.add(water);

  // ---------- particles ----------
  var PMAX = 2400, pg = new THREE.BufferGeometry(), pPos = new Float32Array(PMAX * 3), pA = new Float32Array(PMAX), pS = new Float32Array(PMAX), pC = new Float32Array(PMAX * 3);
  var pVel = new Float32Array(PMAX * 3), pLife = new Float32Array(PMAX), pDecay = new Float32Array(PMAX), pGrav = new Float32Array(PMAX), pNext = 0;
  pg.setAttribute("position", new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  pg.setAttribute("aA", new THREE.BufferAttribute(pA, 1).setUsage(THREE.DynamicDrawUsage));
  pg.setAttribute("aS", new THREE.BufferAttribute(pS, 1).setUsage(THREE.DynamicDrawUsage));
  pg.setAttribute("aC", new THREE.BufferAttribute(pC, 3).setUsage(THREE.DynamicDrawUsage));
  var points = new THREE.Points(pg, new THREE.ShaderMaterial({ vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false; scene.add(points);
  function emit(x, y, z, vx, vy, vz, r, g, b, size, life, decay, grav) {
    var i = pNext; pNext = (pNext + 1) % PMAX;
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z; pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz;
    pC[i * 3] = r; pC[i * 3 + 1] = g; pC[i * 3 + 2] = b; pS[i] = size; pLife[i] = life; pDecay[i] = decay; pGrav[i] = grav || 0;
  }
  function spark(p, n, speed, col, size, life) {
    for (var k = 0; k < n; k++) { var a = Math.random() * 6.283, e = Math.random() * 2 - 1, s = speed * (0.3 + Math.random()), c = Math.sqrt(1 - e * e);
      emit(p.x, p.y, p.z, Math.cos(a) * c * s, e * s, Math.sin(a) * c * s, col[0], col[1], col[2], size * (0.5 + Math.random()), life, 0.8 + Math.random() * 0.8, -speed * 0.6); }
  }
  function stepParticles(dt) {
    for (var i = 0; i < PMAX; i++) {
      if (pLife[i] <= 0) { pA[i] = 0; continue; }
      pVel[i * 3 + 1] += pGrav[i] * dt;
      pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
      pLife[i] -= pDecay[i] * dt; pA[i] = Math.max(0, Math.min(1, pLife[i]));
    }
    pg.attributes.position.needsUpdate = pg.attributes.aA.needsUpdate = pg.attributes.aS.needsUpdate = pg.attributes.aC.needsUpdate = true;
  }
  function ambientEmbers(dt) { // a steady drift of embers rising from Lanka, and a few near us
    if (Math.random() < dt * 40) for (var k = 0; k < 2; k++) emit(20 + Math.random() * 130, Math.random() * 30, -330 + Math.random() * 110, (Math.random() - 0.5) * 2, 4 + Math.random() * 5, 0, 2.2, 0.9, 0.3, 2.2, 1, 0.12, 0);
    if (Math.random() < dt * 6) emit(-40 + Math.random() * 90, 0, -90 + Math.random() * 90, (Math.random() - 0.5), 1.5 + Math.random() * 2, 0, 2, 0.8, 0.3, 0.6, 1, 0.15, 0);
  }

  // ---------- materials ----------
  var aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), tq = small ? 256 : 512;
  var T = { rock: bake(tq, TEX.rock, 9), stone: bake(tq, TEX.stone, 7), bronze: bake(256, TEX.bronze, 6), gold: bake(256, TEX.gold, 3), cloth: bake(256, TEX.cloth, 5) };
  var goldT = rep2(T.gold, 3, 2, aniso);
  var gold = new THREE.MeshStandardMaterial({ color: 0xffc46b, metalness: 1, roughness: 1, roughnessMap: goldT.roughnessMap, normalMap: goldT.normalMap, normalScale: new THREE.Vector2(0.6, 0.6) });
  var crownGold = new THREE.MeshStandardMaterial({ color: 0xffd08a, metalness: 1, roughness: 0.9, roughnessMap: goldT.roughnessMap, normalMap: goldT.normalMap, normalScale: new THREE.Vector2(0.8, 0.8) });
  var amberGlass = new THREE.MeshPhysicalMaterial({ color: 0xffc27a, metalness: 0.2, roughness: 0.12, transmission: small ? 0 : 0.6, thickness: 0.4, transparent: small, opacity: small ? 0.75 : 1 });
  var bronzeT = rep2(T.bronze, 2, 2, aniso), stoneT = rep2(T.stone, 6, 2, aniso);
  var bronze = new THREE.MeshPhysicalMaterial({ color: 0x3b3128, map: bronzeT.map, metalness: 0.75, roughness: 1, roughnessMap: bronzeT.roughnessMap, normalMap: bronzeT.normalMap, normalScale: new THREE.Vector2(0.7, 0.7), clearcoat: 0.35, clearcoatRoughness: 0.35 });
  var stone = new THREE.MeshStandardMaterial({ map: stoneT.map, metalness: 0.05, roughness: 1, roughnessMap: stoneT.roughnessMap, normalMap: stoneT.normalMap, normalScale: new THREE.Vector2(1.1, 1.1) });
  var cm = new THREE.Matrix4(), one = new THREE.Vector3(), wp = new THREE.Vector3();

  // ---------- shards: pieces of the seal and of fallen heads, with gravity and splashes ----------
  var shardGeo = new THREE.TetrahedronGeometry(1, 0), shards = [], shardNext = 0;
  for (var si = 0; si < 60; si++) { var sm = new THREE.Mesh(shardGeo, gold); sm.visible = false; scene.add(sm); shards.push({ m: sm, v: new THREE.Vector3(), w: new THREE.Vector3(), t: 0, big: false }); }
  function shatterAt(p, n, scale, mats, speed, big) {
    for (var k = 0; k < n; k++) {
      var s = shards[shardNext]; shardNext = (shardNext + 1) % shards.length;
      s.m.material = mats[k % mats.length]; s.m.visible = true; s.t = big ? 6 : 1.6; s.big = !!big;
      s.m.position.set(p.x + (Math.random() - 0.5) * scale, p.y + (Math.random() - 0.5) * scale, p.z + (Math.random() - 0.5) * scale);
      var sz = scale * (big ? 0.12 + Math.random() * 0.22 : 0.04 + Math.random() * 0.08); s.m.scale.set(sz, sz * 0.22, sz * 0.7); // thin, glass-like shards
      s.v.set((Math.random() - 0.5) * speed, Math.random() * speed * 0.8, (Math.random() - 0.5) * speed);
      s.w.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
    }
  }
  function stepShards(dt) {
    shards.forEach(function (s) {
      if (!s.m.visible) return;
      s.t -= dt; s.v.y -= (s.big ? 30 : 12) * dt;
      s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt;
      if (s.big && s.m.position.y < 0) { spark(s.m.position, 8, 12, [1.6, 1.8, 2], 3, 1); s.m.visible = false; } // splash into the sea
      if (s.t <= 0) s.m.visible = false;
    });
  }

  // ---------- Lanka: Trikuta's peaks, coloured by height ----------
  function mtnH(x, z) {
    var h = 46 * gauss(x + 48, z + 6, 30) + 74 * gauss(x, z + 14, 32) + 44 * gauss(x - 50, z + 4, 28) + 20 * gauss(x, z, 90);
    h *= 0.8 + 0.4 * fbm(x * 0.03 + 5, z * 0.03);
    var ridge = 1 - Math.abs(2 * vnoise(x * 0.06 + 3, z * 0.06) - 1);
    h += (6 * (fbm(x * 0.12, z * 0.12) - 0.5) + 7 * ridge * ridge) * Math.min(1, h / 12);
    return h - 4 * (1 - Math.min(1, h / 6));
  }
  var MX = 80, MZ = -300;
  var mg = new THREE.PlaneGeometry(260, 180, small ? 130 : 200, small ? 90 : 140); mg.rotateX(-Math.PI / 2);
  var pos = mg.attributes.position, cols = new Float32Array(pos.count * 3), lowC = new THREE.Color(0x1a2416), midC = new THREE.Color(0x3a2c22), hiC = new THREE.Color(0x4d3e33), tc = new THREE.Color();
  for (var i = 0; i < pos.count; i++) {
    var hh = mtnH(pos.getX(i), pos.getZ(i)); pos.setY(i, hh);
    var kk = Math.max(0, Math.min(1, hh / 70)); tc.copy(lowC).lerp(midC, Math.min(1, kk * 2.2)).lerp(hiC, Math.max(0, kk - 0.6) * 2);
    tc.multiplyScalar(0.8 + 0.4 * hash(i, 1)); cols[i * 3] = tc.r; cols[i * 3 + 1] = tc.g; cols[i * 3 + 2] = tc.b;
  }
  mg.setAttribute("color", new THREE.BufferAttribute(cols, 3)); mg.computeVertexNormals();
  var mountain = new THREE.Mesh(mg, (function () { var rt = rep2(T.rock, 9, 6, aniso); return new THREE.MeshStandardMaterial({ vertexColors: true, map: rt.map, roughness: 1, roughnessMap: rt.roughnessMap, normalMap: rt.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), metalness: 0.02 }); })()); mountain.position.set(MX, 0, MZ); scene.add(mountain);
  function groundY(wx, wz) { return mtnH(wx - MX, wz - MZ); }

  // ---------- the city: terrace, walls, gate, temples of three kinds, steps, palace on the summit ----------
  var winTex = canvasTex(64, 128, function (g, w, h) {
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    for (var y = 10; y < h - 14; y += 12) for (var x = 4; x < w; x += 10) if (hash(x, y) > 0.68) { g.fillStyle = hash(y, x) > 0.5 ? "#ffcf7a" : "#ff9a3c"; g.fillRect(x, y, 3, 4); }
  });
  winTex.wrapS = THREE.RepeatWrapping; winTex.repeat.set(4, 1);
  var templeGold = new THREE.MeshStandardMaterial({ color: 0xf2b45a, metalness: 1, roughness: 1, roughnessMap: goldT.roughnessMap, normalMap: goldT.normalMap, emissive: 0xffa040, emissiveMap: winTex, emissiveIntensity: 1.1 });
  var lathe = function (pts) { return new THREE.LatheGeometry(pts.map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 20); };
  var SHIKHARA = lathe([[1, 0], [1, 0.14], [0.9, 0.16], [0.9, 0.36], [0.82, 0.55], [0.66, 0.74], [0.42, 0.89], [0.18, 0.97], [0.07, 1], [0.12, 1.03], [0.05, 1.07], [0, 1.14]]);
  var STEPPED = lathe([[1, 0], [1, 0.2], [0.86, 0.2], [0.86, 0.36], [0.72, 0.36], [0.72, 0.52], [0.58, 0.52], [0.58, 0.66], [0.44, 0.66], [0.44, 0.78], [0.3, 0.78], [0.3, 0.9], [0.14, 0.95], [0.04, 1.06], [0, 1.12]]);
  var DOME = lathe([[1, 0], [1, 0.3], [0.98, 0.42], [0.88, 0.62], [0.68, 0.8], [0.4, 0.93], [0.12, 0.99], [0.05, 1.05], [0.08, 1.1], [0, 1.2]]);
  var city = new THREE.Group(); city.position.set(MX, 0, -250); scene.add(city);
  var terrace = new THREE.Mesh(new THREE.BoxGeometry(132, 7, 36), stone); terrace.position.y = 3.5; city.add(terrace);
  var wallFront = new THREE.Mesh(new THREE.BoxGeometry(134, 5, 2.2), stone); wallFront.position.set(0, 9.5, 17); city.add(wallFront);
  var cren = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 1.6, 2.4), gold, 44);
  for (var k = 0; k < 44; k++) { cm.makeTranslation(-65 + k * 3.03, 12.8, 17); cren.setMatrixAt(k, cm); } city.add(cren);
  var gate = new THREE.Group(); gate.position.set(0, 7, 17.5); city.add(gate);
  [-6, 6].forEach(function (x) { var pl = new THREE.Mesh(new THREE.BoxGeometry(3, 16, 3), gold); pl.position.set(x, 8, 0); gate.add(pl); });
  var arch = new THREE.Mesh(new THREE.TorusGeometry(6, 1.2, 12, 32, Math.PI), gold); arch.position.y = 16; gate.add(arch);
  var gateGlow = new THREE.Mesh(new THREE.PlaneGeometry(9, 14), hot(2.2, 1.1, 0.4)); gateGlow.position.set(0, 7, -0.6); gate.add(gateGlow);
  [SHIKHARA, STEPPED, DOME, SHIKHARA, STEPPED, SHIKHARA, null, SHIKHARA, STEPPED, SHIKHARA, DOME, STEPPED, SHIKHARA].forEach(function (geo, n) {
    if (!geo) return; // the gate stands here
    var w = geo === DOME ? 5 + 2 * hash(n, 4) : 3 + 2.2 * hash(n, 7), hgt = geo === DOME ? 12 + 6 * hash(n, 3) : 16 + 26 * hash(n, 3) + 14 * Math.exp(-Math.pow((n - 6) / 3, 2));
    var t = new THREE.Mesh(geo, templeGold); t.scale.set(w, hgt, w); t.position.set((n - 6) * 10 + (hash(n, 1) - 0.5) * 3, 7, -4 + (hash(n, 9) - 0.5) * 16); city.add(t);
    var fin = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), hot(3, 1.8, 0.7)); fin.position.set(t.position.x, 7 + hgt * (geo === DOME ? 1.2 : 1.14) + 0.4, t.position.z); city.add(fin);
  });
  var peak = { x: MX, z: MZ - 14 }; peak.y = groundY(peak.x, peak.z);
  var palace = new THREE.Group(); palace.position.set(peak.x, peak.y - 3, peak.z); scene.add(palace);
  var pbase = new THREE.Mesh(new THREE.CylinderGeometry(14, 17, 8, 24), stone); pbase.position.y = 4; palace.add(pbase);
  var ptower = new THREE.Mesh(SHIKHARA, templeGold); ptower.scale.set(9, 38, 9); ptower.position.y = 8; palace.add(ptower);
  [[-11, 0], [11, 0], [0, -11]].forEach(function (q) { var tt = new THREE.Mesh(STEPPED, templeGold); tt.scale.set(3.5, 20, 3.5); tt.position.set(q[0], 8, q[1]); palace.add(tt); });
  var beacon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), hot(5, 2, 0.6)); beacon.position.y = 8 + 38 * 1.14 + 1.5; palace.add(beacon);
  var STEPS = 60, steps = new THREE.InstancedMesh(new THREE.BoxGeometry(5, 0.7, 1.6), stone, STEPS);
  for (k = 0; k < STEPS; k++) { var u = k / (STEPS - 1), sx = MX + Math.sin(u * 7) * 6 * (1 - u), sz = -236 + (peak.z + 12 + 236) * u, sy = Math.max(7.4, groundY(sx, sz) + 0.4); cm.makeTranslation(sx, sy, sz); steps.setMatrixAt(k, cm); }
  scene.add(steps);

  // ---------- Ram Setu ----------
  var stoneGeo = new THREE.DodecahedronGeometry(1.6, 1), sp = stoneGeo.attributes.position;
  for (i = 0; i < sp.count; i++) { var v = new THREE.Vector3().fromBufferAttribute(sp, i); v.multiplyScalar(0.8 + 0.35 * vnoise(v.x * 2 + 5, v.y * 2 + v.z)); v.y *= 0.55; sp.setXYZ(i, v.x, v.y, v.z); }
  stoneGeo.computeVertexNormals();
  var stones = new THREE.InstancedMesh(stoneGeo, (function () { var r2 = rep2(T.rock, 1, 1, aniso); return new THREE.MeshStandardMaterial({ color: 0x9a8f86, map: r2.map, roughness: 1, roughnessMap: r2.roughnessMap, normalMap: r2.normalMap, metalness: 0.02 }); })(), 450), sdata = [];
  for (i = 0; i < 150; i++) {
    var su2 = i / 149, bx = (1 - su2) * (1 - su2) * -34 + 2 * su2 * (1 - su2) * -14 + su2 * su2 * 40, bz = (1 - su2) * (1 - su2) * 22 + 2 * su2 * (1 - su2) * -100 + su2 * su2 * -222;
    for (var j = -1; j <= 1; j++) sdata.push({ x: bx + j * 3.4 + (hash(i, j) - 0.5) * 1.2, z: bz + (hash(j, i) - 0.5) * 1.5, r: hash(i * 3, j) * 6.28, s: 0.8 + 0.5 * hash(i, j * 7), ph: hash(i, j + 9) * 6.28 });
  }
  scene.add(stones);
  var qq = new THREE.Quaternion(), eul = new THREE.Euler(), sv = new THREE.Vector3();
  function placeStones(t) {
    for (var n = 0; n < sdata.length; n++) {
      var d = sdata[n]; eul.set(0.1 * Math.sin(t * 0.6 + d.ph), d.r, 0.08 * Math.cos(t * 0.5 + d.ph)); qq.setFromEuler(eul);
      cm.compose(sv.set(d.x, 0.25 + 0.25 * Math.sin(t * 0.8 + d.ph), d.z), qq, one.set(d.s, d.s, d.s)); stones.setMatrixAt(n, cm);
    }
    stones.instanceMatrix.needsUpdate = true;
  }

  // ---------- Ravana: a colossus rising behind Lanka ----------
  // Built in "head units" (a head is about 2 tall), then scaled up: torso, shoulders, arms, armour and ten crowned heads.
  var ravana = new THREE.Group(), RS = 22; ravana.scale.setScalar(RS); ravana.position.set(38, 250, -700); scene.add(ravana);
  // Warrior's silhouette: broad shoulders tapering to the waist, armour plates, bent arms with gold bracers.
  var torsoGeo = lathe([[0, -13], [2.7, -12.6], [2.9, -10.8], [2.4, -8.6], [2.6, -6.6], [3.3, -4.6], [3.6, -3.2], [3.2, -2.3], [1.4, -1.6], [0, -1.5]]);
  var torso = new THREE.Mesh(torsoGeo, bronze); torso.scale.z = 0.56; ravana.add(torso);
  var armorGold = new THREE.MeshStandardMaterial({ color: 0x8a6430, metalness: 1, roughness: 1, roughnessMap: goldT.roughnessMap, normalMap: goldT.normalMap, normalScale: new THREE.Vector2(1, 1) });
  var plate = new THREE.Mesh(lathe([[2.6, -6.4], [3.32, -4.6], [3.62, -3.25], [3.25, -2.4]]), armorGold); plate.scale.set(1.02, 1, 0.6); ravana.add(plate);
  var belt = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.2, 12, 64), crownGold); belt.position.y = -8.6; belt.rotation.x = Math.PI / 2; belt.scale.y = 0.56; ravana.add(belt);
  var buckle = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), hot(3, 0.3, 0.3)); buckle.position.set(0, -8.6, 1.42); buckle.scale.z = 0.5; ravana.add(buckle);
  [[2.2, -3.9], [1.7, -4.3], [1.25, -4.65]].forEach(function (q, n) { var nk = new THREE.Mesh(new THREE.TorusGeometry(q[0], 0.07 + n * 0.02, 10, 64, Math.PI), crownGold); nk.position.set(0, q[1] + 0.3, 1.75); nk.rotation.z = Math.PI; nk.rotation.x = -0.35; ravana.add(nk); });
  var pendant = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), hot(3.5, 0.25, 0.35)); pendant.position.set(0, -5.4, 2.1); ravana.add(pendant);
  var limb = new THREE.CylinderGeometry(1, 0.8, 1, 20);
  [-1, 1].forEach(function (sd) {
    var sh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), crownGold); sh.scale.set(1.35, 0.8, 1.15); sh.position.set(sd * 3.45, -2.75, 0); sh.rotation.z = sd * -0.45; ravana.add(sh);
    var upper = new THREE.Mesh(limb, bronze); upper.scale.set(0.85, 4.2, 0.85); upper.position.set(sd * 4.05, -5.1, 0); upper.rotation.z = sd * 0.22; ravana.add(upper);
    var fore = new THREE.Mesh(limb, bronze); fore.scale.set(0.7, 3.8, 0.7); fore.position.set(sd * 3.7, -8.6, 0.9); fore.rotation.set(-0.45, 0, sd * -0.32); ravana.add(fore);
    var bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.82, 1.1, 24), crownGold); bracer.position.set(sd * 3.45, -9.4, 1.25); bracer.rotation.set(-0.45, 0, sd * -0.32); ravana.add(bracer);
    var arm = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.12, 10, 36), crownGold); arm.position.set(sd * 4.25, -4.4, 0); arm.rotation.x = Math.PI / 2; arm.rotation.y = sd * 0.22; ravana.add(arm);
  });
  var neck = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 1.6, 24), bronze); neck.position.y = -1.7; ravana.add(neck);
  // Prabhavali: the fiery arch that frames a deity or king in Indian temple art, here behind all ten heads.
  var halo = new THREE.Mesh(new THREE.TorusGeometry(9, 0.26, 16, 160, Math.PI), hot(2.2, 1.05, 0.32)); halo.position.set(0, -1.6, -2.6); ravana.add(halo);
  var halo2 = new THREE.Mesh(new THREE.TorusGeometry(8.3, 0.08, 8, 160, Math.PI), hot(1.6, 0.7, 0.2)); halo2.position.set(0, -1.6, -2.5); ravana.add(halo2);
  var flameGeo = new THREE.ConeGeometry(0.34, 1.4, 8), flames = [];
  for (var fi = 0; fi < 27; fi++) { var fa = (fi + 0.5) / 27 * Math.PI, fl = new THREE.Mesh(flameGeo, hot(2.6, 0.9 + 0.4 * hash(fi, 2), 0.25)); fl.position.set(Math.cos(fa) * 9.65, -1.6 + Math.sin(fa) * 9.65, -2.6); fl.rotation.z = fa - Math.PI / 2; ravana.add(fl); flames.push(fl); }
  var cape = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 5.8, 11.5, 40, 1, true, Math.PI * 0.58, Math.PI * 0.84), (function () { var ct = rep2(T.cloth, 4, 3, aniso); return new THREE.MeshStandardMaterial({ map: ct.map, roughness: 0.85, normalMap: ct.normalMap, metalness: 0.05, side: THREE.DoubleSide }); })());
  cape.position.set(0, -8.2, -0.5); ravana.add(cape);
  var capeHem = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.09, 8, 80, Math.PI * 0.84), crownGold); capeHem.rotation.set(Math.PI / 2, 0, Math.PI * 0.58 - Math.PI / 2); capeHem.position.set(0, -13.95, -0.5); ravana.add(capeHem);
  var fistGeo = new THREE.SphereGeometry(1, 24, 16), tipV = new THREE.Vector3();
  [-1, 1].forEach(function (sd) {
    tipV.set(0, -1.95, 0).applyEuler(new THREE.Euler(-0.45, 0, sd * -0.32)).add(new THREE.Vector3(sd * 3.7, -8.6, 0.9));
    var fist = new THREE.Mesh(fistGeo, bronze); fist.scale.set(0.72, 0.82, 0.7); fist.position.copy(tipV); ravana.add(fist);
    if (sd === 1) { // Chandrahas, the curved sword Ravana carried
      var blade = new THREE.Shape(); blade.moveTo(-0.32, 0); blade.quadraticCurveTo(0.55, 4.2, -0.05, 8.6); blade.lineTo(-0.2, 8.9); blade.quadraticCurveTo(0.2, 4.2, -0.72, 0); blade.closePath();
      var sword = new THREE.Group(); sword.position.copy(tipV); sword.rotation.set(0.2, 0, -0.55); ravana.add(sword);
      sword.add(new THREE.Mesh(new THREE.ExtrudeGeometry(blade, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.05, bevelSegments: 2, curveSegments: 16 }),
        new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 1, roughness: 0.12, emissive: 0x331a08, emissiveIntensity: 0.6 })));
      var guard = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 8, 24), crownGold); guard.rotation.x = Math.PI / 2; sword.add(guard);
      var hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 12), crownGold); hilt.position.y = -0.7; sword.add(hilt);
    }
  });

  var faceGeo = lathe([[0, -1.15], [0.42, -1.06], [0.68, -0.78], [0.8, -0.32], [0.84, 0.1], [0.8, 0.5], [0.62, 0.85], [0.32, 1.04], [0, 1.08]]);
  var noseGeo = new THREE.ConeGeometry(0.13, 0.5, 12), eyeGeo = new THREE.SphereGeometry(0.13, 16, 8), browGeo = new THREE.BoxGeometry(0.42, 0.07, 0.12);
  var mustGeo = new THREE.TorusGeometry(0.34, 0.055, 8, 24, Math.PI * 0.95), tilakGeo = new THREE.BoxGeometry(0.46, 0.028, 0.02), hoopGeo = new THREE.TorusGeometry(0.22, 0.04, 10, 28);
  var tierA = new THREE.CylinderGeometry(0.78, 0.86, 0.32, 32), tierB = new THREE.CylinderGeometry(0.6, 0.76, 0.34, 32), tierC = new THREE.CylinderGeometry(0.36, 0.58, 0.4, 32);
  var spireGeo = new THREE.ConeGeometry(0.3, 1.1, 20), spikeGeo = new THREE.ConeGeometry(0.09, 0.55, 10), plateGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.05, 6), gemGeo = new THREE.SphereGeometry(0.08, 12, 8);
  var ash = hot(1.3, 1.25, 1.15);
  // Ten heads, in fighting order: 1–8 in pairs from the outside in, 9 in the centre, ego (10) above and behind it.
  // Heads 2 and 4 sit further out, right of the palace tower, so it does not hide them (desktop and phone views);
  // head 1 matches head 2's height (any further out, it leaves a phone's screen); head 10 sits high enough that the centre
  // head's crown does not cover its face.
  var HP = [[-7.6, 2.1, -1.6, 0.86], [8.4, 2.1, -1.6, 0.86], [-5.8, -0.35, -1.0, 0.92], [9.6, -0.5, -1.0, 0.92], [-3.9, 0.05, -0.5, 0.98], [3.9, 0.05, -0.5, 0.98], [-1.95, 0.3, -0.15, 1.04], [1.95, 0.3, -0.15, 1.04], [0, 0.4, 0.25, 1.18], [0, 5.3, -1.1, 1.0]];
  // Head pictures: a cut-out that always faces the camera replaces the built head once it has loaded (if it fails to load,
  // the built head stays). Every head shows HEAD_PIC for now; a head's own pictures go in HEAD_IMG (key: head number - 1).
  // Pictures: front, then side (facing left) and back, which show only while a falling head spins (a missing one is skipped).
  // ax, ay: the point the head turns about, at eye level, as a fraction of the picture's width and height from its top left;
  // h: the picture's height in head units (eyes to chin is about 1.3). Each file is downloaded once, however many heads use it.
  var KR = "../../images/rsa/krodha-", HEAD_PIC = [{ src: KR + "front-cutout.webp", ax: 0.5, ay: 0.63, h: 4.75 },
    { src: KR + "side-cutout.webp", ax: 0.384, ay: 0.614, h: 4.88 }, { src: KR + "back-cutout.webp", ax: 0.49, ay: 0.562, h: 5.34 }], HEAD_IMG = {}, picTex = {};
  function loadPic(src) {
    return picTex[src] = picTex[src] || new THREE.TextureLoader().loadAsync(new URL(src, import.meta.url).href).then(function (tx) { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = aniso; return tx; });
  }
  function picView(pic, tx, flip) { // how a sprite shows one picture; flip mirrors it (the side picture, facing right)
    if (flip) { tx = tx.clone(); tx.repeat.x = -1; tx.offset.x = 1; }
    return { map: tx, cx: flip ? 1 - pic.ax : pic.ax, cy: 1 - pic.ay, w: pic.h * tx.image.width / tx.image.height, h: pic.h };
  }
  function showView(h, v) { h.img.material.map = v.map; h.img.center.set(v.cx, v.cy); h.img.scale.set(v.w, v.h, 1); }
  var heads = HP.map(function (q, n) {
    var hd = new THREE.Group(), body = new THREE.Group(), crown = new THREE.Group(); hd.add(body); hd.add(crown);
    hd.position.set(q[0], q[1], q[2]); hd.scale.setScalar(q[3]); hd.rotation.set(0.12, -q[0] * 0.045, 0); // looking down at us
    var face = new THREE.Mesh(faceGeo, bronze); face.scale.z = 0.86; body.add(face);
    var nose = new THREE.Mesh(noseGeo, bronze); nose.position.set(0, -0.08, 0.78); nose.rotation.x = 1.75; body.add(nose);
    var eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.08, 0.03), toneMapped: false });
    [-1, 1].forEach(function (sd) {
      var ey = new THREE.Mesh(eyeGeo, eyeMat); ey.scale.set(1.6, 0.42, 0.4); ey.position.set(sd * 0.3, 0.14, 0.7); ey.rotation.z = sd * -0.3; body.add(ey);
      var br = new THREE.Mesh(browGeo, bronze); br.position.set(sd * 0.3, 0.3, 0.72); br.rotation.z = sd * -0.42; body.add(br);
      var hp = new THREE.Mesh(hoopGeo, crownGold); hp.position.set(sd * 0.86, -0.45, 0); hp.rotation.y = Math.PI / 2; body.add(hp);
    });
    var must = new THREE.Mesh(mustGeo, crownGold); must.position.set(0, -0.5, 0.72); must.rotation.z = 0.08; // a downturned moustache: stern, not smiling body.add(must);
    for (var a = 0; a < 3; a++) { var tl = new THREE.Mesh(tilakGeo, ash); tl.position.set(0, 0.58 + a * 0.08, 0.76 - a * 0.03); body.add(tl); }
    var t1 = new THREE.Mesh(tierA, crownGold); t1.position.y = 0.98; crown.add(t1);
    var t2 = new THREE.Mesh(tierB, crownGold); t2.position.y = 1.3; crown.add(t2);
    var t3 = new THREE.Mesh(tierC, crownGold); t3.position.y = 1.66; crown.add(t3);
    var spire = new THREE.Mesh(spireGeo, crownGold); spire.position.y = 2.4; crown.add(spire);
    var plate = new THREE.Mesh(plateGeo, crownGold); plate.position.set(0, 1.28, 0.74); plate.rotation.x = Math.PI / 2; crown.add(plate);
    var ruby = new THREE.Mesh(gemGeo, hot(3.2, 0.2, 0.3)); ruby.position.set(0, 1.28, 0.8); crown.add(ruby);
    for (var s2 = -2; s2 <= 2; s2++) { var ang = s2 * 0.55, spk = new THREE.Mesh(spikeGeo, crownGold); spk.position.set(Math.sin(ang) * 0.66, 1.68 - Math.abs(s2) * 0.06, Math.cos(ang) * 0.66); spk.rotation.x = 0.25 * Math.cos(ang); spk.rotation.z = -0.25 * Math.sin(ang); crown.add(spk); }
    ravana.add(hd);
    var rec = { g: hd, body: body, crown: crown, eye: eyeMat, state: "idle", fall: 0, cv: new THREE.Vector3(), img: null, views: [] }, pics = HEAD_IMG[n] || HEAD_PIC;
    loadPic(pics[0].src).then(function (tx) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, toneMapped: false, fog: false, alphaTest: 0.1 })); // shown as drawn; alphaTest: see-through parts hide nothing
      sp.position.y = 0.14; // the built eyes' height
      body.clear(); crown.clear(); crown.add(sp); rec.img = sp; // the picture rides in the crown group, so it falls like a crown
      rec.views[0] = picView(pics[0], tx); showView(rec, rec.views[0]);
    }, function () {}); // failed to load: keep the built head
    pics.slice(1).forEach(function (p, k) { // spin order: front, side, back, side mirrored
      loadPic(p.src).then(function (tx) { rec.views[k + 1] = picView(p, tx); if (k === 0) rec.views[3] = picView(p, tx, true); }, function () {});
    });
    return rec;
  });
  var defeated = 0;
  function setHeads(d, cur) {
    var changed = d !== defeated; defeated = d;
    heads.forEach(function (h, n) {
      var gone = n < d && n !== cur;
      h.state = n === cur ? "cur" : gone ? "gone" : "idle";
      h.g.visible = !gone; h.body.visible = true; h.crown.position.set(0, 0, 0); h.crown.rotation.set(0, 0, 0); h.fall = 0;
      if (h.img) showView(h, h.views[0]);
    });
    if (changed) setSun(Math.min(1, d / 10));
  }
  // The blast when a head falls: a fireball and a shockwave ring, over about a second; the glow pass supplies the flash
  // (no extra light: a permanent light would cost every surface on every frame).
  var blastMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.7, 0.45), toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  var blast = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), blastMat), wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 96), blastMat.clone());
  var boom = null;
  blast.visible = wave.visible = false; scene.add(blast); scene.add(wave);
  function blastAt(p) { boom = { t: 0 }; blast.position.copy(p); wave.position.copy(p); blast.visible = wave.visible = true; }
  function stepBlast(dt) {
    if (!boom) return;
    boom.t += dt; var k = boom.t / 1.1;
    if (k >= 1) { blast.visible = wave.visible = false; boom = null; return; }
    blast.scale.setScalar(RS * (0.6 + 2.6 * Math.sqrt(k))); blastMat.opacity = (1 - k) * (1 - k);
    wave.scale.setScalar(RS * (1 + 8 * k)); wave.material.opacity = 1 - k; wave.quaternion.copy(camera.quaternion);
  }
  function headDown(n) { // the head explodes, its crown topples into the sea, and the camera pushes in
    var h = heads[n]; if (!h) return;
    h.g.getWorldPosition(wp);
    shatterAt(wp, 30, RS * 0.9, [bronze, bronze, crownGold], 80, true); spark(wp, 260, 75, [2.8, 1.2, 0.35], 7, 1.3); spark(wp, 80, 30, [3, 2.4, 1.6], 4, 0.8);
    blastAt(wp); shake = reduced ? 0 : 1.4;
    if (opts.sound) opts.sound("boom");
    h.body.visible = false; h.state = "dying"; h.fall = 0; h.cv.set((Math.random() - 0.5) * 0.6, 0.4, 0.6);
    cine = { t: 0, dur: reduced ? 0 : 2.6, target: wp.clone() };
    flash(2.2);
  }
  function stepHeads(dt, t) {
    heads.forEach(function (h, n) {
      if (h.state === "dying") { // the crown falls from Ravana's height into the sea
        h.fall += dt; h.cv.y -= 0.9 * dt; h.crown.position.addScaledVector(h.cv, dt * 10); h.crown.rotation.z += dt * 1.6; h.crown.rotation.x += dt * 0.9;
        if (h.img) { h.img.material.rotation = h.crown.rotation.z; var v = h.views[Math.floor(h.fall * 5) % 4]; if (v) showView(h, v); } // a picture tilts on screen (it ignores its group's rotation) and spins, a quarter-turn every 0.2 s
        h.crown.getWorldPosition(wp);
        if (wp.y < 0 || h.fall > 6) { if (wp.y < 2) { spark(wp, 140, 40, [1.8, 2, 2.2], 6, 1.4); if (opts.sound) opts.sound("splash"); } h.state = "gone"; h.g.visible = false; }
        return;
      }
      if (!h.g.visible) return;
      h.g.rotation.z = Math.sin(t * 0.35 + n) * 0.03;
      var glow = h.state === "cur" ? 3 + 1.3 * Math.sin(t * 3) : 0.5;
      h.eye.color.setRGB(glow * 1.4, glow * 0.24, glow * 0.07);
      if (h.img) { h.img.material.rotation = h.g.rotation.z; h.img.material.color.setScalar(h.state === "cur" ? 0.9 + 0.1 * Math.sin(t * 3) : 0.55); } // the head to beat is lit and pulses (as the built heads' eyes do); the rest are dimmed
    });
  }

  // ---------- the seal: a gold-and-glass lock floating where the page shows the lock ----------
  var seal = new THREE.Group(), sealInner = new THREE.Group(), dial = new THREE.Group(); seal.add(sealInner); sealInner.add(dial); scene.add(seal);
  sealInner.add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.1, 24, 96), crownGold));
  sealInner.add(new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.025, 12, 96), crownGold));
  var glass = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.1, 64), new THREE.MeshPhysicalMaterial({ color: 0x0e2a38, metalness: 0, roughness: 0.06, transmission: small ? 0 : 0.55, thickness: 0.5, ior: 1.5, clearcoat: 1, transparent: true, opacity: 0.94 }));
  glass.rotation.x = Math.PI / 2; sealInner.add(glass);
  var petal = new THREE.Shape(); petal.moveTo(0, 0); petal.quadraticCurveTo(0.26, 0.24, 0, 0.62); petal.quadraticCurveTo(-0.26, 0.24, 0, 0);
  var petalGeo = new THREE.ExtrudeGeometry(petal, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 10 });
  for (k = 0; k < 8; k++) { var pm = new THREE.Mesh(petalGeo, amberGlass), a2 = k * Math.PI / 4 + Math.PI / 8; pm.position.set(Math.sin(a2) * 1.02, Math.cos(a2) * 1.02, -0.05); pm.rotation.z = -a2; sealInner.add(pm); }
  var tick = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.09, 0.02), crownGold, 48);
  for (k = 0; k < 48; k++) { var a3 = k * Math.PI / 24; cm.makeRotationZ(-a3); if (k % 6 === 0) cm.scale(one.set(1.8, 1.8, 1)); cm.setPosition(Math.sin(a3) * 1.78, Math.cos(a3) * 1.78, 0); tick.setMatrixAt(k, cm); }
  dial.add(tick);
  [0, 1, 2, 3].forEach(function (n) { var gm = new THREE.Mesh(gemGeo, hot(3, 0.25, 0.3)), a4 = n * Math.PI / 2; gm.position.set(Math.sin(a4), Math.cos(a4), 0.1); gm.scale.setScalar(1.3); sealInner.add(gm); });
  var sealState = { s: 1, wob: 0, broken: false }, lockRect = null, SEAL_D = 22;
  function lock() { if (sealState.broken) { sealState.broken = false; sealState.s = reduced ? 1 : 0.01; } } // re-forms only after a shatter
  function shatter() { if (sealState.broken || !seal.visible) return; seal.getWorldPosition(wp); shatterAt(wp, 40, seal.scale.x * 1.6, [crownGold, amberGlass, crownGold], 7, false); spark(wp, 120, 9, [2.6, 1.6, 0.6], 0.3, 1); sealState.broken = true; seal.visible = false; flash(1); }
  function deflect() { sealState.wob = 1; seal.getWorldPosition(wp); spark(wp, 50, 5, [2.4, 0.3, 0.2], 0.25, 1); }

  // ---------- arrows: a shaft of light with a trail ----------
  var arrows = [], up = new THREE.Vector3(0, 1, 0);
  function makeArrow() {
    var g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2, 8), hot(3.4, 2.4, 1.2)));
    var head = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 10), hot(4, 3.6, 3)); head.position.y = 1.15; g.add(head);
    var fl = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4), hot(2.4, 0.5, 0.2)); fl.position.y = -0.95; fl.rotation.x = Math.PI; g.add(fl);
    g.visible = false; scene.add(g); return g;
  }
  var a1 = new THREE.Vector3(), am = new THREE.Vector3(), adir = new THREE.Vector3();
  function arrow(fx, fy, done) {
    var g = arrows.filter(function (x) { return !x.live; })[0]; if (!g) { g = { m: makeArrow(), live: false }; arrows.push(g); }
    g.from = ndcTo(fx, fy, 6, new THREE.Vector3()); g.m.position.copy(g.from); g.t = 0; g.dur = 0.3; g.done = done; g.live = true; g.m.visible = true;
  }
  function stepArrows(dt) {
    arrows.forEach(function (g) {
      if (!g.live) return;
      g.t += dt / g.dur; var t = Math.min(1, g.t);
      seal.getWorldPosition(a1); am.copy(g.from).lerp(a1, 0.5); am.y += 2.5;
      var b = (1 - t) * (1 - t), c = 2 * t * (1 - t), d = t * t;
      var px = b * g.from.x + c * am.x + d * a1.x, py = b * g.from.y + c * am.y + d * a1.y, pz = b * g.from.z + c * am.z + d * a1.z;
      adir.set(px - g.m.position.x, py - g.m.position.y, pz - g.m.position.z);
      g.m.position.set(px, py, pz); if (adir.lengthSq() > 1e-8) g.m.quaternion.setFromUnitVectors(up, adir.normalize());
      for (var k = 0; k < 6; k++) emit(px, py, pz, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 2.4, 1.4, 0.5, 0.12, 0.7, 2.4, 0);
      if (t >= 1) { g.live = false; g.m.visible = false; if (g.done) g.done(); }
    });
  }

  // ---------- post-processing ----------
  var composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  var bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 1.6); composer.addPass(bloom); composer.addPass(new OutputPass());
  var punch = 0, shake = 0, cine = null, intro = null;
  function flash(s) { punch = Math.max(punch, (s || 1) * 0.3); shake = reduced ? 0 : Math.max(shake, 0.5); }

  function setSun(p) { // p = heads defeated / 10: the sun climbs, the storm and fires fade
    sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(89.3 - p * 8), THREE.MathUtils.degToRad(-166));
    su.sunPosition.value.copy(sunDir); su.turbidity.value = 8 - p * 3;
    sunLight.position.copy(sunDir).multiplyScalar(300);
    envScene.add(sky); if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene); scene.add(sky); scene.environment = envRT.texture;
    water.material.uniforms.sunDirection.value.copy(sunDir).normalize();
    clouds.material.uniforms.uSun.value.copy(sunDir); clouds.material.uniforms.uStorm.value = 1 - p * 0.8;
    cityLight.intensity = 9000 * (1 - p * 0.6); rimLight.intensity = 2.2 * (1 - p * 0.5);
  }
  defeated = opts.defeated || 0; setSun(Math.min(1, defeated / 10));

  var W = 0, H = 0;
  function resize(w, h) {
    if (w === W && h === H) return; W = w; H = h;
    camera.aspect = w / h; camera.fov = w / h < 1 ? 66 : 50; camera.updateProjectionMatrix();
    ravana.position.y = w / h < 1 ? 205 : 250;
    renderer.setSize(w, h, false); composer.setSize(w, h); composer.setPixelRatio(renderer.getPixelRatio());
  }
  var tmp = new THREE.Vector3(), dir = new THREE.Vector3();
  function ndcTo(fx, fy, dist, out) { tmp.set(fx * 2 - 1, -(fy * 2 - 1), 0.5).unproject(camera); dir.copy(tmp).sub(camera.position).normalize(); return out.copy(camera.position).addScaledVector(dir, dist); }
  function placeSeal(dt, t) {
    if (!lockRect || sealState.broken) { seal.visible = false; return; }
    seal.visible = true;
    var tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    ndcTo(lockRect.x, lockRect.y, SEAL_D, seal.position);
    var size = lockRect.h * 2 * SEAL_D * tanH / 3.8; // the seal, with its dial, is about 3.8 units across
    sealState.s += (1 - sealState.s) * Math.min(1, dt * 7);
    seal.scale.setScalar(size * sealState.s);
    seal.quaternion.copy(camera.quaternion);
    sealState.wob *= 0.9;
    sealInner.rotation.set(Math.sin(t * 0.7) * 0.12 + sealState.wob * Math.sin(t * 40) * 0.3, Math.cos(t * 0.5) * 0.15, sealState.wob * Math.sin(t * 33) * 0.2);
    dial.rotation.z = -t * 0.15;
  }

  var clock = 0, last = 0, slow = 0, age = 0, win3 = [], win3sum = 0, curPos = new THREE.Vector3(), curLook = new THREE.Vector3();
  function render(t, lr, w, h) {
    if (!alive) return;
    resize(w, h); lockRect = lr;
    var rdt = last ? (t - last) / 1000 : 0.016, dt = Math.min(0.1, rdt); last = t;
    if (!reduced) clock += dt;
    // Auto quality: judged on the average frame time over the last 3 seconds, after a 4-second warm-up (the first frames
    // are always slow while the graphics card prepares shaders), ignoring one-off pauses such as a tab switch.
    // Slow (under 20 frames a second): lower the resolution; still slow at the lowest: hand back to the lighter scene.
    // ?gfx=high turns the hand-back off.
    age += rdt;
    if (!reduced && age > 4 && rdt < 0.5) { win3.push(rdt); win3sum += rdt; while (win3sum > 3) win3sum -= win3.shift(); }
    if (win3sum > 2.9 && win3sum / win3.length > 0.15 && !opts.force) { giveUp(); return; } // hopeless (under ~7 frames a second): switch at once
    if (win3sum > 2.9 && win3sum / win3.length > 0.05) { win3 = []; win3sum = 0; slow = 3; } else slow = 0;
    if (slow > 2.5) {
      slow = 0;
      if (quality > 0.61) { quality = Math.max(0.6, quality * 0.75); renderer.setPixelRatio(quality); composer.setPixelRatio(quality); W = 0; resize(w, h); }
      else if (!opts.force) { giveUp(); return; }
    }
    var ct = reduced ? 0 : clock;
    // camera: gentle drift, a fly-in when the mode opens, and a push toward a falling head
    curPos.set(camBase.x + Math.sin(ct * 0.05) * 2.5, camBase.y + Math.sin(ct * 0.08) * 0.6, camBase.z); curLook.copy(camLook);
    if (intro) { intro.t += dt / intro.dur; var e = ease(Math.min(1, intro.t)); curPos.lerpVectors(intro.from, curPos, e); curLook.lerpVectors(intro.look, curLook, e); if (intro.t >= 1) intro = null; }
    if (cine) { cine.t += cine.dur ? dt / cine.dur : 1; var c2 = Math.sin(Math.min(1, cine.t) * Math.PI); c2 *= c2; curPos.lerp(cine.target, 0.1 * c2); curLook.lerp(cine.target, 0.55 * c2); if (cine.t >= 1) cine = null; }
    camera.position.copy(curPos); camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake;
    camera.lookAt(curLook); camera.updateMatrixWorld(); shake *= 0.88;
    water.material.uniforms.time.value = ct * 0.6;
    clouds.material.uniforms.uT.value = ct; clouds.material.uniforms.uCam.value.copy(camera.position);
    beacon.scale.setScalar(1 + 0.15 * Math.sin(ct * 2));
    var slowmo = cine && cine.t < 0.5 ? 0.35 : 1; // the first moments of a head falling play in slow motion
    flames.forEach(function (f, n) { f.scale.set(1, 0.8 + 0.35 * Math.sin(ct * 7 + n * 1.7), 1); });
    placeStones(ct); stepHeads(dt * slowmo, ct); placeSeal(dt, ct); stepArrows(dt); stepShards(dt * slowmo); stepBlast(dt * slowmo);
    if (!reduced) ambientEmbers(dt);
    stepParticles(dt * slowmo);
    bloom.strength = 0.5 + punch; punch *= 0.9;
    composer.render();
  }
  function headScreen(n) { var h = heads[n]; if (!h) return null; h.g.getWorldPosition(wp); wp.project(camera); return { x: (wp.x + 1) / 2, y: (1 - wp.y) / 2 }; }
  function startIntro() { if (!reduced) intro = { t: 0, dur: 3.6, from: new THREE.Vector3(-30, 70, 230), look: new THREE.Vector3(24, 110, -560) }; }

  // Shutting down (too slow, or the graphics context was lost): any arrow still in the air lands at once, so the game
  // never waits for an animation that will not finish.
  function giveUp() { alive = false; arrows.forEach(function (g) { if (g.live) { g.live = false; g.m.visible = false; if (g.done) g.done(); } }); if (opts.onLost) opts.onLost(); }
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); giveUp(); });
  return { render: render, setRavana: function (v) { ravana.visible = v; }, setHeads: setHeads, headDown: headDown, headScreen: headScreen, hit: function () { flash(0.9); },
    lock: lock, shatter: shatter, deflect: deflect, arrow: arrow, intro: startIntro, ok: function () { return alive; } };
}
