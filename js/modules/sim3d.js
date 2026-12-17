// =====================================================================
//  المحاكاة ثلاثية الأبعاد — للصلاة والعمرة والحج فقط
//  مشاهد إجرائية خفيفة (بلا نماذج خارجية) مبنية بـ three.js:
//   • الصلاة: مصلٍّ داخل مسجد يؤدي ركعتين بحركات دقيقة + منظور المصلي نفسه
//   • العمرة: المسجد الحرام والكعبة والمطاف والمسعى، وحاج يطوف ويسعى
//   • الحج: خريطة المشاعر (منى، مزدلفة، عرفات) ومحطات تفصيلية لكل نسك
//  أوضاع الكاميرا: جولة موجّهة، مدار حر، الدخول إلى المشهد (منظور الشخص الأول)
//  الأداء: InstancedMesh للحشود، تقليل دقة العرض تلقائياً للحفاظ على 60 إطاراً
// =====================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { $, $$, esc, arNum, store } from '../core/util.js';
import { t } from '../core/i18n.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = (k) => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
const lerp = THREE.MathUtils.lerp;

// ---------------------------------------------------------------------
//  المحرّك
// ---------------------------------------------------------------------
class Engine {
  constructor(host) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(devicePixelRatio || 1, 1.75);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    host.prepend(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.05, 6000);
    this.scene = new THREE.Scene();
    this.clock = { last: performance.now(), paused: false, getDelta() { const n = performance.now(), d = (n - this.last) / 1000; this.last = n; return this.paused ? 0 : d; }, stop() { this.paused = true; }, start() { this.paused = false; this.last = performance.now(); } };
    this.orbit = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbit.enableDamping = true; this.orbit.dampingFactor = .08;
    this.orbit.maxPolarAngle = Math.PI * .495;
    this.mode = 'guided';
    this.fp = new FirstPerson(this);
    this.fly = null;
    this.updaters = new Set();
    this.frames = 0; this.fpsT = 0; this.fps = 60;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.resize();
    this.running = true;
    const loop = () => { if (!this.running) return; this.raf = requestAnimationFrame(loop); this.tick(); };
    loop();
  }
  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix();
  }
  tick() {
    const dt = Math.min(this.clock.getDelta(), .1);
    for (const u of this.updaters) u(dt);
    if (this.fly) {
      const f = this.fly; f.t += dt / f.dur; const k = ease(Math.min(1, f.t));
      this.camera.position.lerpVectors(f.p0, f.p1, k);
      this.orbit.target.lerpVectors(f.t0, f.t1, k);
      if (f.t >= 1) this.fly = null;
    }
    if (this.mode === 'fp') this.fp.update(dt);
    else if (this.mode === 'eyes' && this.eyes) this.eyes(this.camera);
    else { if (this.follow && this.mode === 'guided') this.follow(); this.orbit.update(); if (this.mode !== 'orbit' || this.fly) this.camera.lookAt(this.orbit.target); }
    this.renderer.render(this.scene, this.camera);
    // قياس الإطارات وتكييف الدقة
    this.frames++; this.fpsT += dt;
    if (this.fpsT >= 1) {
      this.fps = Math.round(this.frames / this.fpsT); this.frames = 0; this.fpsT = 0;
      if (this.fps < 42 && this.dpr > .8) { this.dpr = Math.max(.8, this.dpr - .2); this.renderer.setPixelRatio(this.dpr); this.resize(); }
      else if (this.fps > 58 && this.dpr < Math.min(devicePixelRatio, 1.75)) { this.dpr = Math.min(devicePixelRatio, 1.75, this.dpr + .1); this.renderer.setPixelRatio(this.dpr); this.resize(); }
      this.onFps?.(this.fps);
    }
  }
  flyTo(pos, target, dur = 1.6) {
    this.fly = { p0: this.camera.position.clone(), p1: pos.clone(), t0: this.orbit.target.clone(), t1: target.clone(), t: 0, dur };
  }
  setMode(m) {
    this.mode = m;
    this.orbit.enabled = m === 'orbit' || m === 'guided';
    this.fp.enable(m === 'fp');
    this.host.classList.toggle('fp', m === 'fp');
  }
  clear() {
    this.updaters.clear(); this.follow = null; this.eyes = null;
    this.scene.traverse(o => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { x.map?.dispose?.(); x.dispose?.(); }); });
    this.scene.clear();
    this.scene.fog = null;
  }
  dispose() {
    this.running = false; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.fp.enable(false);
    this.clear(); this.renderer.dispose(); this.renderer.domElement.remove();
  }
}

// منظور الشخص الأول: سحب للنظر، WASD/الأسهم للحركة، عصا تحكم للمس
class FirstPerson {
  constructor(eng) {
    this.e = eng; this.yaw = 0; this.pitch = 0; this.keys = new Set(); this.joy = { x: 0, y: 0 }; this.speed = 2.2; this.eye = 1.65;
    this.ground = () => 0; this.bounds = 1e9;
    const el = eng.renderer.domElement;
    let drag = null;
    this.onDown = (e) => { if (!this.on) return; drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture?.(e.pointerId); };
    this.onMove = (e) => {
      if (!this.on) return;
      if (document.pointerLockElement === el) { this.look(e.movementX, e.movementY); return; }
      if (!drag) return; this.look(e.clientX - drag.x, e.clientY - drag.y); drag = { x: e.clientX, y: e.clientY };
    };
    this.onUp = () => { drag = null; };
    this.onKey = (e) => { if (!this.on || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return; const k = e.key.toLowerCase(); e.type === 'keydown' ? this.keys.add(k) : this.keys.delete(k); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); };
    this.onDbl = () => { if (this.on) el.requestPointerLock?.(); };
    el.addEventListener('pointerdown', this.onDown); addEventListener('pointermove', this.onMove); addEventListener('pointerup', this.onUp);
    addEventListener('keydown', this.onKey); addEventListener('keyup', this.onKey); el.addEventListener('dblclick', this.onDbl);
    this.cleanup = () => { el.removeEventListener('pointerdown', this.onDown); removeEventListener('pointermove', this.onMove); removeEventListener('pointerup', this.onUp); removeEventListener('keydown', this.onKey); removeEventListener('keyup', this.onKey); };
  }
  look(dx, dy) { this.yaw -= dx * .0035; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * .0035, -1.4, 1.4); }
  enable(on) {
    this.on = on;
    if (on) { const c = this.e.camera, d = new THREE.Vector3(); c.getWorldDirection(d); this.yaw = Math.atan2(-d.x, -d.z); this.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)); }
    else if (document.pointerLockElement) document.exitPointerLock?.();
  }
  update(dt) {
    const c = this.e.camera, k = this.keys;
    let f = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0) - this.joy.y;
    let s = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0) + this.joy.x;
    if (k.has('arrowleft')) this.yaw += dt * 1.6; if (k.has('arrowright')) this.yaw -= dt * 1.6;
    const run = k.has('shift') ? 2.5 : 1;
    const sp = this.speed * run * dt;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    c.position.x += (fx * f + -fz * s) * sp; c.position.z += (fz * f + fx * s) * sp;
    const r = Math.hypot(c.position.x - (this.center?.x || 0), c.position.z - (this.center?.z || 0));
    if (r > this.bounds) { const a = Math.atan2(c.position.z - (this.center?.z || 0), c.position.x - (this.center?.x || 0)); c.position.x = (this.center?.x || 0) + Math.cos(a) * this.bounds; c.position.z = (this.center?.z || 0) + Math.sin(a) * this.bounds; }
    c.position.y = lerp(c.position.y, this.ground(c.position.x, c.position.z) + this.eye, Math.min(1, dt * 8));
    c.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}

// ---------------------------------------------------------------------
//  أدوات البناء: خامات، نصوص عائمة، إضاءة
// ---------------------------------------------------------------------
const M = {
  std: (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, metalness: 0, ...o }),
  lam: (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o }),
};
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  if (repeat) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(...repeat); }
  return tx;
}
function label(text, { size = 1, color = '#fff', bg = 'rgba(6,30,22,.78)' } = {}) {
  const tx = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill();
    g.strokeStyle = '#c9a227'; g.lineWidth = 4; g.stroke();
    g.fillStyle = color; g.font = "bold 60px 'Reem Kufi','Tajawal',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.fillText(text, w / 2, h / 2 + 4);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true }));
  s.scale.set(4 * size, 1 * size, 1); s.renderOrder = 10;
  return s;
}
function lights(scene, { sun = 1.6, sky = 0xbfd8ff, ground = 0x6b5a44, hemi = .9, shadow = true, sunPos = [30, 60, 20], size = 40 } = {}) {
  const h = new THREE.HemisphereLight(sky, ground, hemi); scene.add(h);
  const d = new THREE.DirectionalLight(0xfff2dd, sun); d.position.set(...sunPos);
  if (shadow) { d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 300 }); d.shadow.bias = -.0005; }
  scene.add(d);
  return { h, d };
}
function skyDome(scene, top = '#7fb2e5', bottom = '#f6e7c8', r = 3000) {
  const tx = canvasTex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(.55, bottom); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(m); return m;
}

// ---------- زخارف وتفاصيل بصرية مشتركة ----------
// ظل تلامس ناعم تحت الأشخاص يثبّتهم على الأرض ويوضح المسافات
let _blobTex = null;
function blobShadow(r = .45) {
  _blobTex = _blobTex || canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2.4), new THREE.MeshBasicMaterial({ map: _blobTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .012; m.renderOrder = 1; return m;
}
// نقش هندسي (نجمة ثمانية) لبلاط الجدران
function zelligeTex(c1 = '#0f5b45', c2 = '#f3ead6', c3 = '#c9a227') {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = c2; g.fillRect(0, 0, w, h);
    const star = (cx, cy, r) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 2 ? r * .55 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); };
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) { star(x, y, 70); g.fillStyle = c1; g.fill(); star(x, y, 40); g.fillStyle = c3; g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2;
    for (const [x, y] of [[w / 2, 0], [0, h / 2], [w, h / 2], [w / 2, h]]) { star(x, y, 36); g.stroke(); }
  });
}
// زجاج معشّق لنافذة مقوسة
function stainedTex() {
  return canvasTex(128, 256, (g, w, h) => {
    const cols = ['#f7d774', '#7fc4e8', '#e9927a', '#8fd19e', '#fff1c9'];
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.fillStyle = cols[(x / 32 + y / 32) % cols.length]; g.fillRect(x, y, 32, 32); }
    g.strokeStyle = '#3b2a1a'; g.lineWidth = 4;
    for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  });
}
function archedPane(w, h, mat) {
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(-w / 2, h - w / 2); sh.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); sh.lineTo(w / 2, 0); sh.lineTo(-w / 2, 0);
  const geo = new THREE.ShapeGeometry(sh, 16);
  // إحداثيات UV من الموضع
  const pos = geo.attributes.position, uv = [];
  for (let i = 0; i < pos.count; i++) uv.push((pos.getX(i) + w / 2) / w, pos.getY(i) / h);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return new THREE.Mesh(geo, mat);
}
// شريط أقواس الأروقة (نسيج)
function arcadeTex(stone = '#efe7d6', shade = '#8f8064') {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = stone; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) {
      g.fillStyle = shade; g.beginPath(); g.moveTo(x + 8, h); g.lineTo(x + 8, 56); g.arc(x + 32, 56, 24, Math.PI, 0); g.lineTo(x + 56, h); g.fill();
      g.strokeStyle = '#c9a227'; g.lineWidth = 3; g.beginPath(); g.arc(x + 32, 56, 27, Math.PI, 0); g.stroke();
    }
    g.fillStyle = '#d9cdb2'; g.fillRect(0, 0, w, 14);
  }, [24, 1]);
}
// سحب خفيفة في السماء
function clouds(scene, n = 14, r = 1400, y = 420) {
  const tx = canvasTex(256, 128, (g, w, h) => { for (let i = 0; i < 9; i++) { const x = 40 + Math.random() * 176, yy = 50 + Math.random() * 30, rr = 22 + Math.random() * 26; const gr = g.createRadialGradient(x, yy, 2, x, yy, rr); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  for (let i = 0; i < n; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, opacity: .75, depthWrite: false, fog: false }));
    const a = Math.random() * Math.PI * 2, d = r * (.5 + Math.random() * .5);
    sp.position.set(Math.cos(a) * d, y + Math.random() * 120, Math.sin(a) * d); sp.scale.set(420, 180, 1); scene.add(sp);
  }
}

// ---------------------------------------------------------------------
//  الشخص (هيكل مفصلي) ووضعيات الصلاة
// ---------------------------------------------------------------------
function makePerson({ ihram = false, robe = 0xf4f1ea, skin = 0xc99a6e, scale = 1 } = {}) {
  const root = new THREE.Group(), J = {};
  const mSkin = M.std(skin, { roughness: .7 }), mRobe = M.std(robe, { roughness: .95 });
  const bone = (len, rad, mat) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 4, 10), mat); m.castShadow = true; return m; };
  const hips = new THREE.Group(); root.add(hips); J.hips = hips;
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(.17, 14, 10), ihram ? mRobe : mRobe); pelvis.scale.set(1.15, .8, .9); pelvis.castShadow = true; hips.add(pelvis);
  const spine = new THREE.Group(); hips.add(spine); J.spine = spine;
  const torso = bone(.36, .16, ihram ? mSkin : mRobe); torso.position.y = .3; torso.scale.set(1.15, 1, .8); spine.add(torso);
  if (ihram) { // الرداء على الكتف الأيسر مع الاضطباع
    const rida = new THREE.Mesh(new THREE.CylinderGeometry(.2, .19, .5, 14, 1, true), M.std(0xffffff, { side: THREE.DoubleSide, roughness: 1 }));
    rida.position.set(-.02, .33, 0); rida.rotation.z = .5; rida.scale.set(1.12, 1, .85); rida.castShadow = true; spine.add(rida);
  }
  const neck = new THREE.Group(); neck.position.y = .6; spine.add(neck); J.neck = neck;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.115, 18, 14), mSkin); head.position.y = .13; head.castShadow = true; neck.add(head);
  if (!ihram) { const cap = new THREE.Mesh(new THREE.SphereGeometry(.118, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.2), M.std(0xffffff)); cap.position.y = .14; neck.add(cap); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.02, .05, 6), mSkin); nose.position.set(0, .12, -.115); nose.rotation.x = -Math.PI / 2; neck.add(nose);
  J.head = head;
  for (const [side, sx] of [['L', -1], ['R', 1]]) {
    const sh = new THREE.Group(); sh.position.set(.22 * sx, .52, 0); spine.add(sh); J['arm' + side] = sh;
    const ua = bone(.22, .055, ihram && side === 'L' ? mRobe : (ihram ? mSkin : mRobe)); ua.position.y = -.15; sh.add(ua);
    const el = new THREE.Group(); el.position.y = -.3; sh.add(el); J['fore' + side] = el;
    const fa = bone(.2, .045, ihram ? mSkin : mRobe); fa.position.y = -.14; el.add(fa);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), mSkin); hand.position.y = -.3; hand.scale.set(.8, 1.2, .5); el.add(hand);
    const th = new THREE.Group(); th.position.set(.1 * sx, -.02, 0); hips.add(th); J['thigh' + side] = th;
    const tm = bone(.34, .075, mRobe); tm.position.y = -.22; th.add(tm);
    const kn = new THREE.Group(); kn.position.y = -.45; th.add(kn); J['shin' + side] = kn;
    const sm = bone(.34, .06, ihram ? mSkin : mRobe); sm.position.y = -.22; kn.add(sm);
    const ft = new THREE.Group(); ft.position.y = -.45; kn.add(ft); J['foot' + side] = ft;
    const fm = new THREE.Mesh(new THREE.BoxGeometry(.09, .05, .22), mSkin); fm.position.set(0, -.02, -.07); fm.castShadow = true; ft.add(fm);
  }
  if (ihram) { const izar = new THREE.Mesh(new THREE.CylinderGeometry(.2, .26, .55, 16, 1, true), M.std(0xffffff, { side: THREE.DoubleSide, roughness: 1 })); izar.position.y = -.22; izar.castShadow = true; hips.add(izar); J.izar = izar; }
  root.add(blobShadow());
  root.scale.setScalar(scale);
  return { root, J, pose: null };
}
// زوايا المفاصل بالراديان — الشخص يتجه نحو ‎-Z (القبلة)
const A = (x = 0, y = 0, z = 0) => [x, y, z];
const P = {
  stand:  { y: .95, z: 0, spine: A(), neck: A(), armL: A(0, 0, -.08), armR: A(0, 0, .08), foreL: A(.1), foreR: A(.1), thighL: A(), thighR: A(), shinL: A(), shinR: A(), footL: A(), footR: A() },
  takbir: { y: .95, z: 0, spine: A(), neck: A(), armL: A(1.2, 0, -.4), armR: A(1.2, 0, .4), foreL: A(1.95), foreR: A(1.95), thighL: A(), thighR: A(), shinL: A(), shinR: A(), footL: A(), footR: A() },
  qabd:   { y: .95, z: 0, spine: A(), neck: A(.18), armL: A(.45, 0, -.12), armR: A(.45, 0, .12), foreL: A(1.7, 0, .95), foreR: A(1.7, 0, -.95), thighL: A(), thighR: A(), shinL: A(), shinR: A(), footL: A(), footR: A() },
  ruku:   { y: .93, z: .12, spine: A(-1.45), neck: A(.05), armL: A(1.22, 0, -.06), armR: A(1.22, 0, .06), foreL: A(.05), foreR: A(.05), thighL: A(-.05), thighR: A(-.05), shinL: A(.05), shinR: A(.05), footL: A(), footR: A() },
  sujud:  { y: .5, z: .2, spine: A(-2.08), neck: A(-.35), armL: A(2.5, 0, -.55), armR: A(2.5, 0, .55), foreL: A(.35), foreR: A(.35), thighL: A(.3), thighR: A(.3), shinL: A(-1.9), shinR: A(-1.9), footL: A(1.45), footR: A(1.45) },
  jalsa:  { y: .37, z: .1, spine: A(.04), neck: A(.12), armL: A(.3, 0, -.1), armR: A(.3, 0, .1), foreL: A(1.05), foreR: A(1.05), thighL: A(1.18), thighR: A(1.18), shinL: A(-2.6), shinR: A(-2.6), footL: A(1.1), footR: A(1.1) },
};
P.itidal = { ...P.qabd };
P.tashahhud = { ...P.jalsa, foreR: A(1.15, 0, -.05) };
P.taslimR = { ...P.tashahhud, neck: A(.08, -1.05) };
P.taslimL = { ...P.tashahhud, neck: A(.08, 1.05) };
P.walk0 = { ...P.stand, armL: A(.35, 0, -.08), armR: A(-.35, 0, .08), thighL: A(-.35), thighR: A(.35), shinL: A(-.15), shinR: A(-.45) };
P.walk1 = { ...P.stand, armL: A(-.35, 0, -.08), armR: A(.35, 0, .08), thighL: A(.35), thighR: A(-.35), shinL: A(-.45), shinR: A(-.15) };
P.istilam = { ...P.stand, armR: A(1.4, 0, .1), foreR: A(.4) };
P.dua = { ...P.stand, neck: A(-.1), armL: A(.9, 0, -.15), armR: A(.9, 0, .15), foreL: A(1.4, 0, .4), foreR: A(1.4, 0, -.4) };
P.throw0 = { ...P.stand, armR: A(-.6, 0, .2), foreR: A(-1.6) };
P.throw1 = { ...P.stand, armR: A(1.9, 0, .1), foreR: A(.1) };
P.sit = { ...P.jalsa, armL: A(.2, 0, -.1), armR: A(.6, 0, .1), foreR: A(.6) };

const JOINTS = ['spine', 'neck', 'armL', 'armR', 'foreL', 'foreR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
function applyPose(person, a, b = a, k = 1) {
  const { J } = person;
  J.hips.position.y = lerp(a.y, b.y, k); J.hips.position.z = lerp(a.z, b.z, k);
  for (const j of JOINTS) { const pa = a[j], pb = b[j]; J[j].rotation.set(lerp(pa[0], pb[0], k), lerp(pa[1], pb[1], k), lerp(pa[2], pb[2], k)); }
  if (J.izar) J.izar.visible = true;
}
// مشغّل تسلسل الوضعيات بانتقالات ناعمة
function poser(person) {
  let from = P.stand, to = P.stand, k = 1, dur = .8;
  return {
    set(p, d = .8) { from = snap(); to = p; k = 0; dur = d; },
    now(p) { from = to = p; k = 1; applyPose(person, p); },
    update(dt) { if (k < 1) { k = Math.min(1, k + dt / dur); applyPose(person, from, to, ease(k)); } },
    get target() { return to; },
  };
  function snap() { // التقاط الوضعية الحالية كنقطة بداية
    const { J } = person, o = { y: J.hips.position.y, z: J.hips.position.z };
    for (const j of JOINTS) o[j] = [J[j].rotation.x, J[j].rotation.y, J[j].rotation.z];
    return o;
  }
}
function walkCycle(person, phase) {
  const s = Math.sin(phase);
  const p = { ...P.stand, armL: A(.35 * s, 0, -.08), armR: A(-.35 * s, 0, .08), thighL: A(-.4 * s), thighR: A(.4 * s), shinL: A(-.25 - .2 * Math.max(0, s)), shinR: A(-.25 - .2 * Math.max(0, -s)) };
  p.y = .95 - Math.abs(Math.cos(phase)) * .02;
  applyPose(person, p);
}

// حشود: InstancedMesh لأجساد ورؤوس مبسّطة
function crowd(scene, n, { color = 0xffffff, mixed = false } = {}) {
  const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.2, .9, 2, 8), M.lam(color), n);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(.12, 8, 6), M.lam(0xc49a6c), n);
  if (mixed) { const c = new THREE.Color(); for (let i = 0; i < n; i++) { c.set(Math.random() < .7 ? 0xffffff : [0x222222, 0x2b3a55, 0x6b4e3d][i % 3]); body.setColorAt(i, c); } }
  body.frustumCulled = head.frustumCulled = false;
  scene.add(body, head);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V3(1, 1, 1), p = V3();
  return {
    body, head, n,
    set(i, x, y, z, rot = 0, sc = 1) {
      q.setFromAxisAngle(V3(0, 1, 0), rot); s.setScalar(sc);
      p.set(x, y + .65 * sc, z); m.compose(p, q, s); body.setMatrixAt(i, m);
      p.set(x, y + 1.33 * sc, z); m.compose(p, q, s); head.setMatrixAt(i, m);
    },
    commit() { body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true; },
  };
}

// ---------------------------------------------------------------------
//  المشاهد
// ---------------------------------------------------------------------
function buildMosque(scene) {
  scene.background = new THREE.Color(0x1a1410);
  lights(scene, { sun: .5, hemi: .55, sky: 0xffe9c4, ground: 0x3b2a1a, sunPos: [6, 12, 8], size: 12 });
  const carpet = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#7a1f2b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5a1420'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 64 + 52, w, 12);
    g.strokeStyle = '#c9a227'; g.lineWidth = 3; for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x + 8, 50); g.quadraticCurveTo(x + 32, 4, x + 56, 50); g.stroke(); }
    g.fillStyle = '#1f4d3a'; for (let x = 0; x < w; x += 64) for (let y = 0; y < h; y += 64) { g.beginPath(); g.arc(x + 32, y + 30, 5, 0, 7); g.fill(); }
  }, [10, 14]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 28), M.std(0xffffff, { map: carpet }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallM = M.std(0xefe6d2, { roughness: .9 });
  const walls = [[0, 4, -14, 20, 8, .4], [0, 4, 14, 20, 8, .4], [-10, 4, 0, .4, 8, 28], [10, 4, 0, .4, 8, 28]];
  walls.forEach(([x, y, z, w, h, d]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallM); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); });
  // المحراب
  const sh = new THREE.Shape(); sh.moveTo(-1.1, 0); sh.lineTo(-1.1, 2.6); sh.absarc(0, 2.6, 1.1, Math.PI, 0, true); sh.lineTo(1.1, 0); sh.lineTo(-1.1, 0);
  const mihrab = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .5, bevelEnabled: false }), M.std(0x0f5b45, { roughness: .5 }));
  mihrab.position.set(0, 0, -13.85); scene.add(mihrab);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(1.25, .08, 8, 32, Math.PI), M.std(0xc9a227, { metalness: .7, roughness: .3 }));
  frame.position.set(0, 2.6, -13.55); scene.add(frame);
  const mimbar = new THREE.Mesh(new THREE.BoxGeometry(1, 2.4, 2.6), M.std(0x6b4423)); mimbar.position.set(2.4, 1.2, -12.3); mimbar.castShadow = true; scene.add(mimbar);
  // أعمدة وأقواس
  const colM = M.std(0xf7f1e3), arcM = M.std(0xd9c9a3);
  for (const x of [-6, 6]) for (let z = -10; z <= 10; z += 5) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.28, .32, 5.2, 16), colM); c.position.set(x, 2.6, z); c.castShadow = true; scene.add(c);
    if (z < 10) { const a = new THREE.Mesh(new THREE.TorusGeometry(2.5, .2, 8, 24, Math.PI), arcM); a.position.set(x, 5.2, z + 2.5); a.rotation.y = Math.PI / 2; scene.add(a); }
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(20, 28), M.std(0xe8dcc0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 8; scene.add(ceil);
  // ثريات ونوافذ مضيئة
  for (const z of [-8, 0, 8]) {
    const l = new THREE.PointLight(0xffd59a, 18, 14, 2); l.position.set(0, 6, z); scene.add(l);
    const ch = new THREE.Mesh(new THREE.TorusGeometry(.8, .05, 6, 24), M.std(0xc9a227, { emissive: 0x6a4a10, metalness: .8 })); ch.rotation.x = Math.PI / 2; ch.position.set(0, 6, z); scene.add(ch);
  }
  for (const z of [-9, -3, 3, 9]) for (const x of [-9.78, 9.78]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), new THREE.MeshBasicMaterial({ color: 0xfff1c9 }));
    w.position.set(x, 4.5, z); w.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(w);
  }
  // إزار من البلاط المزخرف على الجدران
  const zt = zelligeTex(); zt.wrapS = zt.wrapT = THREE.RepeatWrapping;
  for (const [x, z, w, ry] of [[0, -13.78, 20, 0], [0, 13.78, 20, Math.PI], [-9.78, 0, 28, Math.PI / 2], [9.78, 0, 28, -Math.PI / 2]]) {
    const t2 = zt.clone(); t2.needsUpdate = true; t2.repeat.set(w / 1.4, 1);
    const dado = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.4), M.std(0xffffff, { map: t2, roughness: .45 }));
    dado.position.set(x, .7, z); dado.rotation.y = ry; scene.add(dado);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(ry % Math.PI ? .06 : w, .08, ry % Math.PI ? w : .06), M.std(0xc9a227, { metalness: .6, roughness: .35 }));
    trim.position.set(x, 1.44, z); scene.add(trim);
  }
  // نوافذ مقوسة بزجاج معشّق (بدل المستطيلات)
  const glass = new THREE.MeshBasicMaterial({ map: stainedTex(), side: THREE.DoubleSide });
  scene.children.filter(o => o.isMesh && o.geometry?.type === 'PlaneGeometry' && o.geometry.parameters.width === 1.2).forEach(o => { const pn = archedPane(1.3, 2.8, glass); pn.position.copy(o.position).setY(3.2); pn.rotation.copy(o.rotation); scene.remove(o); scene.add(pn); });
  // قبة مركزية مزخرفة فوق الصف الأول
  const domeT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#0f5b45'; g.lineWidth = 6; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(w / 2, 0); g.stroke(); } g.fillStyle = '#c9a227'; for (let y = 40; y < h; y += 60) for (let x = 0; x < w; x += 32) { g.beginPath(); g.arc(x + 16, y, 5, 0, 7); g.fill(); } });
  const dm = new THREE.Mesh(new THREE.SphereGeometry(3.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.std(0xffffff, { map: domeT, side: THREE.BackSide, roughness: .7 }));
  dm.position.set(0, 7.98, -4); scene.add(dm);
  const drum = new THREE.Mesh(new THREE.TorusGeometry(3.6, .12, 8, 48), M.std(0xc9a227, { metalness: .6 })); drum.rotation.x = Math.PI / 2; drum.position.set(0, 7.95, -4); scene.add(drum);
  // رفّ مصاحف وكرسي (رحل) أمام الصف
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, .45), M.std(0x6b4423)); shelf.position.set(-6.5, .8, -13.5); shelf.castShadow = true; scene.add(shelf);
  for (let i = 0; i < 14; i++) { const bk = new THREE.Mesh(new THREE.BoxGeometry(.16, .32, .3), M.std([0x0f5b45, 0x7a1f2b, 0x1f3a5a][i % 3])); bk.position.set(-7.85 + i * .2, 1.3, -13.45); scene.add(bk); }
  const rehal = new THREE.Group(); rehal.position.set(-1.4, 0, -2.2); scene.add(rehal);
  for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(.5, .02, .36), M.std(0x8a5a2b)); w.position.set(sx * .12, .3, 0); w.rotation.z = sx * .6; rehal.add(w); }
  const book = new THREE.Mesh(new THREE.BoxGeometry(.4, .03, .3), M.std(0x0f5b45)); book.position.set(0, .4, 0); rehal.add(book);
  const qibla = label('القبلة ↑', { size: .8 }); qibla.position.set(0, 4.4, -13.2); scene.add(qibla);
}

function buildHaram(scene, { crowdN = 1400 } = {}) {
  scene.background = null;
  skyDome(scene, '#5f9bd6', '#f3e2bf');
  scene.fog = new THREE.Fog(0xf0e0c0, 160, 900);
  lights(scene, { sun: 2.1, hemi: .8, sunPos: [60, 120, 40], size: 70 });
  const marble = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(160,160,170,.25)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.moveTo(Math.random() * w, Math.random() * h); g.bezierCurveTo(Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h); g.stroke(); } g.strokeStyle = 'rgba(120,120,120,.35)'; g.strokeRect(0, 0, w, h); }, [40, 40]);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 64), M.std(0xffffff, { map: marble, roughness: .35 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // الكعبة المشرفة
  const K = new THREE.Group(); K.rotation.y = -Math.PI / 4; scene.add(K);
  const W = 12, D = 10, H = 13;
  const kiswa = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,40,46,.9)'; g.lineWidth = 2;
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.beginPath(); g.arc(x + 16, y + 16, 9, 0, 7); g.stroke(); }
  }, [2, 2]);
  const kb = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), M.std(0xffffff, { map: kiswa, roughness: .85 }));
  kb.position.y = H / 2; kb.castShadow = true; kb.receiveShadow = true; K.add(kb);
  const band = canvasTex(1024, 64, (g, w, h) => { g.fillStyle = '#16120a'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8b35a'; g.font = "bold 44px 'Amiri',serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; for (let i = 0; i < 3; i++) g.fillText('لا إله إلا الله محمد رسول الله', w * (i + .5) / 3, h / 2 + 2); g.fillRect(0, 2, w, 3); g.fillRect(0, h - 5, w, 3); });
  const hz = new THREE.Mesh(new THREE.BoxGeometry(W + .06, .95, D + .06), M.std(0xffffff, { map: band, metalness: .3, roughness: .5 }));
  hz.position.y = H * .72; K.add(hz);
  // لوحات مطرّزة تحت الحزام وستارة الباب (تفاصيل الكسوة)
  const panel = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8b35a'; g.lineWidth = 6; g.strokeRect(20, 20, w - 40, h - 40); g.beginPath(); g.arc(w / 2, h / 2, 70, 0, 7); g.stroke(); g.fillStyle = '#d8b35a'; g.font = "bold 46px 'Amiri',serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('الله', w / 2, h / 2); });
  for (const [x, z, ry] of [[-W / 4, -D / 2 - .04, Math.PI], [W / 4 + .5, D / 2 + .04, 0], [-W / 2 - .04, 0, -Math.PI / 2], [W / 2 + .04, 1.5, Math.PI / 2]]) {
    const pn = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), M.std(0xffffff, { map: panel, metalness: .25, roughness: .6 }));
    pn.position.set(x, H * .72 - 1.5, z); pn.rotation.y = ry; K.add(pn);
  }
  // الميزاب الذهبي فوق حجر إسماعيل
  const mizab = new THREE.Mesh(new THREE.BoxGeometry(2.2, .25, .4), M.std(0xd4af37, { metalness: .9, roughness: .25 })); mizab.position.set(-W / 2 - 1, H - .3, 0); K.add(mizab);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.1, .12), M.std(0xd4af37, { metalness: .9, roughness: .25 }));
  door.position.set(W / 2 - 2.4, 2.2 + 1.55, -D / 2 - .05); K.add(door);
  const curtain = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4, .06), M.std(0x101010)); curtain.position.set(W / 2 - 2.4, 4.1, -D / 2 - .03); K.add(curtain);
  const stone = new THREE.Group(); stone.position.set(W / 2 + .02, 1.5, -D / 2 - .02); K.add(stone);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.32, .07, 8, 24), M.std(0xdfe3e8, { metalness: 1, roughness: .2 })); ring.rotation.y = Math.PI / 4; stone.add(ring);
  const bs = new THREE.Mesh(new THREE.SphereGeometry(.24, 12, 10), M.std(0x2a1a14, { roughness: .4 })); bs.scale.z = .5; bs.rotation.y = Math.PI / 4; stone.add(bs);
  const base = new THREE.Mesh(new THREE.BoxGeometry(W + .7, .3, D + .7), M.std(0xe8e2d6)); base.position.y = .15; K.add(base);
  // حجر إسماعيل (الحطيم) على الجهة الشمالية الغربية
  const hijr = new THREE.Mesh(new THREE.TorusGeometry(7.5, .4, 8, 40, Math.PI), M.std(0xf2efe8, { roughness: .4 }));
  hijr.position.set(-W / 2 - .2, .4, 0); hijr.rotation.set(Math.PI / 2, 0, Math.PI / 2); hijr.scale.z = 3; K.add(hijr);
  // مقام إبراهيم
  const maqam = new THREE.Group(); maqam.position.set(W / 2 - 3, 0, -D / 2 - 11); K.add(maqam);
  const mq = new THREE.Mesh(new THREE.CylinderGeometry(.75, .9, 2.2, 8), M.std(0xd4af37, { metalness: .85, roughness: .3, transparent: true, opacity: .9 })); mq.position.y = 1.1; maqam.add(mq);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.std(0xd4af37, { metalness: .9, roughness: .25 })); dome.position.y = 2.2; maqam.add(dome);
  const world = (local) => K.localToWorld(local.clone());
  K.updateMatrixWorld();
  const P = { stone: world(V3(W / 2 + 1.4, 0, -D / 2 - 1.4)), maqam: world(V3(W / 2 - 3, 0, -D / 2 - 11)), yamani: world(V3(W / 2 + 1, 0, D / 2 + 1)), door: world(V3(W / 2 - 2.4, 0, -D / 2 - 3)) };
  // الأروقة والمآذن
  const colM = M.std(0xf1ece2), archM = M.std(0xcfc3a8);
  const cols = new THREE.InstancedMesh(new THREE.CylinderGeometry(.5, .55, 8, 10), colM, 96);
  const mm = new THREE.Matrix4();
  for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; mm.makeTranslation(Math.cos(a) * 62, 4, Math.sin(a) * 62); cols.setMatrixAt(i, mm); }
  cols.castShadow = true; scene.add(cols);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(62.6, 62.6, 3.2, 96, 1, true), M.std(0xffffff, { map: arcadeTex(), side: THREE.DoubleSide })); roof.position.y = 7.6; scene.add(roof);
  clouds(scene);
  const roof2 = new THREE.Mesh(new THREE.RingGeometry(62, 78, 64), M.std(0xe3dac6, { side: THREE.DoubleSide })); roof2.rotation.x = -Math.PI / 2; roof2.position.y = 9.3; scene.add(roof2);
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(130, 130, 28, 64, 1, true), M.std(0xe9e1cf, { side: THREE.DoubleSide })); outer.position.y = 14; scene.add(outer);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + .2, r = 128;
    const mn = new THREE.Group(); mn.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); scene.add(mn);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.8, 90, 12), M.std(0xf3ede0)); sh.position.y = 45; mn.add(sh);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(2.3, 10, 12), M.std(0x8fa7a0, { metalness: .5 })); tip.position.y = 95; mn.add(tip);
    const cr = new THREE.Mesh(new THREE.SphereGeometry(.9, 8, 8), M.std(0xd4af37, { metalness: 1 })); cr.position.y = 101; mn.add(cr);
  }
  const clock = new THREE.Mesh(new THREE.BoxGeometry(30, 240, 30), M.std(0xd8cfbf)); clock.position.set(-40, 120, 230); scene.add(clock);
  const face = new THREE.Mesh(new THREE.CircleGeometry(12, 32), M.std(0xffffff, { emissive: 0x88aa88, emissiveIntensity: .5 })); face.position.set(-40, 200, 214.9); face.rotation.y = Math.PI; scene.add(face);
  // المسعى: من الصفا (جنوباً) إلى المروة (شمالاً)
  const masa = new THREE.Group(); scene.add(masa);
  const MX = 95, SAFA = 60, MARWA = -260;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(26, SAFA - MARWA + 20), M.std(0xffffff, { map: marble, roughness: .3 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(MX, .02, (SAFA + MARWA) / 2); masa.add(fl);
  const mc = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 9, 1.2), colM, 70);
  for (let i = 0; i < 35; i++) for (const s of [-1, 1]) { mm.makeTranslation(MX + s * 12, 4.5, MARWA + i * (SAFA - MARWA) / 34); mc.setMatrixAt(i * 2 + (s > 0), mm); }
  masa.add(mc);
  const mroof = new THREE.Mesh(new THREE.BoxGeometry(26, .8, SAFA - MARWA + 20), M.std(0xe6ddca)); mroof.position.set(MX, 9.4, (SAFA + MARWA) / 2); masa.add(mroof);
  const rock = (z, name) => {
    const g = new THREE.Group(); g.position.set(MX, 0, z); masa.add(g);
    for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + Math.random() * 1.2, 0), M.std(0x8b7d6b, { roughness: 1 })); r.position.set((Math.random() - .5) * 5, .5 + Math.random(), (Math.random() - .5) * 4); r.castShadow = true; g.add(r); }
    const glass = new THREE.Mesh(new THREE.BoxGeometry(8, 3.2, 7), M.std(0xbfe0f0, { transparent: true, opacity: .25 })); glass.position.y = 1.6; g.add(glass);
    const lb = label(name, { size: 1.6 }); lb.position.y = 6.5; g.add(lb);
  };
  rock(SAFA + 4, 'الصفا'); rock(MARWA - 4, 'المروة');
  const G1 = -20, G2 = -95;  // العلمان الأخضران
  for (const z of [G1, G2]) for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.BoxGeometry(.6, 8, .6), new THREE.MeshBasicMaterial({ color: 0x19d46a })); g.position.set(MX + s * 11.4, 4.5, z); masa.add(g); }
  const strip = new THREE.Mesh(new THREE.BoxGeometry(24, .15, G1 - G2), new THREE.MeshBasicMaterial({ color: 0x19d46a, transparent: true, opacity: .55 })); strip.position.set(MX, 8.9, (G1 + G2) / 2); masa.add(strip);
  // زمزم
  const zz = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.1, 16), M.std(0xbfc8cf, { metalness: .6, roughness: .3 })); zz.position.set(40, .55, -25); scene.add(zz);
  const zl = label('ماء زمزم', { size: 1.1 }); zl.position.set(40, 3, -25); scene.add(zl);
  // الحشود حول الكعبة
  const C = crowd(scene, crowdN, { mixed: true });
  const peeps = Array.from({ length: crowdN }, () => ({ r: 12 + Math.random() ** .7 * 42, a: Math.random() * Math.PI * 2, v: .08 + Math.random() * .06 }));
  const upd = (dt) => {
    for (let i = 0; i < peeps.length; i++) { const p = peeps[i]; p.a += dt * p.v * 14 / p.r; C.set(i, Math.cos(p.a) * p.r, 0, -Math.sin(p.a) * p.r, p.a); }
    C.commit();
  };
  const lbls = [['الحجر الأسود', P.stone, 3.2], ['مقام إبراهيم', P.maqam, 4], ['الركن اليماني', P.yamani, 3.2]];
  lbls.forEach(([n, p, y]) => { const l = label(n, { size: .9 }); l.position.copy(p).setY(y); scene.add(l); });
  return { P: { ...P, MX, SAFA, MARWA, G1, G2 }, upd };
}

function buildMiqat(scene) {
  skyDome(scene, '#6ea6dc', '#f2dfba'); clouds(scene, 10, 600, 160);
  scene.fog = new THREE.Fog(0xf2dfba, 80, 500);
  lights(scene, { sun: 2, sunPos: [40, 70, 30], size: 40 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), M.std(0xd9c39b)); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), M.std(0xf1ece3)); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, .01, -12); scene.add(plaza);
  const mq = new THREE.Mesh(new THREE.BoxGeometry(40, 10, 18), M.std(0xf4efe6)); mq.position.set(0, 5, -28); mq.castShadow = true; scene.add(mq);
  for (const x of [-12, 0, 12]) { const d = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.std(0xeae2d2)); d.position.set(x, 10, -28); scene.add(d); }
  const mn = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 40, 10), M.std(0xf3ede0)); mn.position.set(22, 20, -22); scene.add(mn);
  const lb = label('ميقات ذي الحليفة (أبيار علي)', { size: 2.2 }); lb.position.set(0, 15, -28); scene.add(lb);
  for (let i = 0; i < 30; i++) { const p = new THREE.Mesh(new THREE.ConeGeometry(.7, 6, 6), M.std(0x2f6d3a)); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.2, .3, 3), M.std(0x6b4e2e)); const a = Math.random() * Math.PI * 2, r = 35 + Math.random() * 60; p.position.set(Math.cos(a) * r, 5, Math.sin(a) * r); tr.position.set(p.position.x, 1.5, p.position.z); scene.add(p, tr); }
}

// خريطة المشاعر (1 وحدة = 10 أمتار)
function buildMashaer(scene, { night = false } = {}) {
  skyDome(scene, night ? '#070b1c' : '#6aa3dc', night ? '#1c2440' : '#f0dcb4', 5000);
  scene.fog = new THREE.Fog(night ? 0x0c1226 : 0xead7b4, 600, 3200);
  lights(scene, { sun: night ? .25 : 1.9, hemi: night ? .25 : .85, shadow: false, sky: night ? 0x334466 : 0xbfd8ff, sunPos: [300, 500, 200] });
  if (night) { const st = new THREE.BufferGeometry(); const pts = []; for (let i = 0; i < 1500; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * 1.4; pts.push(Math.cos(a) * 4000 * Math.cos(e), 4000 * Math.sin(e) + 200, Math.sin(a) * 4000 * Math.cos(e)); } st.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); scene.add(new THREE.Points(st, new THREE.PointsMaterial({ color: 0xffffff, size: 6, fog: false }))); }
  const route = [V3(0, 0, 0), V3(380, 0, -30), V3(460, 0, -20), V3(720, 0, 40), V3(820, 0, 70), V3(1050, 0, 100), V3(1450, 0, 140)];
  const curve = new THREE.CatmullRomCurve3(route);
  const samples = curve.getSpacedPoints(200);
  const distToRoute = (x, z) => { let d = 1e9; for (const p of samples) d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(d); };
  const noise = (x, z) => Math.sin(x * .011) * Math.cos(z * .013) + Math.sin(x * .027 + 1.3) * Math.sin(z * .021) * .6 + Math.sin(x * .061) * Math.cos(z * .057) * .25;
  const H = (x, z) => { const d = distToRoute(x, z); const m = THREE.MathUtils.smoothstep(d, 90, 320); let h = Math.max(0, noise(x, z) + 1) * 55 * m; const jr = Math.hypot(x - 1500, z - 60); if (jr < 40) h = Math.max(h, (1 - jr / 40) * 7); return h; };
  const geo = new THREE.PlaneGeometry(2400, 1400, 160, 96); geo.rotateX(-Math.PI / 2); geo.translate(700, 0, 60);
  const pos = geo.attributes.position, cols = [];
  const c1 = new THREE.Color(0xcdb38a), c2 = new THREE.Color(0x8a6e4f), c3 = new THREE.Color(0x5e4b39);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), h = H(x, z); pos.setY(i, h); const c = h < 4 ? c1 : h < 40 ? c1.clone().lerp(c2, (h - 4) / 36) : c2.clone().lerp(c3, Math.min(1, (h - 40) / 40)); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); scene.add(terrain);
  const road = new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 3, 4, false), M.lam(0x555555)); road.scale.y = .2; road.position.y = .5; scene.add(road);
  // الحرم
  const haram = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 3, 32), M.lam(0xf3efe7)); haram.position.y = 1.5; scene.add(haram);
  const kb = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 2.5), M.lam(0x111111)); kb.position.y = 4; kb.rotation.y = Math.PI / 4; scene.add(kb);
  // خيام منى وعرفات
  const tents = (cx, cz, w, d, n, color) => {
    const tm = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 2.6, 4), M.lam(color), n), mm = new THREE.Matrix4();
    const cols = Math.ceil(Math.sqrt(n * w / d));
    for (let i = 0; i < n; i++) { const x = cx - w / 2 + (i % cols) / cols * w, z = cz - d / 2 + Math.floor(i / cols) / Math.ceil(n / cols) * d; mm.makeTranslation(x, H(x, z) + 1.3, z); tm.setMatrixAt(i, mm); }
    scene.add(tm);
  };
  tents(590, 10, 260, 110, 2600, 0xffffff);
  tents(1430, 120, 220, 160, 2000, 0xf2f2ea);
  // الجمرات
  const jam = new THREE.Mesh(new THREE.BoxGeometry(60, 4, 10), M.lam(0xd9d2c4)); jam.position.set(420, 2, -26); jam.rotation.y = -.08; scene.add(jam);
  // مسجد نمرة وجبل الرحمة
  const nm = new THREE.Mesh(new THREE.BoxGeometry(34, 6, 20), M.lam(0xefe8da)); nm.position.set(1330, H(1330, 150) + 3, 150); scene.add(nm);
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(.8, 8, .8), M.lam(0xffffff)); pillar.position.set(1500, H(1500, 60) + 4, 60); scene.add(pillar);
  const mash = new THREE.Mesh(new THREE.BoxGeometry(20, 5, 14), M.lam(0xefe8da)); mash.position.set(880, 2.5, 78); scene.add(mash);
  const L = [['المسجد الحرام', 0, 0, 30], ['الجمرات', 420, -26, 28], ['منى', 590, 10, 40], ['مزدلفة (المشعر الحرام)', 900, 80, 36], ['عرفات', 1430, 120, 44], ['جبل الرحمة', 1500, 60, 30], ['مسجد نمرة', 1330, 150, 26]];
  L.forEach(([n, x, z, y]) => { const s = label(n, { size: 9 }); s.position.set(x, H(x, z) + y, z); scene.add(s); });
  // مؤشّر الحجيج المتحرك
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd34d })); scene.add(beacon);
  const glow = new THREE.PointLight(0xffd34d, 4000, 300, 2); beacon.add(glow);
  const pts = new THREE.BufferGeometry(); const N = 6000, arr = new Float32Array(N * 3); pts.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const pilgrims = new THREE.Points(pts, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2 })); scene.add(pilgrims);
  const placeCrowd = (cx, cz, rx, rz) => { for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()); const x = cx + Math.cos(a) * r * rx, z = cz + Math.sin(a) * r * rz; arr[i * 3] = x; arr[i * 3 + 1] = H(x, z) + 1.2; arr[i * 3 + 2] = z; } pts.attributes.position.needsUpdate = true; };
  return { curve, H, beacon, placeCrowd, route };
}

// الجمرات (محطة تفصيلية بمقياس حقيقي)
function buildJamarat(scene) {
  skyDome(scene, '#7aaee0', '#f4e4c4');
  scene.fog = new THREE.Fog(0xf0e0c0, 120, 600);
  lights(scene, { sun: 2, sunPos: [40, 80, 30], size: 70 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(500, 300), M.std(0xcfc6b5)); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(420, .6, 70), M.std(0xe6e0d4, { roughness: .6 })); deck.position.y = .3; deck.receiveShadow = true; scene.add(deck);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(420, 1, 70), M.std(0xf2eee6)); roof.position.y = 12; scene.add(roof);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.7, .7, 11.4), M.std(0xe0d8c8), 40), mm = new THREE.Matrix4();
  for (let i = 0; i < 20; i++) for (const s of [-1, 1]) { mm.makeTranslation(-200 + i * 21, 6.3, s * 30); posts.setMatrixAt(i * 2 + (s > 0), mm); }
  scene.add(posts);
  const J = [['الجمرة الصغرى', -130], ['الجمرة الوسطى', 0], ['جمرة العقبة (الكبرى)', 150]];
  const pits = J.map(([n, x]) => {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(9, 11, 1.4, 6, 1, true), M.std(0xbfb6a2, { side: THREE.DoubleSide })); basin.scale.z = .45; basin.position.set(x, 1.3, 0); scene.add(basin);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(26, 8, 2.4), M.std(0xd7cfbf, { roughness: .7 })); wall.position.set(x, 4.6, 0); wall.castShadow = true; scene.add(wall);
    const l = label(n, { size: 2.2 }); l.position.set(x, 10, 0); scene.add(l);
    return V3(x, 0, 0);
  });
  const C = crowd(scene, 900, { mixed: true });
  const ppl = Array.from({ length: 900 }, (_, i) => ({ x: -200 + Math.random() * 400, z: (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 22), v: 1 + Math.random() }));
  const upd = (dt) => { ppl.forEach((p, i) => { p.x += p.v * dt; if (p.x > 210) p.x = -210; C.set(i, p.x, .6, p.z, -Math.PI / 2); }); C.commit(); };
  return { pits, upd };
}

function buildArafat(scene, { dusk = false } = {}) {
  skyDome(scene, dusk ? '#3a3f73' : '#6aa3dc', dusk ? '#f0a35e' : '#f4e2bd');
  scene.fog = new THREE.Fog(dusk ? 0xd29060 : 0xf0dcb8, 100, 700);
  lights(scene, { sun: dusk ? 1 : 2.2, sunPos: dusk ? [-200, 30, 0] : [40, 120, 30], size: 60 });
  const geo = new THREE.PlaneGeometry(800, 800, 100, 100); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x - 60, z + 60); p.setY(i, Math.max(0, (1 - r / 70)) ** 1.4 * 55 + (Math.hypot(x, z) > 300 ? (Math.hypot(x, z) - 300) * .3 : 0)); }
  geo.computeVertexNormals();
  const t = new THREE.Mesh(geo, M.std(0xb99c74, { roughness: 1 })); t.receiveShadow = true; scene.add(t);
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 8, 1.6), M.std(0xffffff)); pillar.position.set(60, 59, -60); scene.add(pillar);
  const lj = label('جبل الرحمة', { size: 3 }); lj.position.set(60, 70, -60); scene.add(lj);
  const tm = new THREE.InstancedMesh(new THREE.BoxGeometry(6, 3.2, 6), M.std(0xfafafa), 600), mm = new THREE.Matrix4();
  for (let i = 0; i < 600; i++) { const x = -260 + (i % 30) * 14, z = 20 + Math.floor(i / 30) * 12; mm.makeTranslation(x, 1.6, z); tm.setMatrixAt(i, mm); }
  scene.add(tm);
  const C = crowd(scene, 1500, { mixed: false });
  for (let i = 0; i < 1500; i++) { const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 180; const x = Math.cos(a) * r - 40, z = Math.sin(a) * r * .6 - 10; C.set(i, x, 0, z, Math.random() * 6); }
  C.commit();
  const nm = new THREE.Mesh(new THREE.BoxGeometry(80, 12, 40), M.std(0xeee6d6)); nm.position.set(-200, 6, -120); scene.add(nm);
  for (const x of [-235, -165]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.4, 60, 10), M.std(0xf2ece0)); m.position.set(x, 30, -140); scene.add(m); }
  const ln = label('مسجد نمرة', { size: 3 }); ln.position.set(-200, 22, -120); scene.add(ln);
}

function buildMuzdalifah(scene) {
  skyDome(scene, '#060914', '#151b33');
  scene.fog = new THREE.Fog(0x0b1020, 80, 500);
  lights(scene, { sun: .5, hemi: .6, sky: 0x5a6a98, ground: 0x1a1410, sunPos: [-30, 60, 20], size: 50 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), M.std(0x6e5c45, { roughness: 1 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  const st = new THREE.BufferGeometry(), pts = []; for (let i = 0; i < 1200; i++) { const a = Math.random() * Math.PI * 2, e = .05 + Math.random() * 1.4; pts.push(Math.cos(a) * 900 * Math.cos(e), 900 * Math.sin(e), Math.sin(a) * 900 * Math.cos(e)); }
  st.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); scene.add(new THREE.Points(st, new THREE.PointsMaterial({ color: 0xffffff, size: 2, fog: false })));
  const moon = new THREE.Mesh(new THREE.SphereGeometry(14, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff6dd, fog: false })); moon.position.set(-300, 260, -500); scene.add(moon);
  for (let i = 0; i < 40; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, 12), M.std(0x888888)); const x = (i % 8) * 40 - 140, z = Math.floor(i / 8) * 40 - 80; l.position.set(x, 6, z); scene.add(l); const b = new THREE.PointLight(0xffd9a0, 120, 45, 2); b.position.set(x, 12, z); if (i % 3 === 0) scene.add(b); const bulb = new THREE.Mesh(new THREE.SphereGeometry(.5), new THREE.MeshBasicMaterial({ color: 0xffe2b0 })); bulb.position.set(x, 12, z); scene.add(bulb); }
  const C = crowd(scene, 1200, { mixed: false });
  for (let i = 0; i < 1200; i++) { const x = (Math.random() - .5) * 320, z = (Math.random() - .5) * 220; C.set(i, x, -.5, z, Math.random() * 6, .8); }
  C.commit();
  const mash = new THREE.Mesh(new THREE.BoxGeometry(50, 10, 30), M.std(0xe9e2d2, { emissive: 0x332a18 })); mash.position.set(0, 5, -160); scene.add(mash);
  const lb = label('المشعر الحرام', { size: 3 }); lb.position.set(0, 18, -160); scene.add(lb);
}

function buildMina(scene) {
  skyDome(scene, '#74a9de', '#f3e2c0');
  scene.fog = new THREE.Fog(0xf0e0c0, 120, 700);
  lights(scene, { sun: 2, sunPos: [40, 90, 30], size: 60 });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), M.std(0xcbb894)); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  const tm = new THREE.InstancedMesh(new THREE.ConeGeometry(5.4, 5, 4), M.std(0xffffff, { roughness: .9 }), 900), mm = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI / 4);
  const base = new THREE.InstancedMesh(new THREE.BoxGeometry(7.6, 3, 7.6), M.std(0xf4f4f0), 900);
  for (let i = 0; i < 900; i++) { const x = -270 + (i % 30) * 18 + (Math.floor(i / 30) % 6 === 0 ? 6 : 0), z = -270 + Math.floor(i / 30) * 18; if (Math.abs(z) < 10) continue; mm.compose(V3(x, 5.5, z), q, V3(1, 1, 1)); tm.setMatrixAt(i, mm); mm.makeTranslation(x, 1.5, z); base.setMatrixAt(i, mm); }
  scene.add(base, tm);
  for (let i = 0; i < 2; i++) { const h = new THREE.Mesh(new THREE.ConeGeometry(120, 90, 7), M.std(0x8a6f52, { roughness: 1 })); h.position.set(i ? 380 : -380, 45, 0); scene.add(h); }
  const C = crowd(scene, 600, { mixed: true });
  const ppl = Array.from({ length: 600 }, () => ({ x: -250 + Math.random() * 500, z: (Math.random() - .5) * 14, v: (Math.random() < .5 ? -1 : 1) * (1 + Math.random()) }));
  const upd = (dt) => { ppl.forEach((p, i) => { p.x += p.v * dt; if (p.x > 260) p.x = -260; if (p.x < -260) p.x = 260; C.set(i, p.x, 0, p.z, p.v > 0 ? -Math.PI / 2 : Math.PI / 2); }); C.commit(); };
  const lb = label('منى — مدينة الخيام', { size: 4 }); lb.position.set(0, 26, -40); scene.add(lb);
  return { upd };
}

// ---------------------------------------------------------------------
//  السيناريوهات (الخطوات)
// ---------------------------------------------------------------------
// كل خطوة: { t: عنوان، d: شرح، say?: ذكر، dur: ثوانٍ، stage: اسم المحطة، run(ctx) → دالة تحديث (t,k) }

function prayerSteps() {
  const S = (t, d, pose, dur, say, extra = {}) => ({ t, d, pose, dur, say, ...extra });
  const r1 = [
    S('النية والقيام', 'يقف مستقبلاً القبلة، وينوي بقلبه صلاة الفجر ركعتين دون تلفّظ.', P.stand, 4),
    S('تكبيرة الإحرام', 'يرفع يديه حذو منكبيه أو أذنيه ويكبّر ناظراً إلى موضع سجوده.', P.takbir, 3.5, 'اللهُ أَكْبَرُ'),
    S('القبض ودعاء الاستفتاح', 'يضع اليمنى على اليسرى على صدره، ويستفتح سراً.', P.qabd, 6, 'سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، وَتَبَارَكَ اسْمُكَ، وَتَعَالَى جَدُّكَ، وَلَا إِلَهَ غَيْرُكَ'),
    S('قراءة الفاتحة وسورة', 'يستعيذ ويبسمل ثم يقرأ الفاتحة، ويؤمّن، ثم يقرأ ما تيسر.', P.qabd, 7, 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ۝ الرَّحْمَنِ الرَّحِيمِ ۝ مَالِكِ يَوْمِ الدِّينِ…'),
    S('الركوع', 'يكبّر ويركع مستوي الظهر، يداه على ركبتيه، ويطمئن.', P.ruku, 5, 'سُبْحَانَ رَبِّيَ الْعَظِيمِ ×٣'),
    S('الرفع من الركوع', 'يرفع قائلاً: سمع الله لمن حمده، ثم يعتدل قائماً ويطمئن.', P.itidal, 5, 'سَمِعَ اللهُ لِمَنْ حَمِدَهُ — رَبَّنَا وَلَكَ الْحَمْدُ'),
    S('السجدة الأولى', 'يسجد على الأعضاء السبعة مجافياً عضديه عن جنبيه، ويطمئن.', P.sujud, 6, 'سُبْحَانَ رَبِّيَ الْأَعْلَى ×٣'),
    S('الجلسة بين السجدتين', 'يجلس مفترشاً اليسرى ناصباً اليمنى، ويطمئن.', P.jalsa, 4.5, 'رَبِّ اغْفِرْ لِي، رَبِّ اغْفِرْ لِي'),
    S('السجدة الثانية', 'يسجد كالأولى مطمئناً.', P.sujud, 5, 'سُبْحَانَ رَبِّيَ الْأَعْلَى ×٣'),
  ];
  const r2 = [
    S('القيام للركعة الثانية', 'ينهض مكبّراً، ويقرأ الفاتحة وسورة دون استفتاح.', P.qabd, 6, 'اللهُ أَكْبَرُ — الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ…'),
    S('ركوع الركعة الثانية', 'يركع ويطمئن كما في الأولى.', P.ruku, 4.5, 'سُبْحَانَ رَبِّيَ الْعَظِيمِ'),
    S('الرفع والاعتدال', 'يرفع ويعتدل قائماً.', P.itidal, 4, 'سَمِعَ اللهُ لِمَنْ حَمِدَهُ'),
    S('السجود', 'السجدة الأولى من الركعة الثانية.', P.sujud, 4.5, 'سُبْحَانَ رَبِّيَ الْأَعْلَى'),
    S('الجلسة', 'الجلوس بين السجدتين.', P.jalsa, 3.5, 'رَبِّ اغْفِرْ لِي'),
    S('السجدة الأخيرة', 'السجدة الثانية من الركعة الثانية.', P.sujud, 4.5, 'سُبْحَانَ رَبِّيَ الْأَعْلَى'),
    S('التشهد الأخير', 'يجلس ويقرأ التشهد مشيراً بسبّابته، ثم الصلاة الإبراهيمية والدعاء.', P.tashahhud, 8, 'التَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ…'),
    S('التسليم عن اليمين', 'يلتفت عن يمينه مسلّماً.', P.taslimR, 3, 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ'),
    S('التسليم عن اليسار', 'يلتفت عن يساره مسلّماً، وبهذا تمت الصلاة.', P.taslimL, 3, 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ'),
  ];
  return [...r1, ...r2];
}

// ---------------------------------------------------------------------
//  التركيب
// ---------------------------------------------------------------------
export async function mount(view, ctx) {
  const scene0 = ['salah', 'umrah', 'hajj'].includes(ctx.arg) ? ctx.arg : store.get('simScene', 'salah');
  view.innerHTML = `
  <div class="page-head"><h1>${esc(t('sim3d'))}</h1><p>محاكاة تفاعلية خاصة بالصلاة والعمرة والحج: شاهد الخطوات بجولة موجّهة، أو ادخل إلى المشهد وتجوّل فيه بنفسك</p></div>
  <div class="tabs" id="simTabs"><button data-s="salah">الصلاة</button><button data-s="umrah">العمرة</button><button data-s="hajj">الحج</button></div>
  <div class="sim" id="sim">
    <span class="sim-fps" id="simFps">— fps</span>
    <div class="sim-hint" id="simHint" hidden>اسحب للنظر • W A S D أو الأسهم للتحرك • Shift للإسراع</div>
    <div class="joy" id="joy"><i></i></div>
  </div>
  <!-- لوحة الشرح والتحكم أسفل المشهد حتى لا تحجب المحاكاة -->
  <div class="sim-panel">
    <div class="sim-ctrl" id="simModes">
      <button class="btn" data-m="guided">جولة موجّهة</button>
      <button class="btn" data-m="orbit">مدار حر</button>
      <button class="btn" data-m="fp">دخول المشهد</button>
      <button class="btn" data-m="eyes" id="eyesBtn">منظور المصلّي</button>
    </div>
    <div class="sim-caption" id="simCap"></div>
    <div class="sim-steps" id="simSteps"></div>
    <div class="sim-ctrl sim-play">
      <button class="btn" id="sPrev">→ السابق</button>
      <button class="btn" id="sReplay" title="إعادة حركة الخطوة">↺ إعادة</button>
      <button class="btn" id="sPlay" title="إيقاف الحركة مؤقتاً">⏸ إيقاف الحركة</button>
      <select id="sSpeed" style="width:auto" aria-label="سرعة الحركة"><option value=".5">×0.5</option><option value="1" selected>×1</option><option value="2">×2</option></select>
      <button class="btn primary" id="sNext">التالي ←</button>
    </div>
  </div>
  <p class="small muted">المشاهد تمثيلية تعليمية مبسّطة؛ المقاسات والمسافات تقريبية. يعمل على الحاسوب والجوال، ويخفّض دقة العرض تلقائياً للحفاظ على السلاسة.</p>`;

  const host = $('#sim');
  let eng;
  try { eng = new Engine(host); }
  catch { host.innerHTML = '<div class="empty" style="color:#fff">متصفحك لا يدعم WebGL اللازم للعرض ثلاثي الأبعاد.</div>'; return; }
  eng.onFps = (f) => { const el = $('#simFps'); if (el) el.textContent = `${f} fps`; };

  // عصا التحكم للمس
  const joy = $('#joy'), knob = joy.querySelector('i');
  let jid = null;
  joy.addEventListener('pointerdown', e => { jid = e.pointerId; joy.setPointerCapture(jid); });
  joy.addEventListener('pointermove', e => { if (e.pointerId !== jid) return; const r = joy.getBoundingClientRect(); let x = (e.clientX - r.left - 60) / 45, y = (e.clientY - r.top - 60) / 45; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } eng.fp.joy = { x, y }; knob.style.transform = `translate(${x * 35}px, ${y * 35}px)`; });
  const jend = () => { jid = null; eng.fp.joy = { x: 0, y: 0 }; knob.style.transform = ''; };
  joy.addEventListener('pointerup', jend); joy.addEventListener('pointercancel', jend);

  let steps = [], si = 0, st = 0, playing = true, speed = 1, current = null, stepUpd = null, stepDone = false;

  // ----- مشهد الصلاة -----
  function loadSalah() {
    eng.clear(); buildMosque(eng.scene);
    const me = makePerson({ robe: 0xf7f5ef }); eng.scene.add(me.root);
    const ps = poser(me); ps.now(P.stand);
    // صفّ من المصلين خلف الإمام يتابعونه
    const row = [-1.3, 1.3, -2.6, 2.6].map((x, i) => { const p = makePerson({ robe: [0xe9e3d6, 0xdfe6ee, 0xf2efe6, 0xe6e0f0][i], skin: [0xb98a5e, 0xd9b08c, 0x8d5e3c, 0xc69c72][i] }); p.root.position.set(x, 0, 1.6); eng.scene.add(p.root); const q = poser(p); q.now(P.stand); return q; });
    eng.updaters.add(dt => { ps.update(dt); row.forEach(r => r.update(dt)); });
    eng.fp.ground = () => 0; eng.fp.bounds = 9; eng.fp.center = V3(0, 0, 0); eng.fp.speed = 1.6; eng.fp.eye = 1.62;
    // منظور المصلي: الكاميرا في رأس المصلي وتتبع اتجاه نظره (موضع السجود)
    const hp = V3(), hq = new THREE.Quaternion(), look = V3();
    eng.eyes = (cam) => {
      me.J.head.getWorldPosition(hp); me.J.head.getWorldQuaternion(hq);
      cam.position.copy(hp).add(V3(0, .03, -.06).applyQuaternion(hq));
      look.set(0, -.55, -1).applyQuaternion(hq).add(cam.position);
      cam.lookAt(look);
    };
    $('#eyesBtn').hidden = false;
    steps = prayerSteps().map(s => ({ ...s, cam: () => camForPose(s.pose), run: () => { ps.set(s.pose, .9); row.forEach(r => setTimeout(() => r.set(s.pose, .9), 250)); } }));
    function camForPose(p) {
      if (p === P.sujud || p === P.jalsa || p === P.tashahhud) return [V3(3.2, 1.6, 1.2), V3(0, .45, -.3)];
      if (p === P.ruku) return [V3(3.4, 1.7, -.6), V3(0, .9, 0)];
      if (p === P.taslimR || p === P.taslimL) return [V3(0, 1.4, -3.4), V3(0, .8, 0)];
      return [V3(2.6, 1.8, -3.2), V3(0, 1.1, 0)];
    }
    eng.camera.position.set(3, 2, -4); eng.orbit.target.set(0, 1, 0);
  }

  // ----- مشهد العمرة -----
  function loadUmrah(forHajj = null) {
    eng.clear();
    const env = { haram: null, miqat: null };
    const me = makePerson({ ihram: true }); me.root.scale.setScalar(1);
    const ps = poser(me);
    let mode = 'pose', walk = null, phase = 0;
    const setStage = (name) => {
      eng.clear();
      if (name === 'miqat') { buildMiqat(eng.scene); env.haram = null; }
      else { env.haram = buildHaram(eng.scene); eng.updaters.add(env.haram.upd); }
      eng.scene.add(me.root);
      eng.updaters.add(dt => { if (mode === 'pose' || stepDone) { if (mode !== 'pose') { mode = 'pose'; ps.set(P.stand, .5); } ps.update(dt); } else if (walk) { phase += dt * walk.cadence * speed; walkCycle(me, phase); } });
      eng.fp.ground = () => 0; eng.fp.bounds = name === 'miqat' ? 120 : 125; eng.fp.center = V3(name === 'miqat' ? 0 : 20, 0, name === 'miqat' ? 0 : -60); eng.fp.speed = 4; eng.fp.eye = 1.65;
      stage = name;
    };
    let stage = null;
    const place = (p, rot) => { me.root.position.copy(p); me.root.rotation.y = rot; };
    const facing = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
    const tawafPos = (a, r = 15) => V3(Math.cos(a) * r, 0, -Math.sin(a) * r);
    const counter = (n, total, word) => `<span class="badge" style="background:#c9a227;color:#1b1405">${word} ${arNum(n)} / ${arNum(total)}</span>`;
    const tawaf = (label7, note) => ({
      t: label7, d: note, dur: 42, stage: 'haram',
      cam: () => [V3(0, 70, 55), V3(0, 0, 0)],
      run: (cap) => {
        mode = 'walk'; walk = { cadence: 7 };
        const a0 = Math.atan2(-env.haram.P.stone.z, env.haram.P.stone.x);
        return (tt, k) => {
          const laps = k * 7, a = a0 + laps * Math.PI * 2, lap = Math.min(7, Math.floor(laps) + 1);
          const r = 15 + Math.sin(laps * 3.1) * .8;
          const p = tawafPos(a, r); place(p, facing(p, tawafPos(a + .05, r)));
          walk.cadence = lap <= 3 ? 10 : 7; // الرمل في الأشواط الثلاثة الأولى
          cap(`${counter(lap, 7, 'الشوط')} ${lap <= 3 ? ' — رَمَل (إسراع مع تقارب الخطى)' : ' — مشي'}`);
          eng.follow = () => { const back = tawafPos(a - .35, r + 9); eng.orbit.target.lerp(p.clone().setY(1.2), .08); eng.camera.position.lerp(back.setY(6), .04); };
        };
      },
    });
    const sai = () => ({
      t: 'السعي بين الصفا والمروة (٧ أشواط)', d: 'يبدأ بالصفا ويختم بالمروة: الذهاب شوط والرجوع شوط، ويسرع الرجل بين العلمين الأخضرين.', dur: 46, stage: 'haram',
      say: 'إِنَّ الصَّفَا وَالْمَرْوَةَ مِنْ شَعَائِرِ اللَّهِ',
      cam: () => [V3(env.haram.P.MX + 8, 5, env.haram.P.SAFA - 26), V3(env.haram.P.MX, 1.2, env.haram.P.SAFA)],
      run: (cap) => {
        mode = 'walk'; walk = { cadence: 7 };
        const { MX, SAFA, MARWA, G1, G2 } = env.haram.P;
        return (tt, k) => {
          const laps = k * 7, lap = Math.min(7, Math.floor(laps) + 1), f = laps % 1, go = Math.floor(laps) % 2 === 0;
          const z = go ? lerp(SAFA, MARWA, f) : lerp(MARWA, SAFA, f);
          const p = V3(MX + (go ? -3 : 3), 0, z); place(p, go ? 0 : Math.PI);
          const green = z < G1 && z > G2;
          walk.cadence = green ? 12 : 7;
          cap(`${counter(lap, 7, 'الشوط')} ${go ? 'من الصفا إلى المروة' : 'من المروة إلى الصفا'}${green ? ' — بين العلمين الأخضرين: إسراع' : ''}`);
          eng.follow = () => { eng.orbit.target.lerp(p.clone().setY(1.2), .1); eng.camera.position.lerp(V3(MX + 8, 4.5, z + (go ? 16 : -16)), .05); };
        };
      },
    });
    const poseStep = (t, d, stg, at, pose, cam, say, dur = 7, seq = null) => ({
      t, d, say, dur, stage: stg, cam,
      run: () => {
        mode = 'pose'; walk = null; const p = typeof at === 'function' ? at() : at;
        place(p.pos, p.rot); ps.now(P.stand);
        const me_ = current; if (seq) seq.forEach(([time, ps_]) => setTimeout(() => { if (current === me_) ps.set(ps_, .9); }, time * 1000 / speed)); else ps.set(pose, .9);
        eng.follow = null;
      },
    });
    const H = () => env.haram.P;
    const S = [
      poseStep('الإحرام من الميقات', 'يغتسل ويتطيّب في بدنه، ويلبس الإزار والرداء، وينوي العمرة ويلبّي.', 'miqat', { pos: V3(0, 0, -6), rot: Math.PI }, P.dua, () => [V3(3.5, 2, 1.5), V3(0, 1.4, -8)], 'لَبَّيْكَ اللَّهُمَّ عُمْرَةً — لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ'),
      poseStep('الوصول إلى المسجد الحرام', 'يدخل المسجد مقدّماً رجله اليمنى قائلاً دعاء الدخول، ويقطع التلبية عند بدء الطواف.', 'haram', () => ({ pos: V3(45, 0, -30), rot: facing(V3(45, 0, -30), V3(0, 0, 0)) }), P.stand, () => [V3(70, 18, -55), V3(0, 6, 0)], 'بِسْمِ اللَّهِ وَالصَّلَاةُ وَالسَّلَامُ عَلَى رَسُولِ اللَّهِ، اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ', 8),
      poseStep('استقبال الحجر الأسود', 'يبدأ الطواف من محاذاة الحجر الأسود؛ يستلمه ويقبّله إن تيسّر، وإلا أشار إليه بيده اليمنى وكبّر.', 'haram', () => ({ pos: H().stone.clone(), rot: facing(H().stone, V3(0, 0, 0)) }), P.istilam, () => [H().stone.clone().add(V3(6, 2.5, 4)), H().stone.clone().setY(1.5)], 'بِسْمِ اللَّهِ، وَاللَّهُ أَكْبَرُ', 7),
      tawaf('الطواف سبعة أشواط', 'يجعل الكعبة عن يساره، ويطوف سبعة أشواط، يرمل في الثلاثة الأولى، ويستلم الركن اليماني إن تيسّر، ويقول بين الركنين: ربنا آتنا في الدنيا حسنة…'),
      poseStep('ركعتا الطواف خلف المقام', 'يصلي ركعتين خلف مقام إبراهيم يقرأ فيهما الكافرون والإخلاص.', 'haram', () => { const m = H().maqam, dir = m.clone().normalize(); const pos = m.clone().add(dir.multiplyScalar(4)); return { pos, rot: facing(pos, V3(0, 0, 0)) }; }, null, () => { const m = H().maqam, d = m.clone().normalize(); return [m.clone().add(d.multiplyScalar(11)).add(V3(3, 3, 0)), m.clone().setY(1)]; }, 'وَاتَّخِذُوا مِنْ مَقَامِ إِبْرَاهِيمَ مُصَلًّى', 14,
        [[0, P.takbir], [1, P.qabd], [3.5, P.ruku], [5, P.itidal], [6, P.sujud], [7.2, P.jalsa], [8.2, P.sujud], [9.5, P.tashahhud], [12, P.taslimR], [13, P.taslimL]]),
      poseStep('الشرب من زمزم', 'يُستحب أن يشرب من ماء زمزم ويدعو بما شاء.', 'haram', { pos: V3(38, 0, -23), rot: facing(V3(38, 0, -23), V3(40, 0, -25)) }, P.dua, () => [V3(46, 3, -18), V3(40, 1, -25)], 'ماءُ زَمْزَمَ لِما شُرِبَ له', 7),
      poseStep('الرقيّ على الصفا', 'يرقى الصفا مستقبلاً القبلة رافعاً يديه، فيوحّد الله ويكبّره ويدعو ثلاثاً.', 'haram', () => ({ pos: V3(H().MX, 0, H().SAFA - 2), rot: facing(V3(H().MX, 0, H().SAFA), V3(0, 0, 0)) }), P.dua, () => [V3(H().MX - 8, 4, H().SAFA - 14), V3(H().MX, 1.2, H().SAFA)], 'أَبْدَأُ بِمَا بَدَأَ اللَّهُ بِهِ — لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ…', 9),
      sai(),
      poseStep('الحلق أو التقصير — تمت العمرة', 'يحلق الرجل رأسه أو يقصّر من جميعه، والحلق أفضل، وتقصّر المرأة قدر أنملة. وبذلك يتحلّل من إحرامه.', 'haram', () => ({ pos: V3(H().MX, 0, H().MARWA + 6), rot: Math.PI }), P.dua, () => [V3(H().MX + 6, 3, H().MARWA + 14), V3(H().MX, 1.2, H().MARWA + 6)], 'تَقَبَّلَ اللَّهُ مِنَّا وَمِنْكُمْ', 8),
    ];
    steps = forHajj ? forHajj(S, { tawaf, sai, poseStep, H, setStage: (n) => setStage(n) }) : S;
    steps.forEach(s => { s._setStage = () => { if (s.stage && s.stage !== stage) setStage(s.stage); }; });
    $('#eyesBtn').hidden = true;
  }

  // ----- مشهد الحج -----
  function loadHajj() {
    let cur = null, map = null;
    const me = makePerson({ ihram: true }); const ps = poser(me);
    let mode = 'pose', phase = 0;
    const stageBuild = {
      map: () => { map = buildMashaer(eng.scene); }, mapNight: () => { map = buildMashaer(eng.scene, { night: true }); },
      mina: () => { const m = buildMina(eng.scene); eng.updaters.add(m.upd); },
      arafat: () => buildArafat(eng.scene), arafatDusk: () => buildArafat(eng.scene, { dusk: true }),
      muzdalifah: () => buildMuzdalifah(eng.scene),
      jamarat: () => { const j = buildJamarat(eng.scene); eng.updaters.add(j.upd); cur.jam = j; },
      haram: () => { const h = buildHaram(eng.scene); eng.updaters.add(h.upd); cur.haram = h; },
    };
    cur = {};
    const setStage = (n) => {
      if (cur.name === n) return;
      eng.clear(); cur = { name: n };
      stageBuild[n]();
      eng.scene.add(me.root); me.root.visible = !n.startsWith('map');
      eng.updaters.add(dt => { if (mode === 'pose' || stepDone) { if (mode !== 'pose') { mode = 'pose'; ps.set(P.stand, .5); } ps.update(dt); } else { phase += dt * 7 * speed; walkCycle(me, phase); } });
      const big = n.startsWith('map');
      eng.fp.ground = big ? (x, z) => map.H(x, z) : () => 0; eng.fp.bounds = big ? 1400 : 380; eng.fp.center = big ? V3(700, 0, 60) : V3(0, 0, 0); eng.fp.speed = big ? 60 : 4; eng.fp.eye = big ? 3 : 1.65;
    };
    const place = (p, r) => { me.root.position.copy(p); me.root.rotation.y = r; };
    const mapTravel = (t, d, from, to, night, crowdAt, dur = 14, say) => ({
      t, d, dur, say, stage: night ? 'mapNight' : 'map',
      cam: () => [V3(lerp(from, to, .5) * 1450 / 1 - 200, 520, 600), V3(lerp(from, to, .5) * 1450, 0, 60)],
      run: () => {
        mode = 'pose'; if (crowdAt) map.placeCrowd(...crowdAt);
        return (tt, k) => {
          const u = lerp(from, to, ease(k)), p = map.curve.getPointAt(u);
          map.beacon.position.set(p.x, map.H(p.x, p.z) + 10, p.z);
          eng.follow = () => { eng.orbit.target.lerp(map.beacon.position, .06); eng.camera.position.lerp(V3(p.x - 160, 260, p.z + 300), .03); };
        };
      },
    });
    const still = (t, d, stg, cam, say, pose, at, dur = 10, seq = null, fn = null) => ({
      t, d, say, dur, stage: stg, cam,
      run: () => {
        mode = 'pose'; eng.follow = null; if (at) place(at.pos, at.rot); ps.now(P.stand);
        const me_ = current; if (seq) seq.forEach(([tm, p]) => setTimeout(() => { if (current === me_) ps.set(p, .6); }, tm * 1000 / speed)); else if (pose) ps.set(pose, .9);
        return fn ? fn() : null;
      },
    });
    // رمي سبع حصيات مع حركة اليد وعداد
    const stoning = (t, d, which, count = 7) => ({
      t, d, dur: count === 7 ? 16 : 30, stage: 'jamarat', say: 'اللهُ أَكْبَرُ (مع كل حصاة)',
      cam: () => [V3(150, 6, 22), V3(150, 3, 0)],
      run: (cap) => {
        mode = 'pose'; eng.follow = null;
        const seq = which === 'all' ? [0, 1, 2] : [2];
        const pebbles = []; const pg = new THREE.SphereGeometry(.08, 6, 4), pm = M.std(0x555555);
        return (tt, k) => {
          const per = 1 / seq.length, idx = Math.min(seq.length - 1, Math.floor(k / per)), lk = (k - idx * per) / per;
          const pit = cur.jam.pits[seq[idx]];
          const pos = V3(pit.x, .6, 9); place(pos, 0);
          eng.orbit.target.lerp(V3(pit.x, 2, 4), .08); eng.camera.position.lerp(V3(pit.x + 6, 6.5, 19), .05);
          const n = Math.min(7, Math.floor(lk * 7.999) + 1), sub = (lk * 7) % 1;
          ps.now(sub < .5 ? P.throw0 : P.throw1);
          if (sub > .5 && !pebbles[idx * 7 + n]) {
            const m = new THREE.Mesh(pg, pm); m.position.set(pit.x + .3, 2.2, 8); eng.scene.add(m);
            const v = V3((Math.random() - .5) * 1.2, 4, -7.5); pebbles[idx * 7 + n] = m;
            const life = { t: 0 }; eng.updaters.add(function f(dt) { life.t += dt; m.position.addScaledVector(v, dt); v.y -= 9.8 * dt; if (m.position.y < 1.4) { eng.updaters.delete(f); m.position.y = 1.4; } });
          }
          const names = ['الصغرى', 'الوسطى', 'العقبة الكبرى'];
          cap(`<span class="badge" style="background:#c9a227;color:#1b1405">${names[seq[idx]]} — الحصاة ${arNum(n)} / ٧</span>${which === 'all' && seq[idx] < 2 ? ' ثم يقف مستقبلاً القبلة فيدعو طويلاً' : ''}`);
        };
      },
    });
    const um = { tawaf: null };
    steps = [
      mapTravel('نظرة عامة على المشاعر المقدسة', 'تبدأ رحلة الحج من مكة إلى منى ثم عرفات فمزدلفة ثم العودة إلى منى ومكة. المسافة من المسجد الحرام إلى عرفات نحو 20 كم.', 0, 1, false, [590, 10, 120, 50], 16),
      still('يوم التروية: الإحرام بالحج', 'في الثامن من ذي الحجة يحرم المتمتع بالحج من مكانه ضحى ويلبّي.', 'haram', () => [V3(30, 6, -30), V3(0, 4, 0)], 'لَبَّيْكَ اللَّهُمَّ حَجًّا', P.dua, { pos: V3(22, 0, -18), rot: Math.atan2(22, 18) }, 8),
      mapTravel('التوجّه إلى منى', 'يتوجه الحجاج إلى منى فيصلون بها الظهر والعصر والمغرب والعشاء والفجر قصراً بلا جمع.', 0, .42, false, [590, 10, 120, 50], 12, 'لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ'),
      still('المبيت بمنى', 'يبيت الحجاج ليلة التاسع في منى مع الإكثار من التلبية والذكر.', 'mina', () => [V3(30, 30, 80), V3(0, 3, 0)], 'لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ', P.stand, { pos: V3(0, 0, 0), rot: 0 }, 9),
      mapTravel('يوم عرفة: المسير إلى عرفات', 'بعد طلوع شمس التاسع يسير الحجاج إلى عرفة؛ والوقوف بها ركن الحج الأعظم: «الحج عرفة».', .42, 1, false, [1430, 120, 180, 120], 12),
      still('الوقوف بعرفة', 'يصلي الظهر والعصر جمعاً وقصراً، ثم يتفرغ للذكر والدعاء مستقبلاً القبلة رافعاً يديه حتى غروب الشمس.', 'arafat', () => [V3(-60, 40, 160), V3(30, 20, -40)], 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', P.dua, { pos: V3(-10, 0, 40), rot: 0 }, 14),
      mapTravel('النفرة إلى مزدلفة بعد الغروب', 'يدفع الحجاج بعد غروب الشمس إلى مزدلفة بسكينة ووقار.', 1, .63, true, [900, 80, 100, 60], 12),
      still('المبيت بمزدلفة', 'يصلي المغرب والعشاء جمعاً، ويبيت حتى الفجر، ثم يقف عند المشعر الحرام يدعو حتى الإسفار. ويلتقط الحصى من أي مكان.', 'muzdalifah', () => [V3(12, 4, 18), V3(0, .6, 0)], 'اللَّهُمَّ إِنِّي أَسْأَلُكَ…', P.sit, { pos: V3(0, -.2, 0), rot: 0 }, 11),
      mapTravel('الدفع إلى منى يوم النحر', 'يدفع قبل طلوع الشمس إلى منى لرمي جمرة العقبة.', .63, .25, false, [430, -26, 70, 25], 10),
      stoning('رمي جمرة العقبة يوم النحر', 'يرمي جمرة العقبة وحدها بسبع حصيات متعاقبات، يكبّر مع كل حصاة، ويقطع التلبية مع أول حصاة.', 'aqaba'),
      still('الهدي والحلق — التحلل الأول', 'يذبح هديه (أو يوكّل)، ثم يحلق رأسه أو يقصّر؛ فيحلّ له كل شيء إلا النساء.', 'mina', () => [V3(8, 4, 12), V3(0, 1.2, 0)], 'بِسْمِ اللَّهِ وَاللَّهُ أَكْبَرُ', P.dua, { pos: V3(0, 0, 0), rot: 0 }, 9),
      { ...still('طواف الإفاضة والسعي', 'ينزل إلى مكة فيطوف طواف الإفاضة (ركن)، ويسعى المتمتع بين الصفا والمروة؛ فيتحلل التحلل الثاني.', 'haram', () => [V3(0, 70, 55), V3(0, 0, 0)], null, null, null, 18), run: (cap) => {
        mode = 'walk';
        return (tt, k) => { const a = k * 7 * Math.PI * 2, p = V3(Math.cos(a) * 15, 0, -Math.sin(a) * 15); place(p, Math.atan2(-(Math.cos(a + .05) * 15 - p.x), -(-Math.sin(a + .05) * 15 - p.z))); cap(`<span class="badge" style="background:#c9a227;color:#1b1405">الشوط ${arNum(Math.min(7, Math.floor(k * 7) + 1))} / ٧</span>`); eng.follow = () => { eng.orbit.target.lerp(p.clone().setY(1), .08); eng.camera.position.lerp(V3(Math.cos(a - .35) * 24, 6, -Math.sin(a - .35) * 24), .04); }; };
      } },
      stoning('أيام التشريق: رمي الجمرات الثلاث', 'في 11 و12 (و13 لمن تأخّر) يرمي بعد الزوال الصغرى ثم الوسطى ثم العقبة، كل واحدة بسبع حصيات، ويقف للدعاء بعد الأوليين.', 'all', 21),
      { ...still('طواف الوداع', 'إذا أراد السفر طاف للوداع سبعة أشواط بلا سعي، ليكون آخر عهده بالبيت. تقبّل الله منا ومنكم.', 'haram', () => [V3(-30, 20, 40), V3(0, 5, 0)], 'رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ', null, null, 14), run: (cap) => {
        mode = 'walk';
        return (tt, k) => { const a = k * 7 * Math.PI * 2 + 1, p = V3(Math.cos(a) * 16, 0, -Math.sin(a) * 16); place(p, Math.atan2(-(Math.cos(a + .05) * 16 - p.x), -(-Math.sin(a + .05) * 16 - p.z))); cap(''); eng.follow = () => { eng.orbit.target.lerp(V3(0, 5, 0), .05); }; };
      } },
    ];
    steps.forEach(s => { s._setStage = () => setStage(s.stage); });
    $('#eyesBtn').hidden = true;
  }

  // ----- تشغيل الخطوات -----
  const cap = $('#simCap');
  function renderSteps() {
    $('#simSteps').innerHTML = steps.map((s, i) => `<button data-i="${i}" class="${i === si ? 'on' : ''}">${arNum(i + 1)}. ${esc(s.t)}</button>`).join('');
    $$('#simSteps button').forEach(b => b.onclick = () => go(+b.dataset.i));
    $('#simSteps button.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  function go(i) {
    // التنقل يدوي فقط: لا تلتف القائمة ولا تنتقل الخطوات من تلقاء نفسها
    si = Math.max(0, Math.min(steps.length - 1, i)); st = 0; stepDone = false;
    const s = steps[si];
    s._setStage?.();
    let extra = '';
    const setExtra = (h) => { extra = h; paint(); };
    const paint = () => { cap.innerHTML = `<div class="sim-count">الخطوة ${arNum(si + 1)} من ${arNum(steps.length)}</div><b>${esc(s.t)}</b> ${extra}<div>${esc(s.d)}</div>${s.say ? `<div class="say">${esc(s.say)}</div>` : ''}<div class="sim-done" id="simDone" hidden>اكتملت حركة هذه الخطوة — ${si < steps.length - 1 ? 'اضغط «التالي» للمتابعة' : 'هذه آخر خطوة'}</div>`; };
    paint();
    eng.follow = null;
    current = s;
    const r = s.run?.(setExtra);
    stepUpd = typeof r === 'function' ? r : null;
    if (s.cam && (eng.mode === 'guided' || eng.mode === 'orbit')) { const [p, tg] = s.cam(); eng.flyTo(p, tg, 1.4); }
    renderSteps();
    $('#sPrev').disabled = si === 0; $('#sNext').disabled = si === steps.length - 1;
  }
  const tickSteps = (dt) => {
    if (!current) return;
    if (playing && !stepDone) st = Math.min(current.dur, st + dt * speed);
    const k = Math.min(1, st / current.dur);
    stepUpd?.(st, k);
    // عند اكتمال حركة الخطوة يبقى المشهد عند آخر وضع وينتظر ضغط المستخدم
    if (!stepDone && st >= current.dur) { stepDone = true; const d = $('#simDone'); if (d) d.hidden = false; }
  };
  // نحافظ على مُحدِّث الخطوات حتى بعد إعادة بناء المحطات
  const origClear = eng.clear.bind(eng);
  eng.clear = () => { origClear(); eng.updaters.add(tickSteps); };

  function load(name) {
    store.set('simScene', name);
    $$('#simTabs button').forEach(b => b.classList.toggle('on', b.dataset.s === name));
    current = null; stepUpd = null;
    if (name === 'salah') loadSalah(); else if (name === 'umrah') loadUmrah(); else loadHajj();
    eng.updaters.add(tickSteps);
    setMode(eng.mode === 'eyes' && name !== 'salah' ? 'guided' : eng.mode);
    go(0);
  }
  function setMode(m) {
    eng.setMode(m);
    $$('#simModes [data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    $('#simHint').hidden = m !== 'fp';
    if (m === 'fp') { const p = eng.camera.position; p.y = eng.fp.ground(p.x, p.z) + eng.fp.eye; }
    if ((m === 'guided' || m === 'orbit') && current?.cam) { const [p, tg] = current.cam(); eng.flyTo(p, tg, 1); }
  }
  $$('#simTabs button').forEach(b => b.onclick = () => load(b.dataset.s));
  $$('#simModes [data-m]').forEach(b => b.onclick = () => setMode(b.dataset.m));
  $('#sPrev').onclick = () => go(si - 1);
  $('#sNext').onclick = () => go(si + 1);
  $('#sPlay').onclick = (e) => { playing = !playing; e.currentTarget.textContent = playing ? '⏸ إيقاف الحركة' : '▶ متابعة الحركة'; };
  $('#sReplay').onclick = () => go(si);
  // لوحة المفاتيح: الأسهم للتنقل بين الخطوات (عدا وضع دخول المشهد حيث تُستخدم للحركة)
  const onKey = (e) => {
    if (eng.mode === 'fp' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    if (e.key === 'ArrowLeft' || e.key === 'PageDown') { e.preventDefault(); go(si + 1); }
    if (e.key === 'ArrowRight' || e.key === 'PageUp') { e.preventDefault(); go(si - 1); }
  };
  document.addEventListener('keydown', onKey);
  // عند الدخول إلى المشهد نُمرّر الصفحة ليظهر المشهد كاملاً
  $('#simModes [data-m="fp"]').addEventListener('click', () => host.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  $('#sSpeed').onchange = (e) => { speed = +e.target.value; };
  const onVis = () => { if (document.hidden) eng.clock.stop(); else eng.clock.start(); };
  document.addEventListener('visibilitychange', onVis);
  load(scene0);
  // واجهة للاختبار الآلي
  window.__sim = { eng, go: (i) => go(i), load, setMode, stop: () => { playing = false; } };
  return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis); eng.fp.cleanup(); eng.dispose(); delete window.__sim; };
}
