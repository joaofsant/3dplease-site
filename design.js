/* 3dplease.ie/design: say what you need -> free check -> pay €9 -> Claude lists shapes -> this page builds and measures the solid -> change, download or print.
   The server (Google Apps Script) decides what matters: paid, versions left, refunds. Nothing written by the model is run as code. */
const ENDPOINT = 'https://script.google.com/macros/s/AKfycbxMTmu3eYh9BVQUOo9MqPTJpYavXq7SxaBuFK5J_ypkEdDww0NaCoXY2jqTpaybYL5hjA/exec';
const $ = (i) => document.getElementById('d-' + i), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const track = (n, p) => { try { gtag('event', n, p || {}); } catch (e) {} };
const params = new URLSearchParams(location.search), token = /^[a-f0-9]{32}$/.test(params.get('m') || '') ? params.get('m') : '';
const ERR = {
  empty: 'Tell us a little more about what you need.', photo: 'We couldn’t use that photo. Try a JPG or PNG.',
  busy: 'We can’t start new parts right now. Nothing was charged for this try. Please try again later.', 'not ready': 'Card payment isn’t available right now. Please try again later.',
  used: 'You’ve used all your versions.', 'not found': 'We couldn’t find this page. Check the link in your email, or message us on WhatsApp.', refunded: 'This order was refunded.', refused: 'We can’t make this one.'
};
const say = (id, e) => { const m = !e ? '' : typeof e === 'string' ? e : ERR[e.code] || 'Something went wrong. Try again in a minute, or message us on WhatsApp.'; $(id).textContent = m; $(id).hidden = !m; };
async function call(body) {
  const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }), d = await r.json();
  if (!d.ok) { const e = new Error(d.error); e.code = d.error; throw e; } return d;
}
const db = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('3dplease', 1); o.onupgradeneeded = () => o.result.createObjectStore('kv'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => { ok(q.result); o.result.close(); }; t.onerror = t.onabort = () => { no(t.error); o.result.close(); }; }; });
const put = (k, v) => db('readwrite', (s) => s.put(v, k)), get = (k) => db('readonly', (s) => s.get(k)).catch(() => undefined);

/* ---------- before paying ---------- */
let photo = '';
const lock = (b, on, text) => { b.disabled = on; if (text) b.textContent = text; };
const setPhoto = (p) => { photo = p || ''; $('thumb').hidden = !photo; if (photo) $('thumb').src = photo; $('pict').textContent = photo ? 'Change photo' : 'Add a photo'; $('ans').hidden = true; };
$('pic').onchange = async () => {
  const f = $('pic').files[0]; $('pic').value = ''; if (!f) return; say('e1');
  const u = URL.createObjectURL(f), im = new Image(); im.src = u;
  try { await im.decode(); const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); setPhoto(c.toDataURL('image/jpeg', 0.86)); }   // smaller, and without location data
  catch (e) { say('e1', { code: 'photo' }); } URL.revokeObjectURL(u);
};
$('t').oninput = () => { $('ans').hidden = true; lock($('go'), false, 'Can you make it?'); };
$('f').onsubmit = async (e) => {
  e.preventDefault(); const text = $('t').value.trim(); say('e1'); if ($('go').disabled) return; if (text.length < 8) { say('e1', { code: 'empty' }); $('t').focus(); return; }
  lock($('go'), true, 'Reading it…');
  try {
    const r = await call({ action: 'ideaCheck', text, photo, website: $('web').value }); track('idea_check', { result: r.status });
    if ($('t').value.trim() !== text) return;
    $('msg').textContent = r.message; $('qs').hidden = !r.questions.length; $('qs').replaceChildren(...r.questions.map((q) => Object.assign(document.createElement('li'), { textContent: q })));
    if (r.status === 'ask') $('qs').append(Object.assign(document.createElement('li'), { textContent: 'Add the answers to your text above and ask again.', style: 'list-style:none;margin-left:-20px;font-weight:400' }));
    $('buy').hidden = r.status !== 'ok'; $('photo').hidden = r.status !== 'sculpt'; $('ans').hidden = false; $('ans').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } catch (x) { say('e1', x); }
  lock($('go'), false, 'Can you make it?');
};
$('pay').onclick = async () => {
  say('e1'); if (!$('ok').checked) { say('e1', 'Tick the box above the button first.'); $('ok').focus(); return; }
  lock($('pay'), true, 'Opening the payment page…');
  try { await put('idea-draft', { text: $('t').value.trim(), photo, at: Date.now() }).catch(() => {}); const d = await call({ action: 'ideaCreate', startNow: true, text: $('t').value.trim(), website: $('web').value }); track('begin_checkout', { value: 9, currency: 'EUR' }); location.assign(d.url); }
  catch (x) { say('e1', x); lock($('pay'), false, 'Design it · €9'); }
};
document.querySelectorAll('[data-ex]').forEach((b) => { b.onclick = () => { if (token) { location.assign('/design'); return; } $('t').value = b.dataset.ex; $('t').oninput(); $('t').focus({ preventScroll: true }); $('first').scrollIntoView({ block: 'center', behavior: 'smooth' }); }; });

/* ---------- after paying: 3D and measuring, loaded only here ---------- */
let V = null, engine = null, toSTL = null, view = null, parts = [], cur = -1;
async function load() {
  const [T, O, M, E, font] = await Promise.all([import('three'), import('three/addons/controls/OrbitControls.js'), import('/part-solid.js'), import('/part-engine.js'), fetch('/part-font.json').then((r) => r.json()).catch(() => null)]);
  const w = await M.default({ locateFile: () => '/part.wasm' }); w.setup(); engine = E.makeEngine(w, font); toSTL = E.toSTL;
  const cv = $('cv'), r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }), s = new T.Scene(), c = new T.PerspectiveCamera(28, 1, 1, 6000), o = new O.OrbitControls(c, cv);
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); s.add(new T.HemisphereLight(0xffffff, 0xb9b9c2, 2.3)); const a = new T.DirectionalLight(0xffffff, 3.1); a.position.set(-1.2, 2.2, 1.6); s.add(a); const b = new T.DirectionalLight(0xffffff, 1.1); b.position.set(2, 0.6, -1); s.add(b);
  o.enableZoom = o.enablePan = false; o.enableDamping = true; o.autoRotateSpeed = 1.1; o.autoRotate = !matchMedia('(prefers-reduced-motion:reduce)').matches; o.addEventListener('start', () => { o.autoRotate = false; });
  let g = null, R = 1; const aim = () => { const d = R / Math.sin(14 * Math.PI / 180) / Math.min(1, c.aspect); c.position.normalize().multiplyScalar(d); c.near = d / 50; c.far = d * 6; c.updateProjectionMatrix(); };
  const fit = () => { const x = $('view').clientWidth, y = $('view').clientHeight; if (!x) return; r.setSize(x, y, false); c.aspect = x / y; aim(); }; c.position.set(-0.62, 0.52, 0.8); new ResizeObserver(fit).observe($('view')); fit();
  r.setAnimationLoop(() => { o.update(); r.render(s, c); });
  V = { put(tri) {
    if (g) { s.remove(g); g.traverse((x) => { x.geometry?.dispose(); x.material?.dispose(); }); g = null; } if (!tri) return;
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(tri.slice(), 3)); q.rotateX(-Math.PI / 2); q.computeBoundingBox(); const m = q.boundingBox.getCenter(new T.Vector3()); q.translate(-m.x, -m.y, -m.z); q.computeVertexNormals(); R = q.boundingBox.getSize(new T.Vector3()).length() / 2;
    g = new T.Group(); g.add(new T.Mesh(q, new T.MeshStandardMaterial({ color: 0x2f2f34, roughness: 0.62 })), new T.LineSegments(new T.EdgesGeometry(q, 28), new T.LineBasicMaterial({ color: 0x8d8d96 }))); s.add(g); c.position.set(-0.62, 0.52, 0.8); aim();
  } };
}
const busy = (t) => { $('busy').hidden = !t; if (t) $('step').textContent = t; $('go2').disabled = !!t; };
const mm = (v) => String(+v.toFixed(1)) + ' mm';
const el = (t, x) => Object.assign(document.createElement(t), { textContent: x });
function show(a, r) {
  $('says').hidden = false; $('title').textContent = a.title || { ask: 'One thing first', sculpt: 'This one starts from a picture', no: 'We can’t make this one' }[a.status] || 'Your part'; $('m').textContent = a.message || '';
  const qs = a.status === 'ask' ? a.questions || [] : []; $('ask').hidden = !qs.length; $('ask').replaceChildren(...qs.map((q) => el('li', q)));
  $('checks').replaceChildren(...(r ? r.checks : []).map((c) => { const d = document.createElement('div'); d.append(el('dt', c.label), el('dd', '✓ ' + mm(c.got))); if (c.say) d.append(el('small', c.say)); return d; }));
  const line = (k, x) => { const p = document.createElement('p'); p.append(el('b', k + ' '), x); return p; };
  $('more').hidden = !r; if (r) $('more').replaceChildren(line('Best in ' + a.material + '.', a.why || ''), ...((a.assumed || []).length ? [line('We chose:', a.assumed.join('. ').replace(/\.?$/, '.'))] : []), ...(r.pieces.length > 1 ? [line(r.pieces.length + ' separate pieces.', 'They’re shown side by side.')] : []));
  $('act').hidden = !r; $('size').textContent = r ? r.size.map((x) => x.toFixed(0)).join(' × ') + ' mm' : ''; if (r) V.put(r.tri);
}
function tabs() {
  $('vers').hidden = parts.length < 2; $('vers').replaceChildren(...parts.map((p, i) => { const b = el('button', String(i + 1)); b.type = 'button'; b.setAttribute('aria-pressed', String(i === cur)); b.setAttribute('aria-label', 'Version ' + (i + 1)); b.onclick = () => { cur = i; show(p.a, p.r); tabs(); }; return b; }));
  const asked = view.answers.length && view.answers.at(-1).a.status === 'ask', n = view.left; $('f2').hidden = n < 1 || view.refunded;
  $('left').textContent = n === 1 ? '1 version left' : n + ' versions left'; $('go2').textContent = asked ? 'Answer' : parts.length ? 'Change it' : 'Design it';
  $('t2').placeholder = asked ? 'Type your answer here' : parts.length ? 'Want to change something? Make it taller, move the holes…' : 'Say what it’s for and the measurements that matter.';
}
// What the server knows -> what is on screen. Carries on from wherever it stopped, on any device.
async function follow() {
  for (;;) {
    if (view.refunded) { busy(); parts = []; const a = view.answers.at(-1)?.a; show({ ...(a && a.status !== 'ok' ? a : { status: 'no', title: 'We couldn’t make this one' }), questions: [] }); $('m').textContent = ((a && a.status !== 'ok' && a.message) || 'It didn’t pass our checks.') + ' Your €9 is on its way back to your card.'; tabs(); return; }
    if (view.working) { busy('Designing your part. It takes about a minute.'); await wait(4000); view = await call({ action: 'ideaStatus', token }); continue; }
    parts = view.versions.map((n) => { const a = view.answers[n].a; try { return { a, r: engine.build(a) }; } catch (e) { return null; } }).filter(Boolean);
    const n = view.answers.length - 1, last = view.answers[n];
    if (last && last.a.status === 'ok' && !view.versions.includes(n)) {
      let r = null, problems; busy('Measuring it'); await wait(30); try { r = engine.build(last.a); problems = r.problems; } catch (e) { problems = [e.message]; }
      if (!problems.length) { const b = new Uint8Array(toSTL(r.tri)); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); view = await call({ action: 'ideaKeep', token, stl: btoa(t) }); track('idea_made', { version: view.versions.length }); continue; }
      if (view.fixesLeft > 0) { busy('One measurement was off. Fixing it.'); view = await call({ action: 'ideaFix', token, problems }); continue; }
      view = await call({ action: 'ideaFail', token }); if (view.refunded) continue; busy(); if (parts.length) { cur = parts.length - 1; show(parts[cur].a, parts[cur].r); } tabs(); say('e2', 'That one didn’t pass our checks, so it didn’t use up a version. Say it another way and try again.'); return;
    }
    busy(); cur = parts.length - 1; if (last && last.a.status !== 'ok') show(last.a, null); else if (parts.length) show(parts[cur].a, parts[cur].r); tabs(); return;
  }
}
async function ask(text, pic) {
  say('e2'); busy(parts.length ? 'Changing it. It takes about a minute.' : 'Designing your part. It takes about a minute.');
  try { view = await call({ action: 'ideaAsk', token, text, photo: pic || '' }); $('t2').value = ''; }
  catch (e) { if (!e.code || e.code === 'working') { await wait(3000); view = await call({ action: 'ideaStatus', token }); if (!view.working && !view.answers.length) throw e; } else throw e; }   // the phone dropped the line: the server carries on
  await follow();
}
const guard = async (fn) => { try { await fn(); } catch (e) { busy(); say('e2', e); if (view) tabs(); } };
$('f2').onsubmit = (e) => { e.preventDefault(); const t = $('t2').value.trim(); if ($('go2').disabled) return; if (t.length < 2) { $('t2').focus(); return; } guard(() => ask(t)); };
const fileName = (p) => ((p.a.title || 'part').replace(/[^\p{L}\d -]/gu, '').trim().slice(0, 40) || 'part');
$('stl').onclick = () => { const p = parts[cur], a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toSTL(p.r.tri)], { type: 'model/stl' })); a.download = fileName(p) + '.stl'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); track('model_download', { from: 'idea' }); };
$('print').onclick = async () => {
  const p = parts[cur], n = fileName(p), files = p.r.pieces.map((t, i) => ({ name: n + (p.r.pieces.length > 1 ? ' ' + (i + 1) : '') + '.stl', buf: toSTL(t) }));
  try { await put('print', { ...(files.length > 1 ? { files } : files[0]), material: p.a.material, at: Date.now() }); track('model_print', { from: 'idea' }); location.assign('/?model=1#order'); } catch (e) { say('e2', 'This browser can’t pass the file on. Download it, then add it on the home page.'); }
};

if (token) {
  document.querySelector('.start3').addEventListener('click', (e) => { if (e.target.closest('[aria-current]')) e.preventDefault(); });   // the black key is this page: don't lose the paid part
  $('first').hidden = true; $('part').hidden = false; $('ex').hidden = true; $('h').textContent = 'Your part.'; $('p').textContent = 'Turn it, check the numbers, change it. Print it when it’s right.'; busy('Opening your part');
  guard(async () => {
    const [, first] = await Promise.all([load(), call({ action: 'ideaStatus', token })]); view = first;
    for (let i = 0; !view.paid && i < 8; i++) { busy('Checking your payment'); await wait(2500); view = await call({ action: 'ideaStatus', token }); }
    if (!view.paid) { const e = new Error(); busy(); say('e2', 'Your payment hasn’t arrived yet. Refresh this page in a minute.'); return; }
    if (!view.answers.length && !view.working && !view.refunded) { const d = await get('idea-draft'), mine = d && d.text && Date.now() - d.at < 864e5; if (view.draft || mine) return ask(view.draft || d.text, mine ? d.photo : ''); }
    await follow();
  });
} else {
  const EX = {"feet": "Feet for a garden chair. The legs are round metal tube, 25 mm outside. I need 4.", "pole": "Bracket to hold a 32 mm curtain pole. Screws to the wall, the middle of the pole should sit 80 mm out from the wall.", "knob": "Knob for an old radio. The shaft is 6 mm with a flat side, 4.5 mm across the flat. About 25 mm wide and 15 high.", "handle": "Handle for a kitchen cupboard, screw holes 96 mm apart, M4 screws from behind.", "headphones": "Hook for my headphones under the desk, two screws. The headband is 40 mm wide.", "router": "Wall holder for my router, 230 x 145 x 35 mm. It slides in from the top, with space for cables at the bottom."}, ex = params.get('ex');   // an example tapped on the home page
  if (Object.prototype.hasOwnProperty.call(EX, ex)) $('t').value = EX[ex];
  if (params.get('cancelled')) say('e1', 'You weren’t charged. Your idea is still here.');
  get('idea-draft').then((d) => { if (params.get('cancelled') && d && !$('t').value) { $('t').value = d.text; if (d.photo) setPhoto(d.photo); } });
}
