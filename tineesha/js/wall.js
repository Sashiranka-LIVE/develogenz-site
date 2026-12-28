// The hero. A wall of 3D tiles stands behind the portrait and is lit by the same two
// lights as the photo: teal from the left, brand red from the right. The person casts
// a coloured shadow for each light. Scrolling flips the tiles to the DEVELOGENZ wordmark.
import * as T from './three.min.js';
import { image } from './load.js';

const INK = '#0c0c0b', FOV = 28;
const PAD = 40, MAP = [240, 232]; // relief map: border and size, in its own pixels
const NEAR = 9;                // portrait distance from the wall, in tiles
const DEPTH = .14;             // relief of the portrait, as a share of its width

const vertex = `
attribute vec2 cell;      // tile column, row
attribute vec4 lift;      // front height, front shade, back height, back shade
attribute float order;    // when this tile flips, 0 to 1
uniform vec2 grid;
uniform float flip, intro, time, idle;
uniform vec3 pointer;     // x, y on the wall, strength
uniform vec4 taps[4];     // x, y, age, on
varying vec2 vUv; varying vec3 vPos, vNor; varying float vBack, vShade, vSide, vGlow;
float ease(float t){ t = clamp(t, 0., 1.); return t*t*(3. - 2.*t); }
void main(){
  vec2 home = cell - (grid - 1.)*.5;
  float t = ease(flip*1.7 - order*.7);
  float turn = 3.14159265*t, s = sin(turn), c = cos(turn);
  float d = distance(home, pointer.xy);
  float push = exp(-d*d/14.)*pointer.z;
  float wave = 0.;
  for (int k = 0; k < 4; k++) {
    float r = distance(home, taps[k].xy) - taps[k].z*20.;
    wave += taps[k].w*exp(-r*r/5.)*exp(-taps[k].z*1.5)*3.4;
  }
  float swell = idle*.32*sin(home.x*.3 + time*.8)*cos(home.y*.26 - time*.6);
  vec3 p = position, n = normal;
  bool front = normal.z > .5, back = normal.z < -.5;
  vUv = (cell + .5 + vec2(p.x, back ? -p.y : p.y))/grid;
  p.z *= 2.4;             // deep blocks, so raised tiles show their sides
  p.xy *= 1. + .034*t;     // no gaps once the wordmark shows
  p.yz = mat2(c, s, -s, c)*p.yz;
  n.yz = mat2(c, s, -s, c)*n.yz;
  p.z += mix(lift.x*ease(intro*1.6 - order*.6), lift.z, step(.5, t)) + push*2.4 + wave + swell*(1. - t) + abs(s)*1.3 - 1.2;
  p.xy += home;
  vBack = front ? 0. : back ? 1. : (c > 0. ? 0. : 1.);
  vSide = (front || back) ? 0. : 1.;
  vShade = mix(lift.y, lift.w, vBack);
  vGlow = push*.55 + wave*.8;
  vPos = p; vNor = n;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.);
}`;
const fragment = `
uniform sampler2D backMap, relief;
uniform vec3 tealAt, redAt; uniform float reach; uniform vec4 body; // portrait rectangle on its plane: x, y, w, h
varying vec2 vUv; varying vec3 vPos, vNor; varying float vBack, vShade, vSide, vGlow;
const vec2 pad = vec2(${(PAD/MAP[0]).toFixed(5)}, ${(PAD/MAP[1]).toFixed(5)});
float lit(vec3 at){
  vec3 l = at - vPos; float d = length(l);
  float k = max(0., dot(normalize(vNor), l/d));
  vec2 q = vPos.xy + l.xy*((${NEAR.toFixed(1)} - vPos.z)/l.z);        // where the ray to the light crosses the portrait
  vec2 uv = pad + (q - body.xy)/body.zw*(1. - 2.*pad);
  float hide = texture2D(relief, uv).g*step(vPos.z, 8.);
  return k*(1. - .9*hide)/(1. + d*d/(reach*reach));
}
void main(){
  float a = lit(tealAt), b = lit(redAt);
  // where both lights land the red one wins, so they never wash out to white
  vec3 light = vec3(.02,.56,.62)*a*1.3*(1. - .85*smoothstep(.04, .42, b)) + vec3(1.,.225,.115)*b*1.5;
  vec3 col = vec3(.028,.032,.034) + light*vShade*(1. + vGlow*.45);
  if (vBack > .5) col = (vSide > .5 ? vec3(.10,.095,.09) : texture2D(backMap, vUv).rgb)*vShade + light*.10;
  gl_FragColor = vec4(min(col, 1.), 1.);
}`;
// The photo itself. It is there from the first frame. The pointer and the taps only make
// it brighter, so its colours stay as they are.
const bodyVertex = `
uniform sampler2D relief; varying vec2 vUv; varying vec2 vAt;
const vec2 pad = vec2(${(PAD/MAP[0]).toFixed(5)}, ${(PAD/MAP[1]).toFixed(5)});
void main(){
  vUv = uv; vec3 p = position;
  p.z += texture2D(relief, pad + uv*(1. - 2.*pad)).r;
  vec4 w = modelMatrix*vec4(p, 1.); vAt = w.xy;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const bodyFragment = `
uniform sampler2D photo; uniform vec3 pointer; uniform vec4 taps[4]; uniform float near; varying vec2 vUv; varying vec2 vAt;
void main(){
  vec4 c = texture2D(photo, vUv);
  vec2 at = vAt/near, d = at - pointer.xy;     // the same place on the wall behind him
  float glow = exp(-dot(d, d)/26.)*pointer.z*.42;
  for (int k = 0; k < 4; k++) {
    float r = distance(at, taps[k].xy) - taps[k].z*20.;
    glow += taps[k].w*exp(-r*r/7.)*exp(-taps[k].z*1.5)*.5;
  }
  gl_FragColor = vec4(min(c.rgb*(1. + glow), vec3(c.a)), c.a);
}`;

const ease = t => { t = Math.max(0, Math.min(1, t)); return t*t*(3 - 2*t); };

export async function createWall(canvas, { calm }) {
  const [photo, map, word] = await Promise.all(['img/tineesha-hero.webp', 'img/tineesha-hero-relief.png', 'img/develogenz-wordmark.svg'].map(image));
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.LinearSRGBColorSpace; // colours pass straight through
  renderer.setClearColor(INK);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 1, 400);
  const plainMap = (source, mip) => {
    const t = new T.Texture(source); t.colorSpace = T.NoColorSpace; t.needsUpdate = true;
    t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.anisotropy = 4; return t;
  };
  const relief = { value: plainMap(map, false) }, pointer = { value: new T.Vector3() }, taps = { value: Array(4).fill([0, 0, 9, 0]).flat() }, near = { value: 1 };
  const uniforms = {
    grid: { value: new T.Vector2() }, flip: { value: 0 }, intro: { value: calm ? 1 : 0 }, time: { value: 0 }, idle: { value: calm ? 0 : 1 },
    pointer, taps, backMap: { value: null },
    relief, reach: { value: 30 }, tealAt: { value: new T.Vector3() }, redAt: { value: new T.Vector3() }, body: { value: [0, 0, 1, 1] },
  };
  const material = new T.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment });
  const skin = plainMap(photo, true); skin.premultiplyAlpha = true;
  const person = new T.Mesh(new T.PlaneGeometry(1, 1, 72, 68), new T.ShaderMaterial({
    uniforms: { relief, pointer, taps, near, photo: { value: skin } }, vertexShader: bodyVertex, fragmentShader: bodyFragment,
    transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
  }));
  person.frustumCulled = false; person.renderOrder = 1;
  const stand = new T.Group(); stand.add(person); scene.add(stand);
  let mesh, W = 0, H = 0, px = 16, cols = 0, rows = 0, dist = 1, rect = null, tall = false, sharp = 2.5;

  function build() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === W && Math.abs(h - H) < 90)) return;
    W = w; H = h;
    tall = W <= 900 && H > W; // phones and tablets held upright
    px = tall ? Math.max(15, W/24) : Math.max(18, H/36);
    cols = Math.ceil(W/px) + 14; rows = Math.ceil(H/px) + 12;
    const ow = cols*px, oh = rows*px, ox = (ow - W)/2, oy = (oh - H)/2;
    dist = H/px/2/Math.tan(FOV*Math.PI/360);

    // where the portrait stands: the same spot as the plain photo (portraitBox is in index.html)
    near.value = (dist - NEAR)/dist;
    const { width: pw, left, foot, ratio } = portraitBox(W, H), scale = near.value/px; // closer to the camera, so smaller to look the same
    rect = { x: (left - W/2)*scale, y: -(foot - H/2)*scale, w: pw*scale, h: pw*ratio*scale };
    person.scale.set(rect.w, rect.h, rect.w*DEPTH);
    stand.position.set(rect.x + rect.w*.52, rect.y, NEAR);
    person.position.set(-rect.w*.02, rect.h/2, -rect.w*DEPTH*.5);

    // the wordmark on the back
    const ww = tall ? W - 40 : W*.7, wh = ww*143/643, wat = { x: tall ? 20 : W*.044, y: tall ? H*.2 : H*.19 };
    const k = Math.min(devicePixelRatio || 1, 3, 3600/ow);
    const rear = document.createElement('canvas'); rear.width = Math.round(ow*k); rear.height = Math.round(oh*k);
    const r = rear.getContext('2d'); r.fillStyle = INK; r.fillRect(0, 0, rear.width, rear.height);
    r.scale(k, k); r.drawImage(word, ox + wat.x, oy + wat.y, ww, wh);

    const n = cols*rows, cell = new Float32Array(n*2), lift = new Float32Array(n*4), order = new Float32Array(n);
    const rnd = (a, b) => (Math.sin(a*12.9898 + b*78.233)*43758.5453 % 1 + 1) % 1;
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
      cell[i*2] = x; cell[i*2 + 1] = rows - 1 - y;
      const a = rnd(x, y), b = rnd(y + 7, x + 3);
      lift.set([a**4*2.6 + b*.22, .84 + b*.16, 0, 1], i*4);
      order[i] = Math.min(1, Math.max(0, x/cols*.62 + y/rows*.38 + (b - .5)*.08));
    }
    if (mesh) { mesh.geometry.dispose(); scene.remove(mesh); uniforms.backMap.value.dispose(); }
    const box = new T.BoxGeometry(.965, .965, .965), geo = new T.InstancedBufferGeometry();
    geo.index = box.index; geo.setAttribute('position', box.attributes.position); geo.setAttribute('normal', box.attributes.normal);
    geo.setAttribute('cell', new T.InstancedBufferAttribute(cell, 2));
    geo.setAttribute('lift', new T.InstancedBufferAttribute(lift, 4));
    geo.setAttribute('order', new T.InstancedBufferAttribute(order, 1));
    geo.instanceCount = n;
    mesh = new T.Mesh(geo, material); mesh.frustumCulled = false; scene.add(mesh);
    uniforms.backMap.value = plainMap(rear, true);
    uniforms.grid.value.set(cols, rows);
    renderer.setPixelRatio(sharp = Math.min(devicePixelRatio || 1, sharp));
    renderer.setSize(W, H, false);
    camera.aspect = W/H; camera.updateProjectionMatrix();
  }

  const look = { x: 0, y: 0 }, aim = { x: 0, y: 0 }, spot = { x: 0, y: 0, on: 0 };
  let tilt = null, level = null, touched = 0;
  const place = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left - W/2)/px, -(e.clientY - b.top - H/2)/px]; };
  // phones that report how they are held: tilting the phone turns the scene
  if (!calm) addEventListener('deviceorientation', e => {
    if (e.gamma == null || e.beta == null) return;
    level = level ? { x: level.x + (e.gamma - level.x)*.01, y: level.y + (e.beta - level.y)*.01 } : { x: e.gamma, y: e.beta };
    const clip = v => Math.max(-.5, Math.min(.5, v/40));
    tilt = { x: clip(e.gamma - level.x), y: clip(e.beta - level.y) };
  });
  let hello = 0, nextTap = 0, frames = 0, spent = 0;
  return {
    build,
    move(e) { const [x, y] = place(e); spot.x = x; spot.y = y; spot.on = 1; aim.x = x*px/W; aim.y = y*px/H; },
    leave() { spot.on = 0; },
    tap(e) { const [x, y] = place(e); uniforms.taps.value.splice(nextTap*4, 4, x, y, 0, 1); nextTap = (nextTap + 1) % 4; },
    frame(dt, time, flip) {
      const u = uniforms, v = u.pointer.value, q = 1 - Math.exp(-dt*7), slow = 1 - Math.exp(-dt*3.4);
      // slower phones: after a second of low frame rate, draw fewer pixels, one step at a time
      if (sharp > 1.5 && frames < 45 && u.intro.value >= 1) {
        spent += dt;
        if (++frames === 45 && spent/45 > .03) { renderer.setPixelRatio(sharp = Math.max(1.5, sharp - .5)); frames = spent = 0; }
      }
      u.time.value = time; u.flip.value = flip;
      if (u.intro.value < 1) u.intro.value = Math.min(1, u.intro.value + dt/1.9);
      v.x += (spot.x - v.x)*q; v.y += (spot.y - v.y)*q; v.z += (spot.on - v.z)*q;
      for (let i = 0; i < 4; i++) { const a = u.taps.value; a[i*4 + 2] += dt; if (a[i*4 + 2] > 4) a[i*4 + 3] = 0; }
      // nobody is touching: follow the phone's tilt, or drift a little so the depth shows
      touched += ((spot.on ? 1 : 0) - touched)*slow;
      // on arrival he turns to one side, then the other, to show that he is 3D
      const s = hello, show = calm || s >= 1 ? 0 : Math.sin(s*Math.PI*2)*(1 - s*.45)*.62;
      hello = Math.min(1, hello + dt/3.4);
      const rest = calm ? { x: 0, y: 0 } : tilt || { x: Math.sin(time*.55)*.24*s*s + show, y: Math.sin(time*.4 + 1)*.1 };
      const gx = calm ? 0 : rest.x + (aim.x - rest.x)*touched, gy = calm ? 0 : rest.y + (aim.y - rest.y)*touched;
      look.x += (gx - look.x)*slow; look.y += (gy - look.y)*slow;

      // the lights lean with the pointer
      const gone = ease(flip*1.5), w = W/px, h = H/px;
      u.reach.value = tall ? 21 : w*.5;
      const lx = calm ? aim.x*touched : look.x;
      u.tealAt.value.set(-w*(tall ? .5 : .40) + lx*w*.24, h*(tall ? -.02 : .16) + look.y*h*.35, 17);
      u.redAt.value.set(w*(tall ? .56 : .38) + lx*w*.24, h*(tall ? -.06 : .06) + look.y*h*.35, 17);
      // the person turns a little towards the pointer and steps down when the wall flips
      stand.position.y = rect.y - gone*rect.h*1.25;
      stand.rotation.y = look.x*.34; stand.rotation.x = -look.y*.09;
      u.body.value = [rect.x, stand.position.y, rect.w, rect.h];
      stand.visible = gone < 1;
      camera.position.set(look.x*dist*.26, look.y*dist*.14, dist);
      camera.lookAt(0, 0, NEAR*.6);
      renderer.render(scene, camera);
    },
  };
}
