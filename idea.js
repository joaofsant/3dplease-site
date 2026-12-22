/* 3dplease.ie/idea: photo or description -> pay -> 3D model -> download or print.
   The server (Google Apps Script) decides everything that matters: paid, versions left, refunds. */
import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const ENDPOINT = 'https://script.google.com/macros/s/AKfycby-CNamoffZ3NzbXWvBnV3Ccfz3Zdf2Y4aijuBZy1kz0p4sLy_Unqzn3ISXjuc33Hp07Q/exec';
const $ = (id) => document.getElementById(id);
const track = (n, p) => { try { gtag('event', n, p || {}); } catch (e) {} };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const params = new URLSearchParams(location.search);
const token = /^[a-f0-9]{32}$/.test(params.get('m') || '') ? params.get('m') : '';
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
const show = (name) => ['form', 'find', 'work', 'model', 'done'].forEach((s) => { $('m-' + s).hidden = s !== name; });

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
async function takeFile(f) { if (!f) return; say(); try { setPhoto(await readPhoto(f)); } catch (e) { setPhoto(''); say(e); } }
$('m-file').addEventListener('change', (e) => takeFile(e.target.files[0]));
$('m-remove').addEventListener('click', () => setPhoto(''));
['dragover', 'dragleave', 'drop'].forEach((ev) => $('m-drop').addEventListener(ev, (e) => {
  e.preventDefault(); $('m-drop').classList.toggle('drag', ev === 'dragover');
  if (ev === 'drop') takeFile(e.dataTransfer.files[0]);
}));

function setForm() {                                 // before paying: €9. After paying: just make it.
  const paid = !!(info && info.paid);
  $('m-pay-fields').hidden = paid;
  $('m-form-title').textContent = !paid ? 'Start here' : info.versions ? 'Make version ' + (info.versions + 1) : 'Payment received. Now let\'s make it.';
  $('m-go').textContent = paid ? 'Make my model' : 'Make my model · €9';
  $('m-back').hidden = !(paid ? info.versions : !token && last());
  if (!paid) $('m-back').textContent = 'Open my last model' + (lastLeft() ? ' · ' + versionsLeft(lastLeft()) : '');
  $('m-find-open').hidden = paid;
  show('form');
}
$('m-back').addEventListener('click', () => { if (!token) return location.assign('/idea?m=' + last()); say(); openVersion(info.versions); });
const versionsLeft = (n) => n + (n === 1 ? ' version left' : ' versions left');
function lastLeft() { try { return Number(localStorage.getItem('last-model-left')) || 0; } catch (e) { return 0; } }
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
function last(set) {                                 // this device's latest paid page, so coming back needs no link
  try { if (set) localStorage.setItem('last-model', set); const t = localStorage.getItem('last-model'); return /^[a-f0-9]{32}$/.test(t) ? t : ''; } catch (e) { return ''; }
}

$('m-form').addEventListener('submit', async (e) => {
  e.preventDefault(); say();
  const text = $('m-text').value.trim();
  if (!photo && !text) return say({ code: 'empty' });
  if (photo && !$('m-permission').checked) { $('m-permission').focus(); return say({ code: 'permission' }); }
  const w = readWant(); if (w.some(Number.isNaN)) return say(SIZE_ERROR);
  setWant(w);
  if (info && info.paid) return begin();
  const b = $('m-go'); b.disabled = true; b.textContent = 'Taking you to secure payment…';
  try {
    await put('draft', { photo, text, want, permission: $('m-permission').checked, at: Date.now() }).catch(() => {});
    const d = await call({ action: 'create', startNow: true, website: $('m-website').value });
    track('begin_checkout', { currency: 'EUR', value: 9, item: '3d_model' });
    location.assign(d.url);
  } catch (x) { say(x); b.disabled = false; setForm(); }
});
window.addEventListener('pageshow', (e) => { if (e.persisted) { $('m-go').disabled = false; setForm(); } });

/* ---------- making ---------- */
async function begin() {
  say(); show('work'); progress(null);
  try {
    info = await call({ action: 'start', token, photo, text: $('m-text').value.trim(), permission: $('m-permission').checked });
    await put('draft', { photo, text: $('m-text').value.trim(), want, permission: $('m-permission').checked, at: Date.now() }).catch(() => {});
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
  current = n; const turn = ++opening;
  if (!models[n]) {
    show('work'); $('m-work-title').textContent = 'Opening your model…'; $('m-bar').style.width = '95%';
    try {
      let buf = null;
      if (direct) { try { const r = await fetch(direct); if (r.ok) buf = await r.arrayBuffer(); } catch (e) {} }
      if (!buf) buf = Uint8Array.from(atob((await call({ action: 'file', token, n })).stl), (c) => c.charCodeAt(0)).buffer;
      const geo = new STLLoader().parse(buf); geo.computeBoundingBox();
      models[n] = { geo, size: geo.boundingBox.getSize(new THREE.Vector3()) };
    } catch (e) { if (turn === opening) { show('model'); drawTabs(); say('We couldn\'t open this version. Tap it again in a minute.'); } return; }
  }
  if (turn !== opening) return;
  show('model'); drawTabs(); fitSize(); draw(); drawSizes();
}
function drawTabs() {
  $('m-tabs').replaceChildren(...[1, 2, 3, 4].map((n) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'V' + n;
    b.disabled = n > info.versions; b.setAttribute('aria-pressed', n === current);
    b.addEventListener('click', () => { say(); openVersion(n); }); return b;
  }));
  $('m-again').hidden = !info.left;
  $('m-again').textContent = 'Try again · ' + versionsLeft(info.left);
  try { localStorage.setItem('last-model-left', info.left); } catch (e) {}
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
  const rest = given.length ? given.reduce((x, y) => x + y) / given.length : 100 / Math.max(...s);   // nothing typed: 10 cm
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

/* ---------- start ---------- */
(async function () {
  const draft = await get('draft');
  if (draft && Date.now() - draft.at < 7 * 864e5 && (token || params.get('cancelled'))) {
    setPhoto(draft.photo); $('m-text').value = draft.text || ''; $('m-permission').checked = !!draft.permission; setWant(draft.want || [0, 0, 0]);
  }
  if (!token) { setForm(); if (params.get('cancelled')) say('Payment not completed. No money was taken.'); return; }
  document.body.classList.add('has-model'); $('m-link-note').hidden = false;
  show('work'); $('m-work-title').textContent = 'One moment…'; $('m-bar').style.width = '5%';
  try {
    info = await call({ action: 'status', token });
    for (let i = 0; !info.paid && i < 5; i++) { $('m-work-title').textContent = 'Confirming your payment…'; await wait(3000); info = await call({ action: 'status', token }); }
  } catch (e) { $('m-done-title').textContent = 'We couldn\'t open this page'; $('m-done-text').textContent = ERRORS[e.code] || 'Try again in a minute, or message us on WhatsApp.'; return show('done'); }
  if (!info.paid) { $('m-done-title').textContent = 'We\'re still waiting for your payment'; $('m-done-text').textContent = 'If you paid, reload this page in a minute. We also email you the link as soon as it\'s in.'; return show('done'); }
  try { if (!localStorage.getItem('3dp-' + info.ref)) { localStorage.setItem('3dp-' + info.ref, '1'); track('purchase', { transaction_id: info.ref, value: 9, currency: 'EUR' }); } } catch (e) {}
  last(token);
  if (info.job) return follow();
  if (!info.versions && !info.failed && !info.refunded && (photo || $('m-text').value.trim()) && (!photo || $('m-permission').checked)) return begin();   // straight from payment
  settle();
})();
