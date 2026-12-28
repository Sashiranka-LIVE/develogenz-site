// The works stage: every poster is a 3D print on a ring. Drag to turn it, tap to open it.
import * as T from './three.min.js';
import { image } from './load.js';

const round = (w, h, r) => { const s = new T.Shape(), x = -w/2, y = -h/2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI/2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI/2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI/2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI*1.5); return s; };
const slab = (w, h, d, r, b = .02) => { const g = new T.ExtrudeGeometry(round(w - 2*b, h - 2*b, r), { depth: d - 2*b, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, b - d/2); return g; };
const pane = (w, h, r) => { const g = new T.ShapeGeometry(round(w, h, r), 10), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i)/w + .5, p.getY(i)/h + .5); return g; };

export function createDevices(canvas, projects, { calm, onPick, onOpen }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .1, 60);
  scene.add(new T.HemisphereLight('#fff6ea', '#2a2622', 1.5));
  const key = new T.DirectionalLight('#ffffff', 2.4); key.position.set(-3, 5, 6); scene.add(key);
  const rim = new T.PointLight('#ff4226', 90, 14); rim.position.set(3.2, 2.6, -2.6); scene.add(rim);
  const rim2 = new T.PointLight('#ff4226', 40, 12); rim2.position.set(-4, -.6, -2); scene.add(rim2);
  const shell = new T.MeshStandardMaterial({ color: '#46433e', roughness: .5, metalness: .35 });
  const hits = [];

  const face = p => {
    const m = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    image(p.image).then(i => { const t = new T.Texture(i); t.needsUpdate = true; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.needsUpdate = true; dirty = true; }).catch(() => {});
    return m;
  };
  // the back of every print: brand red with the initials
  const mark = document.createElement('canvas'); mark.width = mark.height = 512;
  const c = mark.getContext('2d'); c.fillStyle = '#ff4226'; c.fillRect(0, 0, 512, 512); c.fillStyle = '#0c0c0b'; c.font = '700 210px -apple-system, BlinkMacSystemFont, Inter, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TL', 250, 268);
  const back = new T.CanvasTexture(mark); back.colorSpace = T.SRGBColorSpace;
  const items = projects.map((p, i) => {
    const mat = face(p), g = new T.Group(), body = new T.Group(), h = p.w === p.h ? 2.5 : 3, w = h*p.w/p.h;
    body.add(new T.Mesh(slab(w + .08, h + .08, .09, .03), shell));
    const front = new T.Mesh(pane(w, h, .02), mat); front.position.z = .047; body.add(front);
    const rear = new T.Mesh(pane(w, h, .02), new T.MeshStandardMaterial({ map: back, roughness: .8 })); rear.rotation.y = Math.PI; rear.position.z = -.047; body.add(rear);
    // keep the initials square on tall prints
    if (w !== h) { const u = rear.geometry.attributes.uv; for (let k = 0; k < u.count; k++) u.setY(k, (u.getY(k) - .5)*h/w + .5); }
    g.add(body); scene.add(g); body.traverse(o => { if (o.isMesh) { o.userData.i = i; hits.push(o); } });
    return { g, mat, at: i };
  });

  let now = 0, W = 0, H = 0, zoom = 1, dirty = true, spin = 0, tilt = 0, down = null;
  const vel = { s: 0 }, ray = new T.Raycaster(), v2 = new T.Vector2();
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === W && h === H)) return; W = w; H = h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 3)); renderer.setSize(w, h, false); camera.aspect = w/h; const fit = Math.max(8.2, 4.75/2/Math.tan(Math.PI/12)/camera.aspect); zoom = Math.min(1.42, 2*fit*Math.tan(Math.PI/12)*.88/3.08); camera.position.set(0, .5, fit); camera.lookAt(0, .02, 0); camera.updateProjectionMatrix(); dirty = true; }
  const cast = e => { const b = canvas.getBoundingClientRect(); v2.set((e.clientX - b.left)/b.width*2 - 1, -((e.clientY - b.top)/b.height*2 - 1)); ray.setFromCamera(v2, camera); return ray.intersectObjects(hits)[0]; };
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, x0: e.clientX, at: e.timeStamp, far: 0 }; });
  addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y; down.x = e.clientX; down.y = e.clientY; down.far += Math.abs(dx) + Math.abs(dy);
    spin += dx*.0085; vel.s = dx*.0085; if (e.pointerType === 'mouse') tilt = Math.max(-.5, Math.min(.6, tilt + dy*.005)); dirty = true;
  });
  addEventListener('pointerup', e => {
    const far = down ? e.clientX - down.x0 : 0;
    // a quick swipe brings the next one forward; a slow drag turns the one in front
    if (down && e.timeStamp - down.at < 320 && Math.abs(far) > 45) { down = null; onPick(now - Math.sign(far)); return; }
    if (down && down.far < 7 && e.target === canvas) { const h = cast(e); if (h) { const i = h.object.userData.i; if (i !== now) onPick(i); else onOpen(); } } down = null; });
  addEventListener('pointercancel', () => { down = null; });

  const damp = (a, b, k, dt) => a + (b - a)*(calm ? 1 : 1 - Math.exp(-k*dt));
  return {
    size, turn(a) { spin += a; dirty = true; },
    pick(i) { now = i; spin = 0; tilt = 0; vel.s = 0; dirty = true; },
    frame(dt) {
      const n = items.length; let moving = !!down;
      if (!down) { spin += vel.s; vel.s *= Math.exp(-dt*4); if (Math.abs(vel.s) > 1e-4) moving = true; }
      for (let i = 0; i < n; i++) {
        const it = items[i]; let off = i - now; if (off > n/2) off -= n; if (off < -n/2) off += n;
        const before = it.at; if (Math.abs(off - it.at) > n/2) it.at += off > it.at ? n : -n; it.at = damp(it.at, off, 5.5, dt); if (Math.abs(it.at - before) > 1e-4) moving = true;
        const a = it.at, d = Math.min(1, Math.abs(a));
        it.g.position.set(Math.sign(a)*(d*3.1 + Math.max(0, Math.abs(a) - 1)*1.6), -d*.1, -d*4.4 - Math.max(0, Math.abs(a) - 1)*2);
        const rest = -.42, wantY = i === now ? rest + spin : -Math.sign(a)*.5, wantX = i === now ? .1 + tilt : .1;
        const y0 = it.g.rotation.y; it.g.rotation.y = damp(y0, wantY, 9, dt); it.g.rotation.x = damp(it.g.rotation.x, wantX, 9, dt); if (Math.abs(it.g.rotation.y - y0) > 1e-4) moving = true;
        const sc = i === now ? zoom : 1; it.g.scale.setScalar(damp(it.g.scale.x, sc, 6, dt));
        it.mat.color.setScalar(1 - d*.72); it.g.visible = Math.abs(a) < 1.9;
      }
      if (moving || dirty) { renderer.render(scene, camera); dirty = moving; }
    },
  };
}
