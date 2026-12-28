import { PROJECTS, SKILLS } from './data.js?v=5';
const $ = id => document.getElementById(id), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
let now = 0, devices, wall, blocks;

/* header */
const top = $('top'), toggle = $('toggle'), stage = $('home');
const menu = open => { top.classList.toggle('open', open); toggle.setAttribute('aria-expanded', open); toggle.textContent = open ? 'Close' : 'Menu'; };
toggle.addEventListener('click', () => menu(!top.classList.contains('open')));
$('nav').addEventListener('click', e => e.target.closest('a') && menu(false));
addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
const navLinks = [...$('nav').children], sections = navLinks.map(a => $(a.hash.slice(1)));

/* tools */
let tool = 0;
$('names').innerHTML = SKILLS.map((s, i) => `<li><button type="button" data-i="${i}"><img src="img/tools/${s.logo}.webp" alt="" width="40" height="40" loading="lazy">${s.name}</button></li>`).join('');
function hold(i) {
  tool = i; const s = SKILLS[i];
  $('tool').innerHTML = `<h3>${s.name}</h3><p>${s.about}</p>`;
  [...$('names').querySelectorAll('button')].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  blocks?.pick(i);
}
$('names').addEventListener('click', e => { const b = e.target.closest('button'); if (b) hold(+b.dataset.i); });
$('again').addEventListener('click', () => blocks?.drop());

/* works */
const go = i => { show(i); $('projects').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); };
$('pins').innerHTML = PROJECTS.slice(0, 9).map((p, i) => `<button type="button" data-i="${i}" aria-label="${p.name}, ${p.kind.toLowerCase()}"><img src="${p.thumb}" alt="" width="360" height="450" loading="lazy"></button>`).join('');
$('pins').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); });
$('tabs').innerHTML = PROJECTS.map((p, i) => `<button type="button" id="tab-${p.id}" data-i="${i}">${p.tab}</button>`).join('');
function show(i, scroll = true) {
  now = (i + PROJECTS.length) % PROJECTS.length;
  const p = PROJECTS[now];
  $('info').innerHTML = `<p class="made">${p.kind}</p><h3>${p.name}</h3><p>${p.text}</p><div class="acts"><button class="btn main" id="open" type="button">Full size</button></div>`;
  $('open').addEventListener('click', full);
  [...$('tabs').children].forEach((b, k) => { b.setAttribute('aria-pressed', k === now); if (k === now && scroll) $('tabs').scrollTo({ left: b.offsetLeft - 24, behavior: calm ? 'auto' : 'smooth' }); });
  $('flat').src = p.image; $('flat').alt = `${p.name}, ${p.kind.toLowerCase()}`;
  $('devices').setAttribute('aria-label', `3D print of ${p.name}. Drag or use the arrow keys to turn it.`);
  devices?.pick(now);
}
function full() { const p = PROJECTS[now]; $('big').src = p.image; $('big').width = p.w; $('big').height = p.h; $('big').alt = `${p.name}, ${p.kind.toLowerCase()}`; $('full').showModal(); }
$('shut').addEventListener('click', () => $('full').close());
$('full').addEventListener('click', e => { if (e.target === $('full')) $('full').close(); });
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); });
$('devices').addEventListener('keydown', e => {
  const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); devices?.turn(d*.25);
});

/* contact */
$('copy').addEventListener('click', async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('ahseenit02@gmail.com'); b.textContent = 'Copied'; } catch { b.textContent = 'Hold the address'; }
  setTimeout(() => { b.textContent = 'Copy'; }, 2500);
});

/* 3D, with plain pictures when WebGL is missing */
const front = $('front'), back = $('back'), pin = document.querySelector('.pin');
function flipAmount() { const r = stage.getBoundingClientRect(), room = r.height - innerHeight; return room > 0 ? clamp((-r.top/room - .2)/.6) : 0; }
function paint() {
  const y = scrollY + 80; let k = -1; sections.forEach((s, i) => { if (s.offsetTop <= y + innerHeight*.3) k = i; });
  navLinks.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  const f = wall ? flipAmount() : 0;
  top.classList.toggle('solid', stage.getBoundingClientRect().bottom < 70);
  if (!wall) return;
  const a = clamp(1 - f/.28), b = clamp((f - .72)/.24);
  front.style.opacity = a; front.style.visibility = a ? '' : 'hidden'; front.style.transform = `translateY(${-(1 - a)*30}px)`;
  back.style.opacity = b; back.style.visibility = b ? '' : 'hidden'; back.classList.toggle('in', b > .3);
}
addEventListener('scroll', paint, { passive: true });

async function start() {
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) throw new Error('no WebGL');
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  // the hero comes first; the rest of the 3D is fetched meanwhile and set up after it is on screen
  const rest = Promise.all([import('./devices.js?v=5'), import('./blocks.js?v=5')]); rest.catch(() => {});
  const { createWall } = await import('./wall.js?v=5');
  await document.fonts?.ready;
  wall = await createWall($('wall'), { calm }); wall.build(); paint();
  pin.addEventListener('pointermove', e => wall?.move(e)); pin.addEventListener('pointerleave', () => wall?.leave());
  pin.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') wall?.leave(); }); pin.addEventListener('pointercancel', () => wall?.leave());
  pin.addEventListener('click', e => wall?.tap(e));
  const seen = new Map([[pin, true], [$('device'), false], [$('blocks'), false]]);
  let last = performance.now(), flip = flipAmount();
  const draw = (dt, t) => {
    const want = flipAmount(); flip += (want - flip)*(calm ? 1 : 1 - Math.exp(-dt*9));
    if (wall && seen.get(pin)) wall.frame(dt, t, flip);
    if (devices && seen.get($('device'))) devices.frame(dt);
    if (blocks && seen.get($('blocks'))) blocks.frame(dt);
  };
  draw(0, 0); $('wall').classList.add('on');
  const frozen = location.hash === '#frozen'; // test hook: frames drawn by hand
  if (frozen) window.__draw = draw;
  else {
    const loop = t => { if (!wall) return; const dt = Math.min(.1, (t - last)/1000); last = t; draw(dt, t/1000); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    // let the portrait's opening turn play smoothly, unless the visitor is already scrolling down
    await new Promise(ok => { setTimeout(ok, 3600); addEventListener('scroll', ok, { once: true, passive: true }); if (scrollY > 0) ok(); });
  }
  const [{ createDevices }, { createBlocks }] = await rest;
  devices = createDevices($('devices'), PROJECTS, { calm, onPick: i => show(i), onOpen: full });
  show(now, false);
  blocks = createBlocks($('blocks'), SKILLS, { calm, onPick: hold }); blocks.size(); blocks.pick(tool);
  // the blocks fall in the first time enough of the box is on screen
  const first = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { first.disconnect(); blocks.drop(); } }, { threshold: .45 }); first.observe($('blocks'));
  const io = new IntersectionObserver(es => es.forEach(e => { seen.set(e.target, e.isIntersecting); })); seen.forEach((_, el) => io.observe(el));
  const ro = new ResizeObserver(() => { wall?.build(); devices?.size(); blocks?.size(); paint(); }); ro.observe($('wall')); ro.observe($('devices')); ro.observe($('blocks')); devices.size();
}
show(0, false); hold(tool); paint();
start().catch(err => { console.warn('3D is off:', err); wall = devices = blocks = undefined; root.classList.add('no3d'); front.removeAttribute('style'); back.removeAttribute('style'); show(now, false); });
