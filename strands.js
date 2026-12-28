// The brain and its strands, ported from sashiranka.me (src/strands): the brain's own strands come alive in the hero,
// and a bundle of engraved cords leaves the brain's stem and runs down the page, sending one thin strand to every
// title. Each title's wire runs into its full stop.

/* ---------- gl ---------- */
const phone = () => matchMedia('(pointer: coarse)').matches || innerWidth <= 900;
function context(canvas, light = phone()) {
  return canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: !light, powerPreference: light ? 'default' : 'high-performance' });
}
function program(gl, vertex, fragment) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(type); gl.shaderSource(s, `#version 300 es\nprecision highp float;\n${src}`); gl.compileShader(s); gl.attachShader(p, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p);
  const u = new Proxy({}, { get: (c, k) => (k in c ? c[k] : (c[k] = gl.getUniformLocation(p, k))) });
  return { p, u };
}
function mesh(gl, prog, layout, data, usage = gl.STATIC_DRAW) {
  const vao = gl.createVertexArray(), buf = gl.createBuffer(), stride = layout.reduce((n, [, k]) => n + k, 0);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  let at = 0;
  for (const [name, k] of layout) { const l = gl.getAttribLocation(prog.p, name); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, stride * 4, at * 4); } at += k; }
  gl.bindVertexArray(null);
  return { vao, count: data.length / stride, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(buf); } };
}
function canDraw() {
  try { const gl = document.createElement('canvas').getContext('webgl2'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return !!gl; } catch { return false; }
}

/* ---------- route: where the strands run ---------- */
const ART = { w: 1123, h: 935 }; // the brain artwork, in its own pixels; the stem leaves it at (703, 929)
const TITLES = ['services', 'recent', 'process', 'connect', 'contact'];

function curve(pts, step = 8) {
  const out = [], P = [{ ...pts[0], x: 2 * pts[0].x - pts[1].x, y: 2 * pts[0].y - pts[1].y }, ...pts, { ...pts.at(-1), x: 2 * pts.at(-1).x - pts.at(-2).x, y: 2 * pts.at(-1).y - pts.at(-2).y }];
  const gap = (a, b) => Math.max(1e-3, Math.hypot(b.x - a.x, b.y - a.y) ** 0.5);
  for (let i = 1; i < P.length - 2; i++) {
    const [a, b, c, d] = P.slice(i - 1, i + 3), t1 = gap(a, b), t2 = t1 + gap(b, c), t3 = t2 + gap(c, d);
    const n = Math.max(2, Math.ceil((Math.hypot(c.x - b.x, c.y - b.y) * 1.15) / step));
    for (let k = 0; k < n; k++) {
      const t = t1 + ((t2 - t1) * k) / n, p = {};
      for (const q of ['x', 'y', 'w']) {
        const A1 = ((t1 - t) * a[q] + t * b[q]) / t1, A2 = ((t2 - t) * b[q] + (t - t1) * c[q]) / (t2 - t1), A3 = ((t3 - t) * c[q] + (t - t2) * d[q]) / (t3 - t2);
        const B1 = ((t2 - t) * A1 + t * A2) / t2, B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1);
        p[q] = ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1);
      }
      out.push(p);
    }
  }
  out.push({ x: pts.at(-1).x, y: pts.at(-1).y, w: pts.at(-1).w });
  return out;
}
function soften(line, reach, passes = 2) {
  let l = line;
  for (let k = 0; k < passes; k++) {
    const X = [0], Y = [0]; l.forEach((p, i) => { X.push(X[i] + p.x); Y.push(Y[i] + p.y); });
    l = l.map((p, i) => { const r = Math.min(reach, i, l.length - 1 - i), n = 2 * r + 1; return { ...p, x: (X[i + r + 1] - X[i - r]) / n, y: (Y[i + r + 1] - Y[i - r]) / n }; });
  }
  return l;
}
function measure(line, s0 = 0) {
  let s = s0;
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    if (i) s += Math.hypot(p.x - a.x, p.y - a.y);
    return { ...p, nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l, s };
  });
}

/** The bundle's middle line for this page, with w = how far its strands spread to either side. */
function centre(L) {
  const { W } = L, at = (x, y, w) => ({ x: L.art.x + x * L.art.k, y: L.art.y + y * L.art.k, w: w * L.art.k });
  const p = (x, sec, f, w) => ({ x: x * W, y: sec.y + sec.h * f, w: w * W });
  const row = (x, end, dy, w) => ({ x: x * W, y: end.y + dy * W, w: w * W });
  const hb = L.hero.y + L.hero.h, out = [];
  if (L.mobile) {
    // straight down out of the stem, then right underneath the service names, never across them
    out.push(at(640, 770, 6), at(657, 813, 24), at(677, 907, 34), at(704, 975, 34), { x: L.art.x + 760 * L.art.k, y: L.art.y + ART.h * L.art.k + 0.09 * W, w: 0.05 * W },
      { x: 0.62 * W, y: L.art.y + ART.h * L.art.k + 0.15 * W, w: 0.045 * W }, { x: 0.9 * W, y: L.art.y + ART.h * L.art.k + 0.24 * W, w: 0.035 * W }, { x: 0.975 * W, y: L.art.y + ART.h * L.art.k + 0.4 * W, w: 0.025 * W }, { x: 0.975 * W, y: hb - 0.05 * W, w: 0.025 * W });
    for (const id of TITLES) {
      const e = L.ends[id], sec = L[id];
      // an open S at each title, not a hairpin: the cable leaves the section above early and the bundle narrows at the bend
      out.push(row(0.63, e, -0.2, 0.05), row(0.95, e, -0.05, 0.032), row(0.978, e, 0.14, 0.022), { x: 0.978 * W, y: Math.max(e.y + 0.3 * W, sec.y + sec.h - 0.34 * W), w: 0.022 * W });
    }
    out.push({ x: 0.9 * W, y: L.foot - 0.3 * W, w: 0.04 * W }, { x: 0.78 * W, y: L.foot - 0.14 * W, w: 0.07 * W });
    return out;
  }
  out.push(at(640, 770, 6), at(657, 813, 24), at(677, 907, 34), at(704, 975, 34), { x: L.art.x + 760 * L.art.k, y: L.hero.y + L.hero.h * 0.8, w: 0.035 * W }, { x: 0.9 * W, y: hb - 0.01 * W, w: 0.045 * W });
  for (const id of TITLES) {
    const e = L.ends[id], sec = L[id];
    out.push(row(Math.max(0.62, (e.x + 220) / W), e, -0.04, 0.05), row(0.93, e, 0.01, 0.03), p(0.952, sec, 0.5, 0.02), { x: 0.952 * W, y: sec.y + sec.h - 0.03 * W, w: 0.024 * W });
  }
  out.push({ x: 0.9 * W, y: L.foot - 0.12 * W, w: 0.035 * W }, { x: 0.8 * W, y: L.foot - 0.05 * W, w: 0.055 * W });
  return out;
}

function bend(line) {
  const n = 6, k = line.map((p, i) => { const a = line[Math.max(0, i - n)], b = line[Math.min(line.length - 1, i + n)], ds = Math.max(1, b.s - a.s); return ((b.nx - a.nx) * -p.ny * -1 + (b.ny - a.ny) * p.nx * -1) / ds * -1; });
  return line.map((p, i) => { let m = 0; for (let j = Math.max(0, i - 12); j <= Math.min(line.length - 1, i + 12); j++) if (Math.abs(k[j]) > Math.abs(m)) m = k[j]; return { ...p, k: m }; });
}
const BLUE = 0, ORANGE = 1, BONE = 2;
const KIN = [BLUE, ORANGE, BLUE, BONE, ORANGE, BLUE, BONE, ORANGE, BLUE];
const noise = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const knob = (d, r, R = 1.9) => (d < R * r ? R * Math.sqrt(Math.max(0, 1 - ((R * r - d) / (R * r)) ** 2)) : 1 + (R - 1) * Math.exp(-(((d - R * r) / (1.5 * r)) ** 2)));
function finer(pts, keep, by = 6) {
  return pts.flatMap((p, i) => { const q = pts[i + 1]; if (!q || !keep(p)) return [p]; return Array.from({ length: by }, (_, k) => { const o = {}; for (const f in p) o[f] = p[f] + ((q[f] - p[f]) * k) / by; return o; }); });
}

/* The artwork's stem, measured off brain.webp (1000 px wide): the middle [x] and width [w] of its four strands, row by
   row. brain-live.webp fades its stem out from y = 736 to 784, so each cord starts inside the stem strand of its own
   colour, still hidden by solid artwork, and follows it exactly through the fade and past the tip. Only then does it
   widen into the bundle. These points are never smoothed: smoothing is what used to pull the cords off the stem. */
const STEM_Y = [712, 724, 748, 772, 808];
const STEM = [
  { kin: BLUE, x: [539, 548, 560, 568, 582], w: [22, 21, 17, 15, 16] },
  { kin: ORANGE, x: [571, 576, 579, 583, 596], w: [20, 19, 18, 18, 19] },
  { kin: BONE, x: [593, 597, 602, 606, 617], w: [21, 22, 26, 27, 26] },
  { kin: BLUE, x: [614, 617, 616, 618, 630], w: [12, 11, 9, 9, 10] },
];
/** The places in the stem for `n` cords of one colour, left to right: [stem strand, where across it, share of it]. */
function berths(kin, n) {
  const own = STEM.filter((q) => q.kin === kin), out = [];
  own.forEach((q, i) => { const m = i === own.length - 1 && i ? 1 : n - (own.length - 1); for (let j = 0; j < m; j++) out.push([q, (j + 0.5) / m - 0.5, 1 / m]); });
  return out;
}
/** Swap the start of a cord for its stem strand, joined to the rest of the cord in one smooth sweep. */
function stemStart(L, pts, j, [q, across, share]) {
  const k = (L.art.k * ART.w) / 1000, line = curve(STEM_Y.map((y, i) => ({ x: L.art.x + (q.x[i] + across * q.w[i] * 0.82) * k, y: L.art.y + y * k, w: Math.max(0.6, q.w[i] * share * 0.62 * k) })), 2);
  const a = line.at(-1), a0 = line.at(-4), b = pts[j], b1 = pts[Math.min(pts.length - 1, j + 3)], unit = (p, o) => { const l = Math.hypot(o.x - p.x, o.y - p.y) || 1; return { x: (o.x - p.x) / l, y: (o.y - p.y) / l }; };
  const ta = unit(a0, a), tb = unit(b, b1), d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(12, Math.ceil(d / 4)), tip = line.length - 1;
  for (let i = 1; i < n; i++) {
    const t = i / n, t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = 3 * t2 - 2 * t3, h4 = t3 - t2;
    line.push({ x: h1 * a.x + h2 * d * ta.x + h3 * b.x + h4 * d * tb.x, y: h1 * a.y + h2 * d * ta.y + h3 * b.y + h4 * d * tb.y, w: a.w + (b.r - a.w) * h3, out: h3 });
  }
  const m = measure(line), all = m.at(-1).s;
  return measure([...m.map((p, i) => ({ ...p, at: (p.s / all) * b.at, r: p.w, sway: i <= tip ? 0 : p.out * b.sway })), ...pts.slice(j)]).map((p) => ({ ...p, s: p.at }));
}

/* The bundle stays only a little wider than the stem it grows out of, all the way down the page. */
const STEM_W = 61; // the stem's full width at its tip, in brain.webp pixels (1000 wide)
const SPREAD = 0.5, CORD = 0.125; // how far the cords wander from the middle, and a cord's half-thickness, as shares of the stem's width

function plan(L) {
  const stem = (STEM_W * L.art.k * ART.w) / 1000, slim = (p) => ({ ...p, w: Math.min(p.w, SPREAD * stem) });
  const u = L.mobile ? L.W / 700 : L.W / 1440, mid = bend(measure(soften(curve(centre(L).map(slim), L.mobile ? 6 : 9), L.mobile ? 7 : 14))), strands = [], gaps = [];
  const n = L.mobile ? 5 : 8, total = mid.at(-1).s;
  // where the cords leave the stem's own course and become the bundle
  const tipY = L.art.y + (808 * L.art.k * ART.w) / 1000, join = mid.find((p) => p.y > tipY).s + (L.mobile ? 150 : 210) * u, cords = [];
  for (let i = 0; i < n; i++) {
    const a = noise(i) * 6.28, f1 = 0.0026 + 0.0016 * noise(i + 20), f2 = 0.0062 + 0.003 * noise(i + 40), lane = (i / (n - 1) - 0.5) * 1.15, r = CORD * stem * (0.8 + 0.85 * noise(i + 60));
    const pts = measure(soften(mid.map((p) => {
      const s = p.s / u, free = p.w * (0.62 * Math.sin(s * f1 + a) + 0.2 * Math.sin(s * f2 + a * 2) + lane * 0.5);
      const o = free * p.k > 0 ? Math.sign(free) * Math.min(Math.abs(free), 0.62 / Math.max(1e-6, Math.abs(p.k))) : free;
      return { x: p.x + p.nx * o, y: p.y + p.ny * o, at: p.s };
    }), L.mobile ? 8 : 15, 4)).map((p) => ({ ...p, s: p.at, r, sway: Math.min(1, p.at / (260 * u)) })), j = pts.findIndex((p) => p.at >= join), m = mid[j];
    cords.push({ i, r, pts, j, kin: KIN[i], side: (pts[j].x - m.x) * m.nx + (pts[j].y - m.y) * m.ny });
  }
  // cords of one colour take their places in the stem in the order they lie in the bundle, so they cross as little as possible
  for (const kin of [BLUE, ORANGE, BONE]) { const own = cords.filter((c) => c.kin === kin).sort((a, b) => b.side - a.side), to = berths(kin, own.length); own.forEach((c, q) => { c.pts = stemStart(L, c.pts, c.j, to[q]); }); }
  for (const { i, r, pts } of cords) {
    // each strand stops a little before or after the others and closes in a round end, like the title strands
    const stop = total - (L.mobile ? 30 : 50) * u - noise(i + 80) * (L.mobile ? 110 : 190) * u, body = pts.filter((p) => p.s < stop);
    const last = body.at(-1).s;
    strands.push({ pts: finer(body, (p) => last - p.s < 8 * r).map((p) => ({ ...p, r: p.r * knob(last - p.s, r), sway: p.sway * Math.min(1, (last - p.s) / (200 * u)) })), r, kin: KIN[i], id: i });
  }
  // the strand to each title
  // each title gets the strand whose colour matches its full stop: blue, orange, white (bone), blue, orange
  const HUE = [BLUE, ORANGE, BONE, BLUE, ORANGE], HOST = [0, 1, 3, 2, 4];
  const wires = [];
  Object.entries(L.ends).forEach(([name, end], k) => {
    // one clean wire peels off its own colour in the cable and runs in a single calm curve into the title's full stop;
    // it ends just under the dot's right half (the dot is drawn on top), so the two read as connected
    const host = strands[HOST[k % 5]], goal = { x: end.x + end.r * 0.3, y: end.y + end.r * 0.15 };
    const lift = L.mobile ? 0.2 * L.W : 130 * u, side = L.mobile ? 0.01 * L.W : 60 * u, slack = L.mobile ? 0.12 * L.W : 0;
    // peel off from its own colour where the cable passes closest above and to the right of the full stop
    const T = { x: goal.x + side, y: goal.y - lift };
    let i0 = -1, bd = 1e9;
    host.pts.forEach((p, i) => {
      if (i < 12 || i > host.pts.length - 8 || p.y > goal.y - lift * 0.2 || p.y < goal.y - lift * 2.2 || p.x < goal.x - slack) return;
      const d = Math.abs(p.x - T.x) + Math.abs(p.y - T.y) * 0.6; // the cable's nearest bend, just above the title
      if (d < bd) { bd = d; i0 = i; }
    });
    if (i0 < 0) { console.warn('no strand for', name); return; }
    const b = host.pts[i0], a = host.pts[i0 - 6], c = host.pts[Math.min(host.pts.length - 1, i0 + 6)];
    let tx = c.x - a.x, ty = c.y - a.y, tl = Math.hypot(tx, ty) || 1; tx = tx / tl; ty = ty / tl + 1.1; tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl; // the cable's way, turned towards the title
    const dx = goal.x - b.x, dy = goal.y - b.y, D = Math.hypot(dx, dy);
    // a calm S: leave along the cable, then come down into the full stop from just above and to its right
    const P = [b, { x: b.x + tx * D * 0.38, y: b.y + ty * D * 0.38 }, { x: goal.x + D * 0.16, y: goal.y - D * 0.36 }, goal];
    const n = Math.max(12, Math.ceil(D / 4)), arc = [];
    for (let j = 1; j <= n; j++) { const t = j / n, m = 1 - t; arc.push({ x: m * m * m * P[0].x + 3 * m * m * t * P[1].x + 3 * m * t * t * P[2].x + t * t * t * P[3].x, y: m * m * m * P[0].y + 3 * m * m * t * P[1].y + 3 * m * t * t * P[2].y + t * t * t * P[3].y }); }
    // no copied stretch of the cable: the wire starts at its strand, under the bundle, and comes out from beneath it
    const s0 = b.s, pts = measure([{ x: b.x, y: b.y }, ...arc], s0), last = pts.at(-1).s;
    const rr = (L.mobile ? 1.9 : 2.8) * Math.max(1, u); // a round wire, clearly thinner than the full stop
    wires.push({ pts: finer(pts, (p) => last - p.s < 8 * rr).map((p) => ({ ...p, r: rr * knob(last - p.s, rr, 1.15) * Math.min(1, 0.55 + (p.s - s0) / (60 * u)), sway: 0.35 * Math.min(1, (last - p.s) / (220 * u), Math.max(0, p.s - s0 - 30 * u) / (160 * u)) })), kin: HUE[k % 5], r: rr, id: 40 + k, title: name });
    // no messenger dots any more; the entry only tells the page when the wire has reached its title
    gaps.push({ from: goal, to: { x: end.x, y: end.y }, r: rr, s: last, kin: HUE[k % 5], count: 0, title: name });
  });
  strands.unshift(...wires); // drawn first, so each wire's start sits under the cable, with no knot where it leaves
  let low = -1e9; const reach = mid.map((p) => ({ s: p.s, y: (low = Math.max(low, p.y)) }));
  return { strands, gaps, total, reach, unit: u };
}
function frontAt(reach, y) {
  let a = 0, b = reach.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (reach[m].y <= y) a = m; else b = m - 1; }
  return reach[a].s;
}

/* ---------- cords: the strands down the page ---------- */
const over = () => (phone() ? 900 : 260); // phones: a tall window, so it is moved (and redrawn) rarely
const COLOURS = 'const vec3 KIN[3] = vec3[3](vec3(0.035, 0.165, 0.93), vec3(1.0, 0.36, 0.03), vec3(0.875, 0.84, 0.775));';
const NOISE = `
float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;
const CORD_V = `
in vec2 aP, aN; in vec4 aK, aS;
uniform vec2 uSize; uniform float uTop, uT, uFront, uUnit; uniform vec3 uPointer;
out float vV, vS, vR, vId, vPulse, vBase; flat out int vKin;
void main(){
  float left = uFront - aS.x, r = aK.z * smoothstep(0.0, 90.0 * uUnit, left);
  float w = mod(aS.x - uT * 210.0 * uUnit + h1(aS.z) * 1900.0 * uUnit, 1900.0 * uUnit) - 950.0 * uUnit;
  vPulse = exp(-w * w / (2600.0 * uUnit * uUnit)); r *= 1.0 + 0.30 * vPulse;
  vec2 p = aP + aN * aK.w * uUnit * (5.0 * sin(aK.y * 0.0075 / uUnit - uT * 0.8 + aS.z * 1.7) + 2.5 * sin(aK.y * 0.017 / uUnit - uT * 1.3 + aS.z));
  vec2 q = p - uPointer.xy; float l = length(q) + 1e-3; p += q / l * exp(-l * l / (9000.0 * uUnit * uUnit)) * 26.0 * uUnit * uPointer.z * aK.w;
  float edge = r + min(r, 7.0 * uUnit);
  p += aN * aK.x * edge;
  vV = aK.x * edge; vS = aK.y; vR = r; vId = aS.z; vBase = aS.w; vKin = int(aS.y);
  if (left < 0.0) vR = 0.0;
  gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - (p.y - uTop) / uSize.y * 2.0, 0.0, 1.0);
}`;
const CORD_F = `
in float vV, vS, vR, vId, vPulse, vBase; flat in int vKin; out vec4 o; uniform float uPx, uUnit;
${COLOURS}
void main(){
  if (vR < 0.3) discard;
  float side = vV / vR, a = abs(side), px = uPx / vR, body = 1.0 - smoothstep(1.0 - px, 1.0 + px * 0.5, a);
  float shade = exp(-max(0.0, a - 1.0) * vR / (3.2 * uUnit)) * 0.26 * smoothstep(0.4, 0.95, vR / vBase); // no shadow on the thin stem: the artwork has none
  float v = clamp(side, -1.0, 1.0), round_ = sqrt(max(0.0, 1.0 - v * v)), turn = asin(v) / 3.14159 + 0.5;
  float many = clamp(vBase / (1.55 * uUnit), 3.0, 12.0), s = vS / uUnit;
  float x = turn * many + (n2(vec2(s * 0.006, vId * 7.0)) - 0.5) * 3.0 + (n2(vec2(turn * 3.0, s * 0.013 + vId)) - 0.5) * 0.7;
  float f = abs(fract(x) - 0.5) * 2.0, id = floor(x), w = fwidth(x) * 1.3;
  float cut = 0.90 - 0.42 * n2(vec2(id * 1.7 + vId * 3.0, s * 0.022)), groove = smoothstep(cut - w, cut + w, f) * (1.0 - smoothstep(0.55, 1.3, fwidth(x)));
  float tone = 0.80 + 0.34 * h1(id + vId * 13.0), lit = clamp(0.12 + 1.02 * round_ - 0.22 * v, 0.0, 1.0);
  float gleam = smoothstep(0.72, 0.95, n2(vec2(id * 2.3 + vId, s * 0.016))) * smoothstep(0.0, 0.55, round_) * (1.0 - smoothstep(0.15, 0.75, abs(v + 0.28)));
  vec3 base = KIN[vKin], deep = vKin == 0 ? vec3(0.0, 0.03, 0.42) : vKin == 1 ? vec3(0.72, 0.13, 0.0) : vec3(0.55, 0.50, 0.42), c = mix(deep, base, lit) * mix(1.0, tone, 0.75);
  c = mix(c, vKin == 2 ? vec3(1.0, 0.975, 0.92) : mix(base, vec3(1.0, vKin == 1 ? 0.78 : 0.72, vKin == 1 ? 0.35 : 1.0), 0.62), gleam * 0.8);
  c = mix(c, vec3(0.02, 0.015, vKin == 0 ? 0.10 : 0.02), groove * (vKin == 0 ? 0.78 : vKin == 1 ? 0.60 : 0.55));
  c = mix(c, mix(base, vec3(1.0), 0.35), vPulse * 0.4 * round_);
  o = vec4(c, 1.0) * body + vec4(0.05, 0.03, 0.0, 1.0) * shade * (1.0 - body);
}`;
const DOT_V = `
in vec4 aWay, aK; in float aC;
uniform vec2 uSize; uniform float uTop, uT, uFront, uUnit, uRatio;
out vec3 vC; out float vA; ${COLOURS}
void main(){
  float s = aK.x, t = fract(uT * (0.20 + 0.16 * h1(s + 3.0)) + h1(s)), go = t * t * (3.0 - 2.0 * t);
  vec2 d = aWay.zw - aWay.xy, n = normalize(vec2(-d.y, d.x) + 1e-4); float spread = aK.y * (h1(s + 7.0) - 0.5) * 2.0;
  vec2 p = aWay.xy + d * go + n * spread * (0.7 + 1.6 * sin(go * 3.1416)) + n * sin(uT * 1.7 + s * 9.0) * 2.2 * uUnit;
  float open_ = smoothstep(0.0, 120.0 * uUnit, uFront - aK.z); vA = open_ * smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.86, 1.0, t));
  vC = KIN[int(aC)]; if (h1(s + 11.0) > 0.82) vC = vec3(0.04);
  gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - (p.y - uTop) / uSize.y * 2.0, 0.0, 1.0); gl_PointSize = aK.w * uRatio;
}`;
const DOT_F = `in vec3 vC; in float vA; out vec4 o; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q), w = fwidth(d);
  float a = (1.0 - smoothstep(1.0 - w * 1.5, 1.0, d)) * vA; vec3 c = mix(vC * 0.82, mix(vC, vec3(1.0), 0.65), smoothstep(0.55, 0.1, length(q + vec2(0.3, 0.35)))); o = vec4(c, 1.0) * a; }`;

function readPage(main, figure, mobile) {
  const top = main.getBoundingClientRect().top, left = main.getBoundingClientRect().left, rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left - left, y: r.top - top, w: r.width, h: r.height }; };
  const f = rect(figure), L = { W: main.clientWidth, H: main.offsetHeight, mobile, art: { x: f.x, y: f.y, k: f.w / ART.w }, hero: rect(main.querySelector('#home')), ends: {}, foot: main.offsetHeight };
  for (const id of TITLES) {
    const sec = main.querySelector(`#${id}`), dot = sec.querySelector('h2 .end'), h = sec.querySelector('h2');
    L[id] = rect(sec);
    let x = dot.offsetWidth / 2, y = dot.offsetHeight / 2; for (let e = dot; e && e !== main; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    L.ends[id] = { x, y, r: dot.offsetWidth / 2, h: h.offsetHeight };
  }
  return L;
}

function mountCords(holder, { main, figure, still = false, isMobile = () => innerWidth <= 759, onArrive, onLeave } = {}) {
  // phones: the strands only grow or draw back while no finger is moving the page
  const whole = phone(); // "whole" now only means: wait for the finger to lift
  const canvas = document.createElement('canvas'), gl = context(canvas); if (!gl) return null;
  holder.append(canvas);
  const cord = program(gl, NOISE + CORD_V, NOISE + CORD_F), dot = program(gl, NOISE + DOT_V, DOT_F);
  const CORD = [['aP', 2], ['aN', 2], ['aK', 4], ['aS', 4]], DOT = [['aWay', 4], ['aK', 4], ['aC', 1]];
  let P = null, cords = null, runs = [], dots = null, W = 0, H = 0, OVER = over(), ratio = 1, front = still ? 1e9 : 0, key = '', top = 0, drawn = null;
  const arrived = new Set(), aim = { x: -999, y: -999, z: 0 }, at = { ...aim };
  const layout = () => {
    const mobile = isMobile(), L = readPage(main, figure(), mobile); P = plan(L); cords?.free(); dots?.free(); runs = [];
    const v = [], d = [];
    for (const st of P.strands) {
      const base = st.r; const start = v.length / 12; let run = 0, was = null;
      for (const p of st.pts) { if (was) run += Math.hypot(p.x - was.x, p.y - was.y); was = p; for (const side of [-1, 1]) v.push(p.x, p.y, p.nx, p.ny, side, run + st.id * 977, p.r, p.sway, p.s, st.kin, st.id, base); }
      runs.push([start, v.length / 12 - start, Math.min(...st.pts.map((p) => p.y)), Math.max(...st.pts.map((p) => p.y))]);
    }
    let seed = 1; const big = mobile ? 1.15 : 1;
    for (const g of P.gaps) for (let i = 0; i < g.count; i++) { seed++; const z = (g.title ? 2.6 : 6) + (seed * 7919 % 100) / 100 * (g.title ? 1.8 : 8); d.push(g.from.x, g.from.y, g.to.x, g.to.y, seed, g.r, g.s, z * (mobile ? 0.85 : P.unit) * big, g.kin); }
    cords = mesh(gl, cord, CORD, new Float32Array(v)); dots = mesh(gl, dot, DOT, new Float32Array(d));
    if (L.W !== W) H = 0; OVER = over(); W = L.W; H = Math.max(H, tall() + 2 * OVER); ratio = Math.min(devicePixelRatio || 1, phone() ? 1.1 : 1.75);
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio); canvas.style.height = `${H}px`;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    drawn = null;
  };
  const tall = () => Math.max(innerHeight, document.documentElement.clientHeight);
  const sig = () => `${main.clientWidth}x${main.offsetHeight}x${devicePixelRatio}`;
  const check = () => { const k = sig(); if (k !== key || tall() + 2 * OVER > H) { key = k; layout(); } };
  const ro = new ResizeObserver(() => { key = ''; }); ro.observe(main);
  const move = (e) => { if (e.pointerType !== 'touch') { aim.x = e.clientX; aim.y = e.clientY; aim.z = 1; } };
  if (!still) addEventListener('pointermove', move, { passive: true });
  layout(); key = sig();
  return {
    canvas,
    // The canvas holds a window of the page a little taller than the screen and scrolls with the page on its own,
    // like any other element: it is only moved (and redrawn) when the screen nears its edge. So scrolling never waits
    // for the strands; they are redrawn only when they grow, sway or are pushed by the pointer.
    frame(t, dt, open = true, sway = true) {
      check();
      const S = -main.getBoundingClientRect().top, seen = innerHeight;
      let need = sway || drawn === null;
      if (drawn === null || S - OVER * 0.4 < top || S + seen > top + H - OVER * 0.4) { top = S - OVER; canvas.style.transform = `translate3d(0,${top}px,0)`; need = true; }
      // the strands follow the reader both ways: they grow as the page goes down and draw back as it comes up.
      // They keep up with the page closely; on phones they are redrawn at half rate while a finger moves the page.
      if (!still && open) {
        const goal = frontAt(P.reach, S + seen * 0.92), gap = goal - front;
        if (Math.abs(gap) > 0.5) { const sp = Math.max(2400 * P.unit, Math.abs(gap) * 10) * Math.max(dt, 1 / 60); front += Math.sign(gap) * Math.min(Math.abs(gap), sp); need = true; }
      }
      for (const g of P.gaps) if (g.title) {
        if (front > g.s && !arrived.has(g.title)) { arrived.add(g.title); onArrive?.(g.title); }
        else if (front < g.s - 40 && arrived.has(g.title)) { arrived.delete(g.title); onLeave?.(g.title); }
      }
      const k = 1 - Math.exp(-dt * 6), ox = at.x, oy = at.y; at.x += (aim.x - at.x) * k; at.y += (aim.y + S - at.y) * k; at.z += (aim.z - at.z) * k;
      if (Math.abs(at.x - ox) + Math.abs(at.y - oy) > 0.3) need = true;
      if (!need) return;
      drawn = t;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      for (const pr of [cord, dot]) {
        gl.useProgram(pr.p); const u = pr.u; gl.uniform2f(u.uSize, W, H); gl.uniform1f(u.uTop, top); gl.uniform1f(u.uT, t); gl.uniform1f(u.uFront, front); gl.uniform1f(u.uUnit, P.unit);
        gl.uniform1f(u.uPx, 1 / ratio); gl.uniform1f(u.uRatio, ratio); gl.uniform3f(u.uPointer, at.x, at.y, at.z);
        if (pr === cord) { gl.bindVertexArray(cords.vao); for (const [a, n, y0, y1] of runs) if (y1 > top - 60 && y0 < top + H + 60) gl.drawArrays(gl.TRIANGLE_STRIP, a, n); } else { gl.bindVertexArray(dots.vao); gl.drawArrays(gl.POINTS, 0, dots.count); }
      }
    },
    destroy() { ro.disconnect(); removeEventListener('pointermove', move); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); },
  };
}

/* ---------- brain: the artwork's own strands, alive ---------- */
// brain-map.webp tells the shader where each strand runs: r = distance from the stem, g = how freely a spot may
// move (the letters AI stay still), b = which strand it belongs to. The brain grows up out of its stem on arrival.
const VERT = 'in vec2 aP; out vec2 vUv; void main(){ vUv = aP; gl_Position = vec4(aP.x * 2.0 - 1.0, 1.0 - aP.y * 2.0, 0.0, 1.0); }';
const FRAG = `
in vec2 vUv; out vec4 o;
uniform sampler2D uArt, uMap; uniform float uT, uGrow; uniform vec3 uPointer;
void main(){
  vec4 m = texture(uMap, vUv);
  vec2 d = m.g * vec2(
    sin(vUv.y * 8.0 + uT * 0.62) * 0.0042 + sin(vUv.y * 19.0 - uT * 0.9 + vUv.x * 7.0) * 0.0016,
    sin(vUv.x * 12.0 - uT * 0.8) * 0.0100 + sin(vUv.x * 27.0 - uT * 1.25 + vUv.y * 9.0) * 0.0030);
  vec2 q = (vUv - uPointer.xy) * vec2(1.201, 1.0); float near = exp(-dot(q, q) / 0.016) * uPointer.z * min(1.0, m.g * 3.0);
  d -= q / 1.201 * near * 0.20;
  vec2 uv = vUv + d; vec4 n = texture(uMap, uv); vec4 c = texture(uArt, uv);
  float front = uGrow * 1.5 - n.r - (n.b - 0.5) * 0.42;
  float on = uGrow >= 1.0 ? 1.0 : smoothstep(0.0, 0.015, front);
  float p = fract(n.r * 0.8 - uT * 0.11 + sin(uv.y * 9.0 + uv.x * 3.0) * 0.16);
  float light = smoothstep(0.80, 0.93, p) * (1.0 - smoothstep(0.93, 1.0, p)) * smoothstep(0.06, 0.2, n.r) + (uGrow < 1.0 ? exp(-front * 22.0) * 0.8 : 0.0);
  vec3 rgb = c.rgb + light * (c.rgb * 0.62 + 0.05 * c.a);
  o = vec4(min(rgb, vec3(c.a)), c.a) * on;
}`;
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function mountBrain(canvas, { art, map, still = false }) {
  const [a, flow] = await Promise.all([load(art), load(map)]);
  const gl = context(canvas); if (!gl) return null;
  const prog = program(gl, VERT, FRAG), quad = mesh(gl, prog, [['aP', 2]], new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
  const tex = (image, unit, pre) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (pre) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  };
  tex(a, 0, true); tex(flow, 1, false);
  gl.useProgram(prog.p); gl.uniform1i(prog.u.uArt, 0); gl.uniform1i(prog.u.uMap, 1);
  const size = () => {
    const r = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, phone() ? 1.5 : 2), w = Math.min(2400, Math.round(r.width * k)), h = Math.round((w * ART.h) / ART.w);
    if (w && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  };
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
  const aim = { x: 0.8, y: 0.3, z: 0 }, at = { ...aim }; let grow = still ? 1 : 0;
  const move = (e) => { if (e.pointerType === 'touch') return; const r = canvas.getBoundingClientRect(); aim.x = (e.clientX - r.left) / r.width; aim.y = (e.clientY - r.top) / r.height; aim.z = aim.x > -0.05 && aim.x < 1.05 && aim.y > -0.05 && aim.y < 1.05 ? 1 : 0; };
  if (!still) addEventListener('pointermove', move, { passive: true });
  return {
    get grown() { return grow; },
    frame(t, dt) {
      size();
      grow = Math.min(1, grow + dt / 1.9);
      const k = 1 - Math.exp(-dt * 5); for (const q of ['x', 'y', 'z']) at[q] += (aim[q] - at[q]) * k;
      gl.uniform1f(prog.u.uT, t); gl.uniform1f(prog.u.uGrow, 1 - (1 - grow) ** 2.2); gl.uniform3f(prog.u.uPointer, at.x, at.y, at.z);
      gl.bindVertexArray(quad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    destroy() { ro.disconnect(); removeEventListener('pointermove', move); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

/* ---------- one clock for both ---------- */
function mountStrands({ main, still = false, onLive, onLost }) {
  const hero = main.querySelector('#home');
  let canvas = document.getElementById('brainLive');
  if (canvas.dataset.used) { const fresh = canvas.cloneNode(false); canvas.replaceWith(fresh); canvas = fresh; }
  canvas.dataset.used = '1';
  window.DG?.placeBrain();
  const light = phone(), step = light ? 1 / 30 : 0;
  let brain = null, cords = null, off = false, raf = 0, last = 0, time = 0, owed = 0, scrolled = 0, odd = false;
  const onScroll = () => { scrolled = performance.now(); };
  addEventListener('scroll', onScroll, { passive: true });
  const gone = (e) => { e?.preventDefault?.(); stop(); document.documentElement.classList.remove('lively'); onLost?.(); };
  const frame = (now) => {
    if (off) return;
    raf = requestAnimationFrame(frame);
    if (window.DG?.paused || window.DG?.loading) { last = now; return; } // an inner page or the loading screen covers the site
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; owed += dt;
    // on phones nothing sways while a finger is moving the page: the GPU is left to the scroll
    const moving = light && now - scrolled < 180;
    const tick = !moving && owed + 0.002 >= step;
    if (tick) { time += Math.min(0.1, owed); owed = 0; }
    if (tick && brain && heroOn) brain.frame(time, step || dt);
    if (moving && (odd = !odd)) return; // phones: while the page moves, the strands are redrawn every other frame
    cords?.frame(time, moving ? dt * 2 : dt, !brain || brain.grown > 0.45, tick);
  };
  let heroOn = true;
  const seenHero = new IntersectionObserver(([e]) => { heroOn = e.isIntersecting; }); seenHero.observe(hero);
  function stop() { if (off) return; off = true; cancelAnimationFrame(raf); seenHero.disconnect(); removeEventListener('scroll', onScroll); removeEventListener('scroll', rest); removeEventListener('resize', rest); brain?.destroy(); cords?.destroy(); }
  const rest = () => requestAnimationFrame(() => { if (!off) cords?.frame(0, 0, true, false); });
  const ready = document.fonts?.ready ?? Promise.resolve();
  Promise.all([still ? null : mountBrain(canvas, { art: 'img/brain-live.webp', map: 'img/brain-map.webp' }).catch(() => null), ready]).then(([b]) => {
    if (off) { b?.destroy(); return; }
    brain = b;
    cords = mountCords(main.querySelector('[data-cords]'), { main, figure: () => window.DG?.brainEl() ?? document.getElementById('brainD'), still, onArrive: (id) => main.querySelector(`#${id}`)?.classList.add('lit'), onLeave: (id) => main.querySelector(`#${id}`)?.classList.remove('lit') });
    for (const c of [brain && canvas, cords?.canvas]) c?.addEventListener('webglcontextlost', gone, { once: true });
    if (still) { rest(); addEventListener('scroll', rest, { passive: true }); addEventListener('resize', rest); return; }
    last = performance.now(); raf = requestAnimationFrame(frame);
    if (brain) requestAnimationFrame(() => onLive?.());
  }).catch(() => gone());
  return stop;
}

const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
let live = null, lost = 0;
const again = () => {
  if (++lost > 3) return;
  const go = () => { if (document.hidden) { addEventListener('visibilitychange', go, { once: true }); return; } setTimeout(start, 1200); };
  go();
};
function start() {
  if (!canDraw()) return;
  const me = live = { stop: null };
  me.stop = mountStrands({ main: document.getElementById('main'), still: calm.matches, onLive: () => root.classList.add('lively'), onLost: () => { if (live === me) again(); } });
}
start();
calm.addEventListener('change', () => { live?.stop?.(); live = null; root.classList.remove('lively'); start(); });
