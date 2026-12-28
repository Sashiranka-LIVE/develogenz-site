// The back of the hero: as the wall turns to the DEVELOGENZ wordmark, a cloud of particles streams out of the
// portrait's head, gathers into an atom (a nucleus and three orbits), then settles into the brain, coloured strand
// by strand from the brain artwork. Past the hero it stays on, faint, in the emptiest part of the next section, where
// it turns into the atom and back as that section scrolls by, and fades away as the section leaves.
// The wordmark's place on the wall is set in js/wall.js; the same numbers are used here.
(function () {
  const pin = document.querySelector('.pin'), stage = document.querySelector('.stage'), canvas = document.getElementById('mind');
  const back = document.getElementById('back'), role = back && back.querySelector('.role');
  if (!pin || !stage || !canvas || !role) return;
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ASPECT = 711/1000;                     // the brain artwork the particles were taken from
  const clamp = v => Math.max(0, Math.min(1, v)), ease = t => { t = clamp(t); return t*t*(3 - 2*t); };
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return;

  const vertex = `
attribute vec3 brain; attribute vec3 col; attribute vec4 seed; attribute vec4 atom;
uniform float form, gather, show, time, size, still;
uniform vec2 centre, scale, view; uniform vec3 head; uniform vec2 turn;
uniform mat3 ring0, ring1, ring2;
varying vec3 vCol; varying float vA;
vec3 spin(vec3 p, vec2 a) { // turn round y, then x
  float c = cos(a.x), s = sin(a.x); p = vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z);
  c = cos(a.y); s = sin(a.y); return vec3(p.x, c*p.y - s*p.z, s*p.y + c*p.z);
}
void main() {
  float d = seed.x, t = time*(1. - still);
  // the atom: a nucleus, or a point running round one of three orbits
  vec3 a;
  if (atom.w < 0.) a = atom.xyz;
  else {
    float ang = atom.x + t*(.22 + atom.y*.12)*(mod(atom.w, 2.) < .5 ? 1. : -1.);
    vec3 o = vec3(cos(ang)*.9, sin(ang)*.3, atom.z);
    a = atom.w < .5 ? ring0*o : atom.w < 1.5 ? ring1*o : ring2*o;
  }
  a = spin(a, vec2(.35, .22));
  // from the head into the atom, swirling; then from the atom into the brain, a little apart from each other
  float g = clamp(gather*1.5 - d*.5, 0., 1.); g = g*g*(3. - 2.*g);
  float f = clamp(form*1.45 - d*.45, 0., 1.); f = f*f*(3. - 2.*f);
  vec3 h = head + normalize(seed.yzw - .5 + .001)*pow(fract(d*7.31), .33)*.24;
  vec3 swirl = normalize(vec3(seed.z - .5, seed.w - .5, seed.y - .5) + .001)*sin(g*3.1416)*.18;
  vec3 p = mix(h, a, g) + swirl;
  vec3 b = brain;
  p = mix(p, b, f) + normalize(vec3(seed.w - .5, seed.y - .5, seed.z - .5) + .001)*sin(f*3.1416)*.05;
  p = spin(p, turn);
  float depth = 3.2/(3.2 - p.z);
  vec2 xy = centre + vec2(p.x, -p.y)*scale.x*depth;
  gl_Position = vec4(xy/view*2. - 1., 0., 1.); gl_Position.y = -gl_Position.y;
  gl_PointSize = size*(.75 + seed.y*.5)*depth;
  vCol = mix(mix(vec3(1., .96, .9), col, .55 + .45*f), col, f);
  vA = show*mix(.06 + .3*g, .92, f);
}`;
  const fragment = `
precision mediump float;
varying vec3 vCol; varying float vA;
void main() {
  float r = length(gl_PointCoord - .5)*2.;
  float core = smoothstep(1., .35, r), glow = (1. - r)*(1. - r)*.25;
  float a = clamp(core + glow, 0., 1.)*vA;
  gl_FragColor = vec4(vCol*a, a*.92);
}`;
  function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  const prog = gl.createProgram();
  try { gl.attachShader(prog, shader(gl.VERTEX_SHADER, vertex)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fragment)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); }
  catch (e) { console.warn('brain is off:', e); return; }
  gl.useProgram(prog);
  const U = {}; for (const k of ['form', 'gather', 'show', 'time', 'size', 'still', 'centre', 'scale', 'view', 'head', 'turn', 'ring0', 'ring1', 'ring2']) U[k] = gl.getUniformLocation(prog, k);

  // three orbits, tilted like the drawing of an atom
  const tilt = (z, x) => { const cz = Math.cos(z), sz = Math.sin(z), cx = Math.cos(x), sx = Math.sin(x);
    return [cz, sz, 0, -sz*cx, cz*cx, sx, sz*sx, -cz*sx, cx]; };
  gl.uniformMatrix3fv(U.ring0, false, tilt(0, .5)); gl.uniformMatrix3fv(U.ring1, false, tilt(Math.PI/3, .5)); gl.uniformMatrix3fv(U.ring2, false, tilt(-Math.PI/3, .5));

  let count = 0, ready = false;
  const small = matchMedia('(pointer: coarse)').matches || innerWidth <= 900;
  fetch('img/brain-points.bin').then(r => r.arrayBuffer()).then(buf => {
    const all = buf.byteLength/10, n = Math.min(all, small ? 4000 : 9000), dv = new DataView(buf);
    const brain = new Float32Array(n*3), col = new Float32Array(n*3), seed = new Float32Array(n*4), atom = new Float32Array(n*4);
    let s = 12345; const rnd = () => (s = (s*16807) % 2147483647)/2147483647;
    for (let i = 0; i < n; i++) {
      const o = i*10;
      brain.set([dv.getInt16(o, true)/16383, dv.getInt16(o + 2, true)/16383, dv.getInt16(o + 4, true)/16383], i*3);
      col.set([dv.getUint8(o + 6)/255, dv.getUint8(o + 7)/255, dv.getUint8(o + 8)/255], i*3);
      seed.set([rnd(), rnd(), rnd(), rnd()], i*4);
      if (rnd() < .5) { // the nucleus: points on nested shells (a Fibonacci sphere)
        const k = i + .5, y = 1 - 2*rnd(), r = Math.sqrt(1 - y*y), th = k*2.39996323, R = .3*Math.cbrt(.2 + .8*rnd());
        atom.set([Math.cos(th)*r*R, y*R, Math.sin(th)*r*R, -1], i*4);
      } else atom.set([rnd()*Math.PI*2, rnd(), (rnd() - .5)*.025, Math.floor(rnd()*3)], i*4);
    }
    for (const [name, data, k] of [['brain', brain, 3], ['col', col, 3], ['seed', seed, 4], ['atom', atom, 4]]) {
      const b = gl.createBuffer(), at = gl.getAttribLocation(prog, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, k, gl.FLOAT, false, 0, 0);
    }
    count = n; ready = true; layout();
  }).catch(e => console.warn('brain is off:', e));

  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let W = 0, H = 0, dpr = 1, box = null, headAt = [0, 0], next = null, rest = null;

  function layout() {
    W = innerWidth; H = pin.clientHeight || innerHeight;
    if (!W || !H) return;
    dpr = Math.min(devicePixelRatio || 1, small ? 2 : 1.75);
    canvas.width = Math.round(W*dpr); canvas.height = Math.round(H*dpr);
    const tall = W <= 900 && H > W, g = parseFloat(getComputedStyle(back).paddingLeft) || 20;
    // the wordmark, as js/wall.js draws it
    const ww = tall ? W - 40 : W*.7, wh = ww*143/643, wx = tall ? 20 : W*.044, wy = tall ? H*.2 : H*.19, lettersFoot = wy + wh*.4965;
    const top = back.offsetTop, rTop = top + role.offsetTop;
    // the brain: on wide screens large on the right, under the end of the wordmark; on phones across the middle
    let bw, cx, cy;
    if (tall) {
      const yTop = wy + wh + 14, yFoot = rTop - 10;
      bw = Math.min(W*1.08, (yFoot - yTop)/ASPECT*1.05); cx = W/2; cy = (yTop + yFoot)/2;
    } else {
      const yTop = lettersFoot + H*.05, yFoot = H - Math.max(24, H*.05), left = Math.max(W*.36, wx + ww*.32), right = W - g*.6;
      bw = Math.min(right - left, (yFoot - yTop)/ASPECT); cx = Math.max(left + bw/2, Math.min(right - bw/2, W*.66)); cy = (yTop + yFoot)/2;
    }
    box = { cx, cy, w: bw, h: bw*ASPECT };
    // where the portrait's head is (portraitBox is in index.html), in the brain's own units
    if (typeof portraitBox === 'function') { const p = portraitBox(W, H); headAt = [p.left + p.width*.47, p.foot - p.width*p.ratio*.78]; }
    else headAt = [cx, H*.3];
    // the next section: the emptiest spot within its first screen, away from all text, pictures and controls
    next = stage.nextElementSibling;
    while (next && !next.offsetHeight) next = next.nextElementSibling;
    rest = null;
    if (next) {
      const sr = next.getBoundingClientRect(), sw = next.offsetWidth, shH = next.offsetHeight;
      // text and controls must stay clear; a photo may sit under it if there is no other room
      const boxes = sel => [...next.querySelectorAll(sel)].map(e => e.getBoundingClientRect()).filter(r => r.width > 2 && r.height > 2)
        .map(r => ({ x: r.left - sr.left - 20, y: r.top - sr.top - 20, w: r.width + 40, h: r.height + 40 }));
      const hard = boxes('h1,h2,h3,h4,h5,p,dl,dt,dd,li,canvas,svg,input,button,a,label,table,select,textarea,blockquote,[role=img]'), soft = boxes('img,picture,video,figure');
      const cover = (list, x, y, w, h) => { let n = 0; for (const r of list) { const ox = Math.min(x + w, r.x + r.w) - Math.max(x, r.x), oy = Math.min(y + h, r.y + r.h) - Math.max(y, r.y); if (ox > 0 && oy > 0) n += ox*oy; } return n; };
      const sizes = tall ? [W*.56, W*.44, W*.36] : [Math.min(W*.27, 400), Math.min(W*.2, 300), Math.max(150, W*.14)];
      for (const rw of sizes) {
        const rh = rw*ASPECT, room = Math.min(shH, H*1.1) - rh - 8, step = 10;
        let best = null;
        for (let y = 8; y <= room; y += step) for (let x = 8; x <= sw - rw - 8; x += step) {
          if (cover(hard, x, y, rw, rh) > 0) continue;
          const photo = cover(soft, x, y, rw, rh)/(rw*rh), score = photo*4 + Math.hypot(x + rw/2 - sw*.5, y + rh/2 - H*.45)/W;
          if (!best || score < best.score) best = { score, photo, x, y };
        }
        if (best) { rest = { cx: best.x + rw/2, cy: best.y + rh/2, w: rw, a: best.photo > .02 ? .16 : .3 }; break; }
      }
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    shown = -1;
  }

  // how far the wall has turned, the same as js/main.js
  const want = () => { const r = stage.getBoundingClientRect(), room = r.height - innerHeight; return room > 0 ? clamp((-r.top/room - .2)/.6) : 0; };
  let f = want(), shown = -1, onScreen = true, last = performance.now();
  const seen = new Map(); const io = new IntersectionObserver(es => { es.forEach(e => seen.set(e.target, e.isIntersecting)); onScreen = [...seen.values()].some(Boolean); });
  io.observe(pin); if (stage.nextElementSibling) io.observe(stage.nextElementSibling);

  function draw(t) {
    if (!ready || !box) return;
    let gather = ease(f/.3), form = ease((f - .34)/.46), show = ease(f/.08);
    // where the hero's brain is now: the pin scrolls away with the page once the wall has turned
    const lift = pin.getBoundingClientRect().top;
    let cx = box.cx, cy = box.cy + lift, w = box.w;
    if (next) {
      const nr = next.getBoundingClientRect(), e = ease((H - nr.top)/(H*.8));
      if (rest) {
        cx += (rest.cx + nr.left - cx)*e; cy += (rest.cy + nr.top - cy)*e; w += (rest.w - w)*e;
        // through the section the particles open into the atom and close into the brain again, faintly
        const k = clamp((H*.5 - nr.top)/Math.max(1, nr.height));
        form = 1 - (1 - form)*(1 - e) - Math.sin(k*Math.PI)**2*.85*e;
        show *= 1 - e*(1 - rest.a);
        show *= clamp((nr.bottom - H*.15)/(H*.35));
      } else show *= 1 - e;
    }
    gl.useProgram(prog); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    canvas.style.opacity = show > .002 ? 1 : 0;
    if (show <= .002) return;
    const unit = w/2;
    gl.uniform2f(U.view, W, H); gl.uniform2f(U.centre, cx, cy); gl.uniform2f(U.scale, unit, unit);
    gl.uniform3f(U.head, (headAt[0] - cx)/unit, -(headAt[1] + lift - cy)/unit, 0);
    gl.uniform1f(U.gather, gather); gl.uniform1f(U.form, clamp(form)); gl.uniform1f(U.show, show);
    gl.uniform1f(U.time, t); gl.uniform1f(U.still, calm ? 1 : 0);
    gl.uniform1f(U.size, Math.max(2, unit/(small ? 56 : 70))*dpr);
    gl.uniform2f(U.turn, 0, 0);
    gl.drawArrays(gl.POINTS, 0, count);
  }
  function tick(now) {
    const dt = Math.min(.1, (now - last)/1000); last = now;
    const goal = want(); f = calm ? goal : f + (goal - f)*(1 - Math.exp(-dt*4));
    if (root.classList.contains('no3d')) { pin.classList.remove('mind-on'); root.classList.remove('mind-on'); canvas.style.display = 'none'; return; }
    if (onScreen && (!calm || Math.abs(f - shown) > .001)) { draw(now/1000); shown = f; }
    requestAnimationFrame(tick);
  }
  document.body.appendChild(canvas);
  pin.classList.add('mind-on'); root.classList.add('mind-on');
  layout();
  if (location.hash === '#frozen') { // test hook, as in js/main.js: frames drawn by hand
    window.__mind = (dt, t) => { const goal = want(); f = calm ? goal : f + (goal - f)*(1 - Math.exp(-dt*4)); draw(t); };
    addEventListener('resize', layout); return;
  }
  addEventListener('resize', layout);
  if (document.fonts) document.fonts.ready.then(layout);
  new ResizeObserver(layout).observe(role);
  if (stage.nextElementSibling) new ResizeObserver(layout).observe(stage.nextElementSibling);
  requestAnimationFrame(tick);
})();
