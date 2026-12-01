// BREAK RSA, Siege of Lanka in 3D (loaded by rsa.js only when that mode opens; WebGL2 + Three.js 0.170.0, vendored).
// A physically based sky and sun, a reflective ocean, golden Lanka with lit windows on Trikuta's peaks, Ram Setu's
// floating stones, sun-lit clouds, embers, and Ravana's ten heads as obsidian-and-gold sculptures. Bloom and filmic
// tone mapping on top. All geometry is generated here: no model files. If anything fails, rsa.js keeps its 2D scene.
import * as THREE from "../vendor/three-0.170.0/three.module.min.js";
import { Sky } from "../vendor/three-0.170.0/objects/Sky.js";
import { Water } from "../vendor/three-0.170.0/objects/Water.js";
import { EffectComposer } from "../vendor/three-0.170.0/postprocessing/EffectComposer.js";
import { RenderPass } from "../vendor/three-0.170.0/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "../vendor/three-0.170.0/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "../vendor/three-0.170.0/postprocessing/OutputPass.js";

// ---------- small helpers ----------
function hash(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  var a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y) { var s = 0, a = 0.5; for (var i = 0; i < 5; i++) { s += a * vnoise(x, y); x *= 2.03; y *= 2.03; a *= 0.5; } return s; }
function gauss(dx, dz, w) { return Math.exp(-(dx * dx + dz * dz) / (w * w)); }
function canvasTex(w, h, draw) { var c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

// Water normal map, drawn from noise (the usual photo texture is not needed).
function waterNormals() {
  var N = 256, c = document.createElement("canvas"); c.width = c.height = N;
  var g = c.getContext("2d"), img = g.createImageData(N, N), h = new Float32Array(N * N), x, y;
  for (y = 0; y < N; y++) for (x = 0; x < N; x++) { // tileable: sample noise on a torus-like wrap
    var u = x / N, v = y / N;
    h[y * N + x] = fbm(Math.cos(u * 6.283) * 2 + 9, Math.sin(u * 6.283) * 2 + Math.cos(v * 6.283) * 2) * 0.6 + fbm(Math.sin(v * 6.283) * 4 + 3, Math.cos(u * 6.283) * 4) * 0.4;
  }
  for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
    var dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    var nx = -dx * 6, ny = -dy * 6, nz = 1, l = Math.hypot(nx, ny, nz), i = (y * N + x) * 4;
    img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Sun-lit cloud dome: clouds projected onto a plane overhead, so they converge to the horizon like real ones.
var CLOUD_VS = "varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
var CLOUD_FS = [
  "uniform float uT,uStorm;uniform vec3 uSun,uCam;varying vec3 vW;",
  "float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
  "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}",
  "float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}",
  "void main(){vec3 d=normalize(vW-uCam);if(d.y<.01)discard;vec2 q=d.xz/(d.y+.08)*.9+vec2(uT*.004,uT*.002);",
  " float storm=smoothstep(-.2,.5,d.x)*smoothstep(.2,-.6,d.z)*uStorm;float den=fbm(q)+storm*.25;",
  " float cov=smoothstep(.52,.92,den)*smoothstep(.01,.08,d.y);if(cov<.01)discard;",
  " float lit=clamp((den-fbm(q+uSun.xz*.08))*3.+.4,0.,1.),sf=pow(max(dot(d,uSun),0.),6.);",
  " vec3 c=mix(vec3(.05,.07,.1),vec3(.5,.42,.4),lit*.55)+vec3(1.,.55,.25)*lit*(.22+sf*.9);",
  " c=mix(c,vec3(.25,.05,.03),storm*.5);gl_FragColor=vec4(c,cov*.8);}"
].join("\n");

export function create(canvas, opts) {
  opts = opts || {};
  var reduced = !!opts.reduced, alive = true;
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: "high-performance" });
  if (!renderer.capabilities.isWebGL2) throw new Error("WebGL2 needed");
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.3;
  var small = Math.min(window.innerWidth, window.innerHeight) < 600;
  var quality = small ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
  renderer.setPixelRatio(quality);

  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x3a2a2a, 0.0016);
  var camera = new THREE.PerspectiveCamera(50, 1, 0.5, 20000);
  var camBase = new THREE.Vector3(0, 7, 34), camLook = new THREE.Vector3(14, 10, -120);

  // ---- sky, sun and the environment map that makes gold and glass reflect it ----
  var sky = new Sky(); sky.scale.setScalar(10000);
  var su = sky.material.uniforms; su.turbidity.value = 8; su.rayleigh.value = 3; su.mieCoefficient.value = 0.005; su.mieDirectionalG.value = 0.86;
  var sunDir = new THREE.Vector3(), pmrem = new THREE.PMREMGenerator(renderer), envRT = null, envScene = new THREE.Scene();
  var sunLight = new THREE.DirectionalLight(0xffb27a, 3.2); scene.add(sunLight);
  scene.add(new THREE.HemisphereLight(0x5d7fa3, 0x0a0705, 0.55));
  function setSun(p) { // p = heads defeated / 10: the sun climbs and the storm thins
    sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(89.3 - p * 8), THREE.MathUtils.degToRad(-166));
    su.sunPosition.value.copy(sunDir); su.turbidity.value = 8 - p * 3;
    sunLight.position.copy(sunDir).multiplyScalar(300);
    scene.add(sky); envScene.add(sky);
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene); scene.add(sky); scene.environment = envRT.texture;
    if (water) water.material.uniforms.sunDirection.value.copy(sunDir).normalize();
    clouds.material.uniforms.uSun.value.copy(sunDir); clouds.material.uniforms.uStorm.value = 1 - p * 0.8;
    cityLight.intensity = 9000 * (1 - p * 0.6);
  }

  // ---- clouds ----
  var clouds = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.ShaderMaterial({ vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
      uniforms: { uT: { value: 0 }, uStorm: { value: 1 }, uSun: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() } } }));
  clouds.renderOrder = -1; scene.add(clouds);

  // ---- ocean ----
  var water = new Water(new THREE.PlaneGeometry(10000, 10000), {
    textureWidth: small ? 256 : 512, textureHeight: small ? 256 : 512, waterNormals: waterNormals(), sunDirection: new THREE.Vector3(),
    sunColor: 0xffd2a0, waterColor: 0x02161d, distortionScale: 2.6, fog: true });
  water.rotation.x = -Math.PI / 2; scene.add(water);

  // ---- Lanka: Trikuta's three peaks ----
  var rock = new THREE.MeshStandardMaterial({ color: 0x2b1f17, roughness: 0.92, metalness: 0.05 });
  var mg = new THREE.PlaneGeometry(260, 180, 160, 110); mg.rotateX(-Math.PI / 2);
  var pos = mg.attributes.position;
  for (var i = 0; i < pos.count; i++) {
    var x = pos.getX(i), z = pos.getZ(i);
    var hgt = 46 * gauss(x + 48, z + 6, 30) + 70 * gauss(x, z + 14, 32) + 44 * gauss(x - 50, z + 4, 28) + 20 * gauss(x, z, 90);
    hgt *= 0.8 + 0.4 * fbm(x * 0.03 + 5, z * 0.03);
    hgt += 5 * (fbm(x * 0.12, z * 0.12) - 0.5) * Math.min(1, hgt / 10);
    pos.setY(i, hgt - 4 * (1 - Math.min(1, hgt / 6)));
  }
  mg.computeVertexNormals();
  var mountain = new THREE.Mesh(mg, rock); mountain.position.set(80, 0, -300); scene.add(mountain);

  // ---- the golden city: a terrace, walls and temple towers (shikharas) with lit windows ----
  var gold = new THREE.MeshStandardMaterial({ color: 0xffc46b, metalness: 1, roughness: 0.28 });
  var winTex = canvasTex(64, 128, function (g, w, h) {
    g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
    for (var y = 6; y < h - 10; y += 9) for (var x = 3; x < w; x += 8) if (hash(x, y) > 0.55) { g.fillStyle = hash(y, x) > 0.5 ? "#ffcf7a" : "#ff9a3c"; g.fillRect(x, y, 3, 4); }
  });
  winTex.wrapS = THREE.RepeatWrapping; winTex.repeat.set(4, 1);
  var towerMat = new THREE.MeshStandardMaterial({ color: 0xffc46b, metalness: 1, roughness: 0.3, emissive: 0xffa040, emissiveMap: winTex, emissiveIntensity: 2.2 });
  var prof = [[1, 0], [1, 0.14], [0.9, 0.16], [0.9, 0.36], [0.82, 0.55], [0.66, 0.74], [0.42, 0.89], [0.18, 0.97], [0.07, 1], [0.12, 1.03], [0.05, 1.07], [0, 1.14]].map(function (q) { return new THREE.Vector2(q[0], q[1]); });
  var towerGeo = new THREE.LatheGeometry(prof, 16);
  var city = new THREE.Group(); city.position.set(80, 0, -250); scene.add(city);
  var terrace = new THREE.Mesh(new THREE.BoxGeometry(130, 7, 34), new THREE.MeshStandardMaterial({ color: 0x6b4a22, metalness: 0.6, roughness: 0.5 })); terrace.position.y = 3.5; city.add(terrace);
  var wall = new THREE.Mesh(new THREE.BoxGeometry(134, 4, 2), gold); wall.position.set(0, 9, 16); city.add(wall);
  for (var k = 0; k < 15; k++) {
    var tw = new THREE.Mesh(towerGeo, towerMat), hh = 16 + 26 * hash(k, 3) + 22 * Math.exp(-Math.pow((k - 7) / 3.2, 2));
    tw.scale.set(3 + 2 * hash(k, 7), hh, 3 + 2 * hash(k, 7)); tw.position.set((k - 7) * 8.4 + (hash(k, 1) - 0.5) * 3, 7, (hash(k, 9) - 0.5) * 14); city.add(tw);
  }
  var cityLight = new THREE.PointLight(0xff5a1f, 9000, 0, 2); cityLight.position.set(80, 30, -230); scene.add(cityLight);

  // ---- Ram Setu: floating stones from the near shore to Lanka ----
  var stoneGeo = new THREE.DodecahedronGeometry(1.6, 1), sp = stoneGeo.attributes.position;
  for (i = 0; i < sp.count; i++) { var v = new THREE.Vector3().fromBufferAttribute(sp, i); v.multiplyScalar(0.8 + 0.35 * vnoise(v.x * 2 + 5, v.y * 2 + v.z)); v.y *= 0.55; sp.setXYZ(i, v.x, v.y, v.z); }
  stoneGeo.computeVertexNormals();
  var STONES = 150 * 3, stones = new THREE.InstancedMesh(stoneGeo, new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.85, metalness: 0.05 }), STONES);
  var sdata = [], m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), sv = new THREE.Vector3();
  for (i = 0; i < 150; i++) {
    var u = i / 149, bx = (1 - u) * (1 - u) * -34 + 2 * u * (1 - u) * -14 + u * u * 40, bz = (1 - u) * (1 - u) * 22 + 2 * u * (1 - u) * -100 + u * u * -222;
    for (var j = -1; j <= 1; j++) sdata.push({ x: bx + j * 3.4 + (hash(i, j) - 0.5) * 1.2, z: bz + (hash(j, i) - 0.5) * 1.5, r: hash(i * 3, j) * 6.28, s: 0.8 + 0.5 * hash(i, j * 7), ph: hash(i, j + 9) * 6.28 });
  }
  scene.add(stones);
  function placeStones(t) {
    for (var n = 0; n < sdata.length; n++) {
      var d = sdata[n];
      qq.setFromEuler(new THREE.Euler(0.1 * Math.sin(t * 0.6 + d.ph), d.r, 0.08 * Math.cos(t * 0.5 + d.ph)));
      m4.compose(sv.set(d.x, 0.25 + 0.25 * Math.sin(t * 0.8 + d.ph), d.z), qq, new THREE.Vector3(d.s, d.s, d.s)); stones.setMatrixAt(n, m4);
    }
    stones.instanceMatrix.needsUpdate = true;
  }

  // ---- embers rising from Lanka, and a few drifting close to us ----
  var dot = canvasTex(32, 32, function (g) { var r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, "#fff"); r.addColorStop(0.3, "rgba(255,190,110,.9)"); r.addColorStop(1, "rgba(255,120,40,0)"); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
  function emberCloud(n, box, size) {
    var g = new THREE.BufferGeometry(), a = new Float32Array(n * 3);
    for (var e = 0; e < n; e++) { a[e * 3] = box[0] + Math.random() * box[1]; a[e * 3 + 1] = Math.random() * box[3]; a[e * 3 + 2] = box[4] + Math.random() * box[5]; }
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    var p = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, size: size, color: 0xffa860, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    p.userData.box = box; scene.add(p); return p;
  }
  var embers = [emberCloud(700, [10, 140, 0, 110, -330, 110], 1.6), emberCloud(140, [-50, 110, 0, 40, -110, 100], 0.45)];
  function moveEmbers(dt) {
    embers.forEach(function (p) {
      var a = p.geometry.attributes.position.array, b = p.userData.box;
      for (var e = 0; e < a.length; e += 3) { a[e + 1] += dt * (3 + (e % 7)); a[e] += Math.sin(a[e + 1] * 0.05 + e) * dt * 0.8; if (a[e + 1] > b[3]) a[e + 1] = 0; }
      p.geometry.attributes.position.needsUpdate = true;
    });
  }

  // ---- Ravana's ten heads: obsidian masks, gold crowns, ember eyes ----
  var obsidian = new THREE.MeshPhysicalMaterial({ color: 0x07090d, roughness: 0.16, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 });
  var crownGold = new THREE.MeshStandardMaterial({ color: 0xffc46b, metalness: 1, roughness: 0.22 });
  var faceGeo = new THREE.SphereGeometry(1, 48, 32), coneGeo = new THREE.ConeGeometry(0.12, 1, 14), eyeGeo = new THREE.SphereGeometry(0.13, 16, 8);
  var bandGeo = new THREE.CylinderGeometry(0.66, 0.76, 0.42, 40, 1, true), ringGeo = new THREE.TorusGeometry(0.15, 0.035, 10, 28), rimGeo = new THREE.TorusGeometry(0.72, 0.06, 12, 48);
  var heads = [];
  for (k = 0; k < 10; k++) {
    var hd = new THREE.Group(), inner = new THREE.Group(); hd.add(inner);
    var face = new THREE.Mesh(faceGeo, obsidian); face.scale.set(0.78, 1, 0.7); inner.add(face);
    var eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.1, 0.04), toneMapped: false, transparent: true });
    [-1, 1].forEach(function (sd) { var ey = new THREE.Mesh(eyeGeo, eyeMat); ey.scale.set(1.7, 0.42, 0.4); ey.position.set(sd * 0.3, 0.1, 0.62); ey.rotation.z = sd * -0.3; inner.add(ey);
      var er = new THREE.Mesh(ringGeo, crownGold); er.position.set(sd * 0.8, -0.1, 0); er.rotation.y = Math.PI / 2; inner.add(er); });
    var band = new THREE.Mesh(bandGeo, crownGold); band.position.y = 0.86; inner.add(band);
    var rim = new THREE.Mesh(rimGeo, crownGold); rim.position.y = 0.68; rim.rotation.x = Math.PI / 2; rim.scale.set(1.05, 0.92, 1); inner.add(rim);
    [[-1.05, 0.5], [-0.55, 0.72], [0, 1], [0.55, 0.72], [1.05, 0.5]].forEach(function (c) {
      var sp2 = new THREE.Mesh(coneGeo, crownGold); sp2.scale.set(1, c[1], 1); sp2.position.set(Math.sin(c[0]) * 0.66, 1.07 + c[1] / 2, Math.cos(c[0]) * 0.66 * 0.9); inner.add(sp2);
    });
    var gem = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.2, 0.3), toneMapped: false })); gem.position.set(0, 0.88, 0.72); inner.add(gem);
    hd.userData = { eye: eyeMat, state: "idle", fade: 1 }; hd.visible = false; scene.add(hd); heads.push(hd);
  }
  var defeated = 0, current = 0;
  function setHeads(d, cur) {
    var changed = d !== defeated; defeated = d; current = cur;
    heads.forEach(function (h, n) { h.userData.state = n === cur ? "cur" : n < d ? "gone" : "idle"; if (h.userData.state === "gone") h.userData.fade = 0; else if (h.userData.fade < 1 && h.userData.state !== "dying") h.userData.fade = 1; });
    if (changed) setSun(Math.min(1, d / 10));
  }
  function headDown(n) { var h = heads[n]; if (h) { h.userData.state = "dying"; } flash(1.2); }

  // ---- post-processing: bloom on bright gold, embers and eyes ----
  var composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  var bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 1.6); composer.addPass(bloom); composer.addPass(new OutputPass());
  var punch = 0, shake = 0;
  function flash(s) { punch = Math.max(punch, s || 1); shake = reduced ? 0 : Math.max(shake, 0.6); }

  setSun(Math.min(1, (opts.defeated || 0) / 10)); defeated = opts.defeated || 0;

  var W = 0, H = 0;
  function resize(w, h) {
    if (w === W && h === H) return; W = w; H = h;
    camera.aspect = w / h; camera.fov = w / h < 1 ? 68 : 50; camera.updateProjectionMatrix();
    renderer.setSize(w, h, false); composer.setSize(w, h); composer.setPixelRatio(renderer.getPixelRatio());
  }

  // Heads sit exactly where the page's (hidden) layout puts them: screen rectangles in, 3D positions out.
  var tmp = new THREE.Vector3(), dir = new THREE.Vector3();
  function placeHeads(rects, dt) {
    var tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), D = 70;
    heads.forEach(function (h, n) {
      var r = rects && rects[n], st = h.userData;
      if (!r) { h.visible = false; return; }
      if (st.state === "dying") { st.fade -= dt * 0.9; if (st.fade <= 0) { st.fade = 0; st.state = "gone"; } }
      h.visible = st.fade > 0.01;
      if (!h.visible) return;
      tmp.set(r.x * 2 - 1, -(r.y * 2 - 1), 0.5).unproject(camera); dir.copy(tmp).sub(camera.position).normalize();
      var s = (r.h * 2 * D * tanH) / 3.1 * (camera.aspect < 1 ? 1.35 : 1); // a little larger on tall phone screens
      h.position.copy(camera.position).addScaledVector(dir, D);
      h.position.y += s * 0.55 + (1 - st.fade) * s * 1.5; // rect centre is above the face centre; dying heads rise
      h.scale.setScalar(s * (0.9 + 0.1 * st.fade));
      h.lookAt(camera.position);
      h.children[0].rotation.y = Math.sin(clock * 0.4 + n) * 0.08;
      var hot = st.state === "cur" ? 3 + 1.2 * Math.sin(clock * 3) : 0.55;
      st.eye.color.setRGB(hot * 1.4, hot * 0.25, hot * 0.08); st.eye.opacity = st.fade;
      h.children[0].scale.setScalar(st.fade);
    });
  }

  var clock = 0, last = 0, slow = 0;
  function render(t, rects, w, h) {
    if (!alive) return;
    resize(w, h);
    var dt = last ? Math.min(0.1, (t - last) / 1000) : 0.016; last = t;
    if (!reduced) clock += dt;
    // auto quality: if frames stay slow, drop resolution, then the water's reflection detail
    if (dt > 0.028) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 50) { slow = 0; quality = Math.max(0.6, quality * 0.8); renderer.setPixelRatio(quality); composer.setPixelRatio(quality); W = 0; resize(w, h); }
    var ct = reduced ? 0 : clock;
    camera.position.set(camBase.x + Math.sin(ct * 0.05) * 2.5 + (Math.random() - 0.5) * shake, camBase.y + Math.sin(ct * 0.08) * 0.6 + (Math.random() - 0.5) * shake, camBase.z);
    camera.lookAt(camLook); camera.updateMatrixWorld();
    shake *= 0.88;
    water.material.uniforms.time.value = ct * 0.6;
    clouds.material.uniforms.uT.value = ct; clouds.material.uniforms.uCam.value.copy(camera.position);
    placeStones(ct); if (!reduced) moveEmbers(dt);
    placeHeads(rects, dt);
    bloom.strength = 0.5 + punch; punch *= 0.9;
    composer.render();
  }

  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); alive = false; if (opts.onLost) opts.onLost(); });
  return { render: render, setHeads: setHeads, headDown: headDown, hit: function () { flash(0.9); }, ok: function () { return alive; } };
}
