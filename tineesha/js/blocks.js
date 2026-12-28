// The tools: a box of toy blocks, one per tool, with the tool's own logo on every side.
// They fall in, pile up and can be thrown around. The block you pick is held up at the top.
import * as T from './three.min.js';
import * as P from './cannon.min.js';
import { image } from './load.js';

const FOV = 26, SIDE = 1, ROOM = .1; // block size and the free depth around it

export function createBlocks(canvas, skills, { calm, onPick }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, .1, 100);
  scene.add(new T.HemisphereLight('#ffffff', '#ffe3da', 2.5));
  const sun = new T.DirectionalLight('#ffffff', 1.7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
  scene.add(sun, sun.target);
  const shade = new T.ShadowMaterial({ color: '#4a0a00', opacity: .42 });
  const wall = new T.Mesh(new T.PlaneGeometry(80, 60), shade), floor = new T.Mesh(new T.PlaneGeometry(80, 6), shade);
  wall.position.z = -SIDE/2 - ROOM; floor.rotation.x = -Math.PI/2; wall.receiveShadow = floor.receiveShadow = true; scene.add(wall, floor);

  const world = new P.World({ gravity: new P.Vec3(0, -16, 0) });
  world.solver.iterations = 14; world.defaultContactMaterial.friction = .1; world.defaultContactMaterial.restitution = .22;
  const plane = (x, y, z, ax, angle) => { const b = new P.Body({ type: P.Body.STATIC, shape: new P.Plane() }); b.quaternion.setFromAxisAngle(ax, angle); b.position.set(x, y, z); world.addBody(b); return b; };
  const X = new P.Vec3(1, 0, 0), Y = new P.Vec3(0, 1, 0);
  const ground = plane(0, 0, 0, X, -Math.PI/2), sideL = plane(0, 0, 0, Y, Math.PI/2), sideR = plane(0, 0, 0, Y, -Math.PI/2);
  plane(0, 0, -SIDE/2 - ROOM, Y, 0); plane(0, 0, SIDE/2 + ROOM, Y, Math.PI);

  const shape = new T.RoundedBoxGeometry(SIDE, SIDE, SIDE, 5, .11);
  let dirty = true, W = 0, H = 0, unit = 90, dist = 10, half = 2, low = -2, held = -1, grab = null, down = null, still = 0, dropped = false, turn = 0, spin = 0;
  const items = skills.map((s, i) => {
    const mat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .42 });
    image(`img/tools/${s.logo}.webp`).then(img => {
      const c = document.createElement('canvas'), n = 512, g = c.getContext('2d'); c.width = c.height = n;
      g.fillStyle = s.face || '#ffffff'; g.fillRect(0, 0, n, n);
      const w = n*(s.size || .84); g.drawImage(img, (n - w)/2, (n - w)/2, w, w);
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; mat.map = t; mat.needsUpdate = true; dirty = true;
    }).catch(() => {});
    const mesh = new T.Mesh(shape, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.i = i; scene.add(mesh);
    const body = new P.Body({ mass: 1, shape: new P.Box(new P.Vec3(SIDE/2, SIDE/2, SIDE/2)), linearDamping: .05, angularDamping: .25 });
    world.addBody(body); return { mesh, body, size: 1 };
  });

  // drop every block from above, in rows
  function drop() {
    const across = Math.max(2, Math.floor(half*2/1.06)), gap = Math.min(1.22, (half*2 - 1.12)/(across - 1)); let k = 0;
    items.forEach((it, i) => {
      if (i === held) return;
      const row = Math.floor(k/across), col = k % across; k++;
      it.body.position.set((col - (across - 1)/2)*gap + (row % 2 ? .05 : -.05), -low + 1.2 + row*1.7 + (col*7 % 3)*.35, 0);
      it.body.velocity.set(0, -2, 0); it.body.angularVelocity.set(0, 0, ((i*37 % 7) - 3)*1.1); it.body.quaternion.setFromAxisAngle(new P.Vec3(0, 0, 1), ((i*53 % 9) - 4)*.16);
    });
    dropped = true; still = 0;
    if (calm) for (let n = 0; n < 420; n++) step(1/60);
  }
  const axis = new P.Vec3(), up = new P.Quaternion(), goal = new T.Vector3();
  function step(h) {
    items.forEach((it, i) => {
      const b = it.body; if (i === held) return;
      // weighted like a roly-poly, so the logos come to rest the right way up
      b.quaternion.conjugate(up); if (up.w < 0) up.set(-up.x, -up.y, -up.z, -up.w);
      const a = 2*Math.acos(Math.min(1, up.w)), s = Math.sqrt(Math.max(1e-9, 1 - up.w*up.w));
      axis.set(up.x/s, up.y/s, up.z/s);
      const k = a > .001 ? Math.min(a, 1.7)*11 : 0, w = b.angularVelocity;
      b.torque.set(axis.x*k - w.x*.35, axis.y*k - w.y*.35, axis.z*k - w.z*.35);
    });
    if (grab) {
      const b = items[grab.i].body, m = v => Math.max(-16, Math.min(16, v));
      b.velocity.set(m((grab.x - b.position.x)*14), m((grab.y - b.position.y)*14), 0);
    }
    world.step(h);
    const lim = half - SIDE*.4; // nothing leaves the box, however hard it is thrown
    for (const { body: b } of items) { if (Math.abs(b.position.x) > lim + .4) { b.position.x = Math.sign(b.position.x)*lim; b.velocity.x = 0; } if (b.position.y < low) { b.position.y = low + 1; b.velocity.set(0, 0, 0); } b.position.z = Math.max(-.2, Math.min(.2, b.position.z)); }
  }

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === W && h === H)) return;
    W = w; H = h; unit = Math.max(74, Math.min(148, w/4.8, w/8.2 + 30));
    dist = H/unit/2/Math.tan(FOV*Math.PI/360) + SIDE/2; half = W/unit/2 - .12; low = -H/unit/2 + .16;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 3)); renderer.setSize(w, h, false);
    camera.aspect = w/h; camera.updateProjectionMatrix();
    floor.position.y = ground.position.y = low; sideL.position.x = -half; sideR.position.x = half;
    [ground, sideL, sideR].forEach(b => { b.aabbNeedsUpdate = true; });
    const c = sun.shadow.camera; c.left = -half - 1; c.right = half + 1; c.top = H/unit/2 + 2; c.bottom = low - 1; c.near = 1; c.far = 40; c.updateProjectionMatrix();
    sun.position.set(-4, 9, 13);
    const px = unit*1.26, edge = Math.max(20, Math.min(72, W*.044)); // where the held block floats
    goal.set(((edge + px*.62) - W/2)/unit, (H/2 - px*.66)/unit, 1.5);
    const near = (dist - goal.z)/(dist - .5); goal.x *= near; goal.y *= near;
    canvas.parentElement.style.setProperty('--held', `${Math.round(edge + px*1.42)}px`);
    if (dropped) { drop(); }
    dirty = true;
  }

  const ray = new T.Raycaster(), v2 = new T.Vector2(), look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  const spot = e => { const b = canvas.getBoundingClientRect(); return { u: (e.clientX - b.left)/b.width*2 - 1, v: -((e.clientY - b.top)/b.height*2 - 1) }; };
  const cast = e => { const s = spot(e); v2.set(s.u, s.v); ray.setFromCamera(v2, camera); return ray.intersectObjects(items.map(i => i.mesh))[0]; };
  const at = e => { const s = spot(e); return { x: s.u*W/unit/2 + camera.position.x*0, y: s.v*H/unit/2 }; };
  const take = e => { const p = at(e), b = items[down.i].body; grab = { i: down.i, x: p.x, y: p.y, dx: b.position.x - p.x, dy: b.position.y - p.y }; canvas.style.cursor = 'grabbing'; still = 0; };
  canvas.addEventListener('pointerdown', e => {
    const h = cast(e); if (!h) return; down = { i: h.object.userData.i, x: e.clientX, y: e.clientY, far: 0, id: e.pointerId };
    // on a touch screen: swipe up or down to scroll, hold a block or pull it sideways to lift it
    if (e.pointerType !== 'mouse' && down.i !== held) down.wait = setTimeout(() => { if (down) take(e); }, 190);
  });
  canvas.addEventListener('touchmove', e => { if (grab) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('contextmenu', e => { if (grab || down) e.preventDefault(); });
  addEventListener('pointermove', e => {
    if (e.target === canvas) { const s = spot(e); aim.x = s.u; aim.y = s.v; dirty = true; if (e.pointerType === 'mouse' && !grab) canvas.style.cursor = cast(e) ? 'grab' : ''; }
    if (!down || e.pointerId !== down.id) return;
    down.far = Math.max(down.far, Math.hypot(e.clientX - down.x, e.clientY - down.y));
    if (down.i === held) { spin += (e.clientX - (down.last ?? down.x))*.012; down.last = e.clientX; dirty = true; return; }
    if (!grab && down.far > 7) { clearTimeout(down.wait); take(e); }
    if (grab) { const p = at(e); grab.x = Math.max(-half + .5, Math.min(half - .5, p.x)); grab.y = Math.max(low + .5, p.y); still = 0; }
  });
  const end = e => {
    if (!down || e.pointerId !== down.id) return; clearTimeout(down.wait);
    if (e.type === 'pointerup' && down.far < 8 && !grab) { if (down.i === held) turn += Math.PI*2; else onPick(down.i); }
    grab = down = null; canvas.style.cursor = ''; still = 0; dirty = true;
  };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => { aim.x = aim.y = 0; });

  let left = 0, clock = 0;
  const q = new T.Quaternion(), e1 = new T.Vector3(0, 1, 0), pos = new T.Vector3(), tip = new T.Quaternion(), e2 = new T.Vector3(1, 0, 0);
  return {
    size,
    pick(i) {
      if (i === held) return;
      const was = held; held = i; grab = null; still = 0; dirty = true; spin = 0; turn = calm ? 0 : -Math.PI*2;
      if (was >= 0) { const b = items[was].body, m = items[was].mesh; b.type = P.Body.DYNAMIC; b.collisionFilterMask = -1; b.position.set(Math.max(-half + .6, m.position.x), m.position.y, 0); b.velocity.set(Math.min(9, half*1.6), 2, 0); b.angularVelocity.set(0, 0, -3); }
      const b = items[i].body; b.type = P.Body.STATIC; b.collisionFilterMask = 0; b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); b.position.set(0, 60, 0);
      if (calm && dropped) for (let n = 0; n < 240; n++) step(1/60);
    },
    drop() { drop(); dirty = true; },
    get dropped() { return dropped; },
    frame(dt) {
      if (!dropped) return;
      clock += dt; left = Math.min(left + dt, .1);
      if (still < 40) while (left >= 1/60) {
        step(1/60); left -= 1/60;
        const live = items.some(({ body: b }, i) => i !== held && (b.velocity.lengthSquared() > .004 || b.angularVelocity.lengthSquared() > .006));
        still = live || grab ? 0 : still + 1;
      } else left = 0;
      const k = calm ? 1 : 1 - Math.exp(-dt*7), k2 = calm ? 1 : 1 - Math.exp(-dt*4);
      turn += (0 - turn)*k2; look.x += (aim.x - look.x)*k2*(calm ? 0 : 1); look.y += (aim.y - look.y)*k2*(calm ? 0 : 1);
      if (!down) spin *= Math.exp(-dt*1.6);
      items.forEach((it, i) => {
        const m = it.mesh;
        if (i === held) {
          pos.copy(goal); if (!calm) pos.y += Math.sin(clock*1.3)*.04; m.position.lerp(pos, k);
          q.setFromAxisAngle(e1, -.38 + turn + spin + (calm ? 0 : Math.sin(clock*.8)*.22)); tip.setFromAxisAngle(e2, .24); q.premultiply(tip); m.quaternion.slerp(q, calm ? 1 : Math.min(1, k*2));
          it.size += (1.26*(dist - goal.z)/(dist - .5) - it.size)*k;
        } else {
          pos.copy(it.body.position); m.position.lerp(pos, it.size > 1.02 ? k*2 > 1 ? 1 : k*2 : 1); m.quaternion.copy(it.body.quaternion);
          it.size += (1 - it.size)*k;
        }
        m.scale.setScalar(it.size);
      });
      if (calm && !dirty && still >= 40) return;
      camera.position.set(look.x*1.1, .9 + look.y*.7, dist); camera.lookAt(0, 0, 0);
      renderer.render(scene, camera); dirty = false;
    },
  };
}
