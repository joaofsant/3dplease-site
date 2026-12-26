/* 3dplease.ie/idea: photo or description -> pay -> 3D model -> download or print.
   The server (Google Apps Script) decides everything that matters: paid, versions left, refunds. */
import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as pack from '/pack.js';

const ENDPOINT = 'https://script.google.com/macros/s/AKfycby-CNamoffZ3NzbXWvBnV3Ccfz3Zdf2Y4aijuBZy1kz0p4sLy_Unqzn3ISXjuc33Hp07Q/exec';
const $ = (id) => document.getElementById(id);
const track = (n, p) => { try { gtag('event', n, p || {}); } catch (e) {} };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const params = new URLSearchParams(location.search);
const token = /^[a-f0-9]{32}$/.test(params.get('m') || '') ? params.get('m') : '';
let long = 10;                                       // longest side of the print in cm
let drawing = params.get('from') === 'drawing';           // a child's drawing: circled, never described, thickened and given a base
let photo = '', info = null, current = 0, opening = 0, polling = false;
const models = {};                                   // version number -> { geo, size }

const MAX_CM = 25;                                   // what fits the printer
const SIZE_ERROR = 'Sizes go from 0.5 to ' + MAX_CM + ' cm.', SIZE_CAPPED = 'We print up to ' + MAX_CM + ' cm a side, so we made it as big as it can go.';
const ERRORS = {
  permission: 'Tick the box about the photo.',
  empty: 'Add a photo or describe what you want.',
  photo: 'We couldn\'t use that photo. Try a JPG or PNG.',
  busy: 'We can\'t start new models right now. You haven\'t been charged for this try. Please try again a little later.',
  used: 'All your versions are used.',
  'not ready': 'Card payment isn\'t available right now. Please try again later.',
  'not found': 'We couldn\'t find this page. Check the link in your receipt email, or message us.',
  refunded: 'This order was refunded.'
};
async function call(body) {
  const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
  const d = await res.json();
  if (!d.ok) { const e = new Error(d.error); e.code = d.error; throw e; }
  return d;
}
const say = (e) => {
  const m = !e ? '' : typeof e === 'string' ? e : ERRORS[e.code] || 'Something went wrong. Try again in a minute, or message us on WhatsApp.';
  $('m-error').textContent = m; $('m-error').hidden = !m;
};
const kindOf = (n) => (info && info.list && info.list[n - 1] ? info.list[n - 1].kind : info && info.drawing ? 'drawing' : 'photo');
const show = (name) => {
  ['form', 'find', 'work', 'model', 'done'].forEach((s) => { $('m-' + s).hidden = s !== name; });
  const on = !!(info && info.paid && !info.refunded); $('m-count').hidden = !on; if (info && info.refunded) pack.forget(token); if (!on) return;   // the counter stays on screen in every step
  pack.counter($('m-count'), info.left, info.total); pack.remember(token, info.left); pack.topKeys(token, info.left);
};

/* ---------- small store in this browser: keeps the photo while the customer pays ---------- */
function db(mode, fn) {
  return new Promise((ok, no) => {
    const o = indexedDB.open('3dplease', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('kv');
    o.onerror = () => no(o.error);
    o.onsuccess = () => {
      const tx = o.result.transaction('kv', mode), rq = fn(tx.objectStore('kv'));
      tx.oncomplete = () => { ok(rq.result); o.result.close(); };
      tx.onerror = tx.onabort = () => { no(tx.error); o.result.close(); };
    };
  });
}
const put = (k, v) => db('readwrite', (s) => s.put(v, k));
const get = (k) => db('readonly', (s) => s.get(k)).catch(() => undefined);

/* ---------- form ---------- */
async function readPhoto(file) {                     // smaller, and without location data
  const url = URL.createObjectURL(file), img = new Image();
  img.src = url;
  try { await img.decode(); } catch (e) { throw 'We couldn\'t read that photo. Try a JPG or PNG.'; }
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL('image/jpeg', 0.9);
}
function setPhoto(p) {
  photo = p || ''; $('m-thumb').hidden = !photo; $('m-remove').hidden = !photo; $('m-permission-row').hidden = !photo;
  if (photo) $('m-thumb').src = photo; else $('m-file').value = '';
  $('m-drop-title').textContent = photo ? 'Change photo' : 'Add a photo'; $('m-drop-sub').hidden = !!photo;
}
async function takeFile(f) { if (!f) return; say(); try { const p = await readPhoto(f); if (drawing) await openTrace(p); else setPhoto(p); } catch (e) { setPhoto(''); closeTrace(); say(e); } }
$('m-file').addEventListener('change', (e) => takeFile(e.target.files[0]));
$('m-remove').addEventListener('click', () => setPhoto(''));

/* ---------- drawings: circle the figure, clean the paper, keep every crooked line ---------- */
function setDrawing(on) {
  drawing = on; document.body.classList.toggle('is-drawing', on); $('m-describe').hidden = $('m-size-first').hidden = on; estimate();
  $('m-to-drawing').hidden = true;
  document.querySelectorAll('.start3 a').forEach((a) => { if (a.dataset.key === (on ? 'drawing' : 'photo')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (!on) return;
  document.querySelector('.hero-tag').textContent = 'From a drawing';
  document.querySelector('.hero-title').innerHTML = 'Their drawing, <em style="white-space:nowrap">in 3D.</em>';
  document.querySelector('.hero-body').textContent = 'Take a photo of the drawing and circle the figure. It stays as crooked as they drew it. Keep the file, or we print it and post it to you.';
  $('m-photo-label').textContent = 'Photo of the drawing'; $('m-drop-sub').textContent = 'From above, in good light, no shadow';
  $('m-permission-text').firstChild.textContent = 'The drawing is mine to use, or my child\'s. ';
}
let sheet = null, loop = [], drawingNow = false;
const LONG = 1100;
async function openTrace(src) {
  const img = new Image(); img.src = src; await img.decode();
  const k = Math.min(1, LONG / Math.max(img.width, img.height)), c = $('m-trace-canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  sheet = document.createElement('canvas'); sheet.width = c.width; sheet.height = c.height;
  sheet.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  loop = []; paintTrace(); $('m-drop').hidden = true; $('m-trace').hidden = false; $('m-go').disabled = true;
}
function closeTrace() { $('m-trace').hidden = true; $('m-drop').hidden = false; $('m-go').disabled = false; sheet = null; $('m-file').value = ''; }
function paintTrace() {
  const c = $('m-trace-canvas'), g = c.getContext('2d'); g.drawImage(sheet, 0, 0);
  if (loop.length < 2) return;
  const path = () => { g.beginPath(); loop.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
  if (!drawingNow) { path(); g.closePath(); g.save(); g.beginPath(); g.rect(0, 0, c.width, c.height); loop.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = 'rgba(11,11,12,.45)'; g.fill('evenodd'); g.restore(); path(); g.closePath(); }
  else path();
  g.lineWidth = c.width / 110; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#f04e14'; g.stroke();
}
const spot = (e) => { const c = $('m-trace-canvas'), b = c.getBoundingClientRect(); return [Math.max(0, Math.min(c.width, (e.clientX - b.left) / b.width * c.width)), Math.max(0, Math.min(c.height, (e.clientY - b.top) / b.height * c.height))]; };
$('m-trace-canvas').addEventListener('pointerdown', (e) => { if (!sheet) return; e.preventDefault(); try { e.target.setPointerCapture(e.pointerId); } catch (x) {} drawingNow = true; loop = [spot(e)]; say(); });
$('m-trace-canvas').addEventListener('pointermove', (e) => { if (drawingNow) { loop.push(spot(e)); paintTrace(); } });
const loopEnd = () => {
  if (!drawingNow) return; drawingNow = false;
  const area = Math.abs(loop.reduce((t, a, i) => { const b = loop[(i + 1) % loop.length]; return t + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  if (area < sheet.width * sheet.height * 0.004) { loop = []; paintTrace(); $('m-trace-use').disabled = true; return say('Draw a line all the way around the figure.'); }
  paintTrace(); $('m-trace-use').disabled = false;
};
$('m-trace-canvas').addEventListener('pointerup', loopEnd); $('m-trace-canvas').addEventListener('pointercancel', loopEnd);
$('m-trace-all').addEventListener('click', () => { const w = sheet.width, h = sheet.height; loop = [[1, 1], [w - 1, 1], [w - 1, h - 1], [1, h - 1]]; say(); useTrace(); });
$('m-trace-use').addEventListener('click', () => { say(); useTrace(); });
$('m-trace-cancel').addEventListener('click', () => { say(); setPhoto(''); closeTrace(); });
function useTrace() { const p = cutOut(sheet, loop); closeTrace(); setPhoto(p); $('m-drop-title').textContent = 'Change drawing'; $('m-trace-use').disabled = true; track('drawing_circled'); }
function cutOut(src, pts) {                          // white paper outside the loop, shadows evened out, closed shapes lightly filled so they become solid
  const W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data;
  const mc = document.createElement('canvas'); mc.width = W; mc.height = H; const mg = mc.getContext('2d');
  mg.beginPath(); pts.forEach(([x, y], i) => (i ? mg.lineTo(x, y) : mg.moveTo(x, y))); mg.closePath(); mg.fill();
  const inside = mg.getImageData(0, 0, W, H).data;
  // paper colour: a slanted plane through the brightest spots inside the loop
  const N = 24, cells = [];
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    let best = -1, at = 0;
    for (let y = Math.floor(gy * H / N); y < (gy + 1) * H / N - 1; y += 3) for (let x = Math.floor(gx * W / N); x < (gx + 1) * W / N - 1; x += 3) {
      const i = (y * W + x) * 4; if (inside[i + 3] < 128) continue;
      const v = Math.min(d[i], d[i + 1], d[i + 2]); if (v > best) { best = v; at = i; }
    }
    if (best >= 0) { const x = (at / 4 % W) / W, y = Math.floor(at / 4 / W) / H; cells.push([x, y, d[at], d[at + 1], d[at + 2], best]); }
  }
  const mid = cells.map((c) => c[5]).sort((a, b) => a - b)[Math.floor(cells.length * 0.6)];
  let good = cells.filter((c) => c[5] > mid - 28); const planes = [2, 3, 4].map((ch) => plane(good, ch));
  const ink = new Uint8Array(W * H), out = new Uint8ClampedArray(W * H * 4);
  let sum = [0, 0, 0], count = 0;
  for (let y = 0, i = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4, p++) {
    out[i] = out[i + 1] = out[i + 2] = out[i + 3] = 255; if (inside[i + 3] < 128) continue;
    let far = 0; const q = [0, 0, 0];
    for (let c = 0; c < 3; c++) { const w = Math.max(60, planes[c][0] + planes[c][1] * x / W + planes[c][2] * y / H); q[c] = Math.min(255, d[i + c] / w * 255); far = Math.max(far, 255 - q[c]); }
    const a = Math.max(0, Math.min(1, (far - 26) / 34)); for (let c = 0; c < 3; c++) out[i + c] = 255 * (1 - a) + q[c] * a;
    if (far > 52) { ink[p] = 1; count++; for (let c = 0; c < 3; c++) sum[c] += q[c]; }
  }
  dropSpecks(ink, W, H, out);
  const s = Math.max(1, Math.round(Math.max(W, H) / 420)), w = Math.ceil(W / s), h = Math.ceil(H / s), wall = new Uint8Array(w * h);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink[y * W + x]) wall[Math.floor(y / s) * w + Math.floor(x / s)] = 1;
  const R = 3, fat = new Uint8Array(w * h);          // small gaps in the outline still count as closed
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (wall[y * w + x]) for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (a * a + b * b <= R * R + 1 && x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) fat[(y + b) * w + x + a] = 1;
  const outside = new Uint8Array(w * h), todo = [];
  const go = (x, y) => { const i = y * w + x; if (x >= 0 && y >= 0 && x < w && y < h && !fat[i] && !outside[i]) { outside[i] = 1; todo.push(x, y); } };
  for (let x = 0; x < w; x++) { go(x, 0); go(x, h - 1); } for (let y = 0; y < h; y++) { go(0, y); go(w - 1, y); }
  while (todo.length) { const y = todo.pop(), x = todo.pop(); go(x + 1, y); go(x - 1, y); go(x, y + 1); go(x, y - 1); }
  const near = new Uint8Array(w * h);                // give the outline back the width the wall took
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (outside[y * w + x]) for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (a * a + b * b <= R * R + 1 && x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) near[(y + b) * w + x + a] = 1;
  const tint = sum.map((v) => (count ? 255 - (255 - v / count) * 0.38 : 235));
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p++) {
    if (ink[p]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (!near[Math.floor(y / s) * w + Math.floor(x / s)] && inside[p * 4 + 3] > 127) for (let c = 0; c < 3; c++) out[p * 4 + c] = Math.min(out[p * 4 + c], out[p * 4 + c] / 255 * tint[c]);
  }
  if (x1 <= x0) throw 'We couldn\'t see a drawing inside the line. Try again with a closer photo.';
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.1), t = document.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d').putImageData(new ImageData(out, W, H), 0, 0);
  const f = document.createElement('canvas'), big = Math.max(1, 1024 / (Math.max(x1 - x0, y1 - y0) + 2 * pad)); f.width = Math.round((x1 - x0 + 2 * pad) * big); f.height = Math.round((y1 - y0 + 2 * pad) * big);
  const g = f.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, f.width, f.height); g.imageSmoothingQuality = 'high'; g.drawImage(t, (pad - x0) * big, (pad - y0) * big, W * big, H * big);
  return f.toDataURL('image/jpeg', 0.92);
}
function dropSpecks(ink, W, H, out) {                // dust and paper lines that aren't part of the figure
  const seen = new Uint8Array(W * H), min = W * H * 0.00012;
  for (let p = 0; p < ink.length; p++) {
    if (!ink[p] || seen[p]) continue; const part = [p]; seen[p] = 1;
    for (let k = 0; k < part.length; k++) { const q = part[k], x = q % W; for (const n of [x ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W]) if (n >= 0 && n < ink.length && ink[n] && !seen[n]) { seen[n] = 1; part.push(n); } }
    if (part.length < min) for (const q of part) { ink[q] = 0; out[q * 4] = out[q * 4 + 1] = out[q * 4 + 2] = 255; }
  }
}
function plane(cells, ch) {                          // least squares v = a + b x + c y
  const m = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  for (const c of cells) { const r = [1, c[0], c[1]]; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) m[i][j] += r[i] * r[j]; m[i][3] += r[i] * c[ch]; } }
  for (let i = 0; i < 3; i++) m[i][i] += 1e-3;
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) if (k !== i) { const f = m[k][i] / m[i][i]; for (let j = i; j < 4; j++) m[k][j] -= f * m[i][j]; }
  return m.map((r, i) => r[3] / r[i]);
}
function standUp(geo) {                              // drawings come out thin: thicken them and put them on an oval base that reaches every foot
  geo.computeBoundingBox(); const p = geo.attributes.position, b = geo.boundingBox, s = b.getSize(new THREE.Vector3()), L = Math.max(s.x, s.y, s.z);
  const k = Math.max(1, 0.17 * L / s.y), my = (b.min.y + b.max.y) / 2, n = p.count, C = 200, low = new Float32Array(C).fill(Infinity), z0 = b.min.z;
  const v = Float32Array.from(p.array); for (let i = 0; i < n; i++) { v[i * 3 + 1] = my + (v[i * 3 + 1] - my) * k; const c = Math.min(C - 1, Math.floor((v[i * 3] - b.min.x) / s.x * C)); low[c] = Math.min(low[c], v[i * 3 + 2]); }
  const reach = z0 + 0.14 * s.z; let top = z0, left = Infinity, right = -Infinity, foot = Infinity;
  for (let c = 0; c <= C; c++) {
    if (c < C && low[c] < reach) { foot = Math.min(foot, low[c]); left = Math.min(left, c); right = Math.max(right, c); }
    else if (foot < Infinity) { top = Math.max(top, foot); foot = Infinity; }
  }
  const x0 = b.min.x + left / C * s.x, x1 = b.min.x + (right + 1) / C * s.x, cx = (x0 + x1) / 2, rx = Math.max((x1 - x0) / 2 + 0.07 * L, 0.24 * L), ry = Math.max(s.y * k / 2 + 0.06 * L, 0.15 * L);
  const zt = top + 0.022 * L, zb = z0 - 0.035 * L, A = 96, t = [], at = (i, z) => [cx + rx * Math.cos(i / A * 2 * Math.PI), my + ry * Math.sin(i / A * 2 * Math.PI), z];
  for (let i = 0; i < A; i++) { const a = at(i, zb), c = at(i + 1 === A ? 0 : i + 1, zb), d = at(i, zt), e = at(i + 1 === A ? 0 : i + 1, zt); t.push(...a, ...c, ...e, ...a, ...e, ...d, cx, my, zt, ...d, ...e, cx, my, zb, ...c, ...a); }
  const all = new Float32Array(v.length + t.length); all.set(v); all.set(t, v.length);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(all, 3)); return g;
}
const isDrawing = (n) => kindOf(n) === 'drawing';
['dragover', 'dragleave', 'drop'].forEach((ev) => $('m-drop').addEventListener(ev, (e) => {
  e.preventDefault(); $('m-drop').classList.toggle('drag', ev === 'dragover');
  if (ev === 'drop') takeFile(e.dataTransfer.files[0]);
}));

function setForm() {                                 // before paying: €9. After paying: just make it.
  const paid = !!(info && info.paid);
  const spare = !paid && !token ? pack.lastLeft() : 0;   // this device has a pack with versions left
  $('m-pay-fields').hidden = paid || spare > 0;
  $('m-form-title').textContent = !paid ? 'Start here' : info.versions ? 'Make version ' + (info.versions + 1) : 'Payment received. Now let\'s make it.';
  $('m-go').textContent = paid ? 'Make my model' : spare ? 'Make my model' + ' · ' + pack.leftText(spare) : 'Make my model · €9';
  $('m-back').hidden = !(paid ? info.versions : !token && last());
  if (!paid) $('m-back').textContent = 'Open my last model' + '';
  $('m-find-open').hidden = paid;
  show('form');
}
$('m-back').addEventListener('click', () => { if (!token) return location.assign('/idea?m=' + last()); say(); openVersion(info.versions); });
$('m-find-open').addEventListener('click', () => { say(); $('m-find-done').hidden = true; $('m-find-go').hidden = false; show('find'); $('m-find-email').focus(); });
$('m-find-back').addEventListener('click', () => { say(); setForm(); });
$('m-find').addEventListener('submit', async (e) => {
  e.preventDefault(); say();
  const email = $('m-find-email').value.trim(), b = $('m-find-go');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { $('m-find-email').focus(); return say('Add the email you paid with.'); }
  b.disabled = true; b.textContent = 'Sending…';
  try {
    await call({ action: 'find', email }); b.hidden = true;
    $('m-find-done').textContent = 'If you\'ve paid with ' + email + ', the link is on its way. Check your spam folder too.'; $('m-find-done').hidden = false;
  } catch (x) { say('We couldn\'t send it right now. Try again in a few minutes, or message us on WhatsApp.'); }
  b.disabled = false; b.textContent = 'Send me the link';
});
const last = pack.last;

$('m-form').addEventListener('submit', async (e) => {
  e.preventDefault(); say();
  const text = drawing ? '' : $('m-text').value.trim();
  if (!photo && drawing) return say('Add a photo of the drawing first.');
  if (!photo && !text) return say({ code: 'empty' });
  if (photo && !$('m-permission').checked) { $('m-permission').focus(); return say({ code: 'permission' }); }
  const w = readWant(); if (w.some(Number.isNaN)) { $('m-size-first').open = true; return say(SIZE_ERROR); }
  setWant(w);
  if (info && info.paid) return begin();
  if (!token && pack.lastLeft()) {                   // straight on with the pack they already have
    await put('draft', { photo, text, want, long, drawing, permission: $('m-permission').checked, at: Date.now() }).catch(() => {});
    return location.assign('/idea?m=' + last() + '&go=1');
  }
  const b = $('m-go'); b.disabled = true; b.textContent = 'Taking you to secure payment…';
  try {
    await put('draft', { photo, text, want, long, drawing, permission: $('m-permission').checked, at: Date.now() }).catch(() => {});
    const d = await call({ action: 'create', drawing, startNow: true, website: $('m-website').value });
    track('begin_checkout', { currency: 'EUR', value: 9, item: '3d_model' });
    location.assign(d.url);
  } catch (x) { say(x); b.disabled = false; setForm(); }
});
window.addEventListener('pageshow', (e) => { if (e.persisted) { $('m-go').disabled = false; setForm(); } });

/* ---------- making ---------- */
async function begin() {
  try { history.replaceState(null, '', '/idea?m=' + token); } catch (e) {}   // a reload shows the model and never uses another version
  say(); show('work'); progress(null);
  try {
    info = await call({ action: 'start', drawing, token, photo, text: drawing ? '' : $('m-text').value.trim(), permission: $('m-permission').checked });
    await put('draft', { photo, text: $('m-text').value.trim(), want, long, drawing, permission: $('m-permission').checked, at: Date.now() }).catch(() => {});
    follow();
  } catch (e) { setForm(); say(e); }
}
function progress(job) {
  const three = !job || job.stage === 'image-to-3d';
  $('m-work-title').textContent = job && !three ? (job.stage === 'image-to-image' ? 'Changing your photo…' : 'Drawing your idea…') : 'Building your 3D model…';
  $('m-bar').style.width = Math.max(5, job ? (three ? 30 + job.progress * 0.7 : job.progress * 0.3) : 0) + '%';
}
async function follow() {
  if (polling) return; polling = true;
  let misses = 0;
  while (info.job) {
    show('work'); progress(info.job); await wait(5000);
    try { info = await call({ action: 'status', token }); misses = 0; }
    catch (e) { if (++misses > 8) { say('We lost the connection. Your model is safe: reload this page in a minute.'); break; } }
  }
  polling = false;
  if (!info.job) settle();
}
function settle() {                                  // decide what to show from the server's answer
  if (info.refunded) {
    $('m-done-title').textContent = 'We couldn\'t make this one';
    $('m-done-text').textContent = 'We tried twice and it didn\'t come out right, so your €9 is on its way back to your card. It usually shows in 5 to 10 days.';
    return show('done');
  }
  if (info.failed) { setForm(); return say('That one didn\'t work, and it doesn\'t count as a version. Try another photo or describe it differently.' + (info.versions ? '' : ' If it fails again, you get your €9 back automatically.')); }
  if (info.versions) return openVersion(info.versions, info.fresh);
  setForm();
}

/* ---------- model ---------- */
async function openVersion(n, direct) {
  if (kindOf(n) === 'idea') return location.replace('/design?m=' + token + '&v=' + n);
  current = n; const turn = ++opening;
  if (!models[n]) {
    show('work'); $('m-work-title').textContent = 'Opening your model…'; $('m-bar').style.width = '95%';
    try {
      let buf = null;
      if (direct) { try { const r = await fetch(direct); if (r.ok) buf = await r.arrayBuffer(); } catch (e) {} }
      if (!buf) buf = Uint8Array.from(atob((await call({ action: 'file', token, n })).stl), (c) => c.charCodeAt(0)).buffer;
      let geo = new STLLoader().parse(buf); if (isDrawing(n)) geo = standUp(geo); geo.computeBoundingBox();
      models[n] = { geo, size: geo.boundingBox.getSize(new THREE.Vector3()) };
    } catch (e) { if (turn === opening) { show('model'); drawTabs(); say('We couldn\'t open this version. Tap it again in a minute.'); } return; }
  }
  if (turn !== opening) return;
  show('model'); drawTabs(); fitSize(); draw(); drawSizes();
}
const AGAIN = "Try again";
function drawTabs() {
  pack.versions($('m-list'), { token, left: info.left, total: info.total, list: info.list, current, here: ['drawing', 'photo'], open: (n) => { say(); openVersion(n); $('m-view').scrollIntoView({ block: 'center', behavior: 'smooth' }); }, get: async (n) => { say(); await openVersion(n); if (current === n && models[n]) $('m-download').click(); } });
  $('m-again').hidden = !info.left; $('m-again').textContent = AGAIN + ' · ' + pack.leftText(info.left, info.total);
}
let gl;
function draw() {
  const v = models[current], el = $('m-view');
  if (!gl) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.setPixelRatio(Math.min(2, devicePixelRatio)); el.appendChild(r.domElement);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 5000);
    cam.up.set(0, 0, 1); scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8580, 1.8));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-150, -250, 300); scene.add(sun);
    const ctl = new OrbitControls(cam, r.domElement), paint = () => r.render(scene, cam); ctl.enablePan = false;
    const fit = () => { const w = el.clientWidth, h = el.clientHeight; if (!w) return; r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); paint(); };
    ctl.addEventListener('change', paint); new ResizeObserver(fit).observe(el);
    gl = { scene, cam, ctl, fit };
  }
  if (gl.mesh) { gl.scene.remove(gl.mesh); gl.mesh.material.dispose(); }
  if (!v.normals) { v.geo.computeVertexNormals(); v.normals = true; }
  gl.mesh = new THREE.Mesh(v.geo, new THREE.MeshStandardMaterial({ color: 0xe6dcc2, roughness: 0.75, side: THREE.DoubleSide }));
  const mid = v.geo.boundingBox.getCenter(new THREE.Vector3()), k = 120 / Math.max(v.size.x, v.size.y, v.size.z);
  gl.mesh.scale.setScalar(k); gl.mesh.position.copy(mid).multiplyScalar(-k); gl.scene.add(gl.mesh);
  gl.cam.position.set(110, -270, 90); gl.ctl.target.set(0, 0, 0); gl.ctl.update(); gl.fit();
}
/* Size: outside measurements in cm. "want" is what the customer typed (0 = follows the shape); mm is the result. */
let want = [0, 0, 0], keep = true, mm = [0, 0, 0];
const cm = (t) => { const x = Number(String(t).trim().replace(',', '.')); return !String(t).trim() ? 0 : x >= 0.5 && x <= MAX_CM ? x : NaN; };
const sides = () => { const s = models[current].size; return [s.x, s.y, s.z]; };
const readWant = () => [0, 1, 2].map((i) => cm($('m-want-' + i).value));
function setWant(w) { want = w; keep = w.filter(Boolean).length < 2; w.forEach((x, i) => { $('m-want-' + i).value = x || ''; }); }
function fitSize() {
  const s = sides(), ks = want.map((w, i) => w * 10 / s[i]), given = ks.filter(Boolean);
  const rest = given.length ? given.reduce((x, y) => x + y) / given.length : long * 10 / Math.max(...s);   // nothing typed: the longest side from the slider
  mm = s.map((x, i) => x * (ks[i] || rest)); capSize();
}
function capSize() {                                 // one side typed can push another past the limit
  const k = MAX_CM * 10 / Math.max(...mm); if (k > 0.9999) return;
  mm = mm.map((x) => x * k); say(SIZE_CAPPED);
}
function drawSizes() {
  mm.forEach((x, i) => { const el = $('m-mm-' + i); if (el !== document.activeElement) el.value = Number((x / 10).toFixed(1)); });
  $('m-keep').textContent = keep ? 'Change each side separately' : 'Keep the original proportions';
  $('m-keep').setAttribute('aria-pressed', keep);
  if (gl && gl.mesh) { const s = sides(), big = 120 / Math.max(...mm), mid = models[current].geo.boundingBox.getCenter(new THREE.Vector3()).toArray();
    const k = s.map((x, i) => mm[i] / x * big); gl.mesh.scale.set(...k); gl.mesh.position.set(...mid.map((x, i) => -x * k[i])); gl.fit(); }
}
[0, 1, 2].forEach((i) => {
  $('m-mm-' + i).addEventListener('input', (e) => {
    const x = cm(e.target.value); if (!x) return;    // empty or half typed: wait
    say(); if (keep) { const k = x * 10 / mm[i]; mm = mm.map((y) => y * k); capSize(); } else mm[i] = x * 10;
    want = keep ? [0, 1, 2].map((j) => (j === i ? x : 0)) : mm.map((y) => y / 10); drawSizes();
  });
  $('m-mm-' + i).addEventListener('blur', (e) => { if (e.target.value.trim() && !cm(e.target.value)) say(SIZE_ERROR); setTimeout(drawSizes); });
});
$('m-keep').addEventListener('click', () => {
  keep = !keep; say();
  if (keep) { const i = mm.indexOf(Math.max(...mm)); want = [0, 0, 0]; want[i] = mm[i] / 10; fitSize(); }
  drawSizes();
});
function stl() {                                     // the chosen version at the chosen size, standing on the bed, in mm
  const v = models[current], p = v.geo.attributes.position, box = v.geo.boundingBox, [kx, ky, kz] = sides().map((x, i) => mm[i] / x);
  const cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2, n = p.count / 3;
  const out = new DataView(new ArrayBuffer(84 + n * 50)); out.setUint32(80, n, true);
  for (let i = 0, o = 84; i < n; i++, o += 50) for (let j = 0; j < 3; j++) {
    const q = i * 3 + j, at = o + 12 + j * 12;       // normals stay 0: slicers work them out
    out.setFloat32(at, (p.getX(q) - cx) * kx, true); out.setFloat32(at + 4, (p.getY(q) - cy) * ky, true); out.setFloat32(at + 8, (p.getZ(q) - box.min.z) * kz, true);
  }
  return out.buffer;
}
const fileName = () => info.ref + '-v' + current + '-' + mm.map((x) => Number((x / 10).toFixed(1))).join('x') + 'cm.stl';
$('m-download').addEventListener('click', () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([stl()], { type: 'model/stl' }));
  a.download = fileName(); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  track('model_download', { version: current });
});
$('m-print').addEventListener('click', async () => {
  try { await put('print', { name: fileName(), buf: stl(), at: Date.now() }); track('model_print', { version: current }); location.assign('/?model=1#order'); }
  catch (e) { say('Your browser blocked this step. Download the file, then drop it into the instant quote on our home page.'); }
});
$('m-again').addEventListener('click', () => { say(); setForm(); });

/* What a print of that size costs, model included. Prices come from our own calculator (PLA, standard), Dec 2026:
   the low end is a slim figure, the high end a filled shape (drawings) or a solid round one (photos). */
const CMS = [5, 10, 15, 20, 25], LOW = [6, 8, 11.5, 17.5, 26], HIGH = { drawing: [6.5, 10.5, 19.5, 35, 59], photo: [7.5, 17, 43, 81, 155] };
function between(list, x) { x = Math.max(5, Math.min(25, x)); const i = Math.min(3, Math.floor(x / 5) - 1); return list[i] + (list[i + 1] - list[i]) * (x - CMS[i]) / 5; }
function estimate() {
  const typed = readWant().filter((x) => x > 0), x = typed.length ? Math.max(...typed) : long;
  const lo = between(LOW, x), hi = between(HIGH[drawing ? 'drawing' : 'photo'], x), post = (e) => (e >= 25 || x > 20 ? 9 : 5);
  const euro = (a, b) => '€' + Math.floor(a + 9) + ' to €' + Math.ceil(b + 9);
  $('m-long').value = x; $('m-long').style.setProperty('--at', (Math.max(5, Math.min(25, x)) - 5) * 5 + '%'); $('m-long-out').textContent = Number(x.toFixed(1)) + ' cm';
  $('m-est-post').textContent = euro(lo + post(lo), hi + post(hi)); $('m-est-collect').textContent = euro(lo, hi);
}
$('m-long').addEventListener('input', (e) => { long = Number(e.target.value); setWant([0, 0, 0]); estimate(); });
[0, 1, 2].forEach((i) => $('m-want-' + i).addEventListener('input', estimate));
estimate();

if (token) document.querySelector('.start3').addEventListener('click', (e) => { if (e.target.closest('[aria-current]')) e.preventDefault(); });   // the black key is this page: don't lose the paid model

/* ---------- start ---------- */
(async function () {
  const draft = await get('draft');
  const fresh = params.get('new'), go = params.get('go') === '1';   // new: another model in the same pack. go: what they just filled in.
  if (token ? fresh === 'drawing' || (!fresh && draft && draft.drawing && Date.now() - draft.at < 7 * 864e5) : drawing || (params.get('cancelled') && draft && draft.drawing)) setDrawing(true);
  if (draft && Date.now() - draft.at < 7 * 864e5 && ((token && !fresh) || params.get('cancelled'))) {
    setPhoto(draft.photo); $('m-text').value = draft.text || ''; $('m-permission').checked = !!draft.permission; long = draft.long || 10; setWant(draft.want || [0, 0, 0]); estimate();
  }
  if (token) $('m-to-drawing').hidden = true;
  if (!token) { setForm(); if (params.get('cancelled')) say('Payment not completed. No money was taken.'); return; }
  document.body.classList.add('has-model'); $('m-link-note').hidden = false;
  show('work'); $('m-work-title').textContent = 'One moment…'; $('m-bar').style.width = '5%';
  try {
    info = await call({ action: 'status', token });
    for (let i = 0; !info.paid && i < 5; i++) { $('m-work-title').textContent = 'Confirming your payment…'; await wait(3000); info = await call({ action: 'status', token }); }
  } catch (e) { if (e.code === 'not found') pack.forget(token); $('m-done-title').textContent = 'We couldn\'t open this page'; $('m-done-text').textContent = ERRORS[e.code] || 'Try again in a minute, or message us on WhatsApp.'; return show('done'); }
  if (!info.paid) { $('m-done-title').textContent = 'We\'re still waiting for your payment'; $('m-done-text').textContent = 'If you paid, reload this page in a minute. We also email you the link as soon as it\'s in.'; return show('done'); }
  try { if (!localStorage.getItem('3dp-' + info.ref)) { localStorage.setItem('3dp-' + info.ref, '1'); track('purchase', { transaction_id: info.ref, value: 9, currency: 'EUR' }); } } catch (e) {}
  if (!fresh && !draft && !drawing && kindOf(info.versions) === 'drawing') setDrawing(true);   // same page on another device
  pack.remember(token, info.left);
  if (info.job) return follow();
  if (info.refunded) { pack.forget(token); return settle(); }
  const ready = (photo || $('m-text').value.trim()) && (!photo || $('m-permission').checked);
  if (ready && info.left && !fresh && (go || (!info.versions && !info.failed))) return begin();   // straight from payment
  if (fresh && info.left) return setForm();
  const v = Number(params.get('v')); if (v >= 1 && v <= info.versions) { await openVersion(v); if (params.get('get') && models[v]) $('m-download').click(); return; }
  settle();
})();
