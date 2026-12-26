/* /design, the same file on every 3D Please site: say what you need -> free check, with a few optional questions -> pay €9 -> Claude lists shapes ->
   this page builds and measures the solid -> change, download or print. The words are in window.L, in each site's design.html.
   The server (Google Apps Script) decides what matters: paid, versions left, refunds. Nothing written by the model is run as code. */
import * as pack from '/pack.js';
const ENDPOINT = 'https://script.google.com/macros/s/AKfycbxMTmu3eYh9BVQUOo9MqPTJpYavXq7SxaBuFK5J_ypkEdDww0NaCoXY2jqTpaybYL5hjA/exec';
const L = window.L, CLAY = 0xd8794f;                 // brick: the shape reads best in it. The customer picks the real colour with the print.
const $ = (i) => document.getElementById('d-' + i), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const track = (n, p) => { try { gtag('event', n, p || {}); } catch (e) {} };
const params = new URLSearchParams(location.search), token = /^[a-f0-9]{32}$/.test(params.get('m') || '') ? params.get('m') : '';
const say = (id, e) => { const m = !e ? '' : typeof e === 'string' ? e : L.err[e.code] || L.wrong; $(id).textContent = m; $(id).hidden = !m; };
async function call(body) {
  const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ site: L.site, v: 2, ...body }) }), d = await r.json();
  if (!d.ok) { const e = new Error(d.error); e.code = d.error; throw e; } return d;
}
const db = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('3dplease', 1); o.onupgradeneeded = () => o.result.createObjectStore('kv'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => { ok(q.result); o.result.close(); }; t.onerror = t.onabort = () => { no(t.error); o.result.close(); }; }; });
const put = (k, v) => db('readwrite', (s) => s.put(v, k)), get = (k) => db('readonly', (s) => s.get(k)).catch(() => undefined);
const el = (t, x, c) => { const e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; return e; };

/* ---------- our questions: numbered, each with its own space for an answer; none is compulsory ---------- */
const norm = (q) => (typeof q === 'string' ? { q, help: '', options: [] } : { q: q.q || '', help: q.help || '', options: q.options || [] });
function questions(list, qs, answers, changed) {
  list.replaceChildren(...qs.map((x, i) => {
    const li = el('li'), q = el('label', x.q), inp = el('input'); inp.id = q.htmlFor = list.id + '-' + i; inp.type = 'text'; inp.maxLength = 180; inp.autocomplete = 'off'; inp.placeholder = L.blank; inp.value = answers[i] || '';
    const paint = () => li.querySelectorAll('.opt button').forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === inp.value)));
    li.append(q); if (x.help) li.append(el('small', x.help));
    if (x.options.length) { const o = el('div', '', 'opt'); o.append(...x.options.map((t) => { const b = el('button', t); b.type = 'button'; b.onclick = () => { inp.value = inp.value === t ? '' : t; answers[i] = inp.value; paint(); changed(); }; return b; })); li.append(o); }
    inp.oninput = () => { answers[i] = inp.value; paint(); changed(); }; li.append(inp); paint(); return li;
  }));
}

/* ---------- before paying ---------- */
const EMPTY = () => ({ text: '', intro: '', qs: [], ans: [], out: null, stale: false });
let photo = '', now = EMPTY();
const lock = (b, on, text) => { b.disabled = on; if (text) b.textContent = text; };
const setPhoto = (p) => { photo = p || ''; $('thumb').hidden = !photo; if (photo) $('thumb').src = photo; $('pict').textContent = photo ? L.change : L.add; };
const keep = () => { try { sessionStorage.setItem('idea-now', JSON.stringify({ ...now, text: $('t').value })); } catch (e) {} };
function paint() {                                   // stays on screen while the customer types, answers or changes their mind
  const o = now.out; $('ans').hidden = !now.qs.length && !o; $('ask1').hidden = !now.qs.length; $('intro').textContent = now.intro; $('out').hidden = !o;
  if (o) {
    $('msg').textContent = o.message; $('assume').hidden = !o.assume.length; $('assume').replaceChildren(...o.assume.map((x) => el('li', x)));
    $('buy').hidden = o.status !== 'ok' || now.stale; $('photo').hidden = o.status !== 'sculpt'; $('stale').hidden = !now.stale;
  }
  $('send').hidden = !!o && !now.stale; $('send').textContent = o ? L.again : L.send; $('re').hidden = !(o && now.stale && !now.qs.length);
}
const edited = () => { if (now.out) now.stale = true; paint(); keep(); };
$('t').oninput = edited;
$('pic').onchange = async () => {
  const f = $('pic').files[0]; $('pic').value = ''; if (!f) return; say('e1');
  const u = URL.createObjectURL(f), im = new Image(); im.src = u;
  try { await im.decode(); const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); setPhoto(c.toDataURL('image/jpeg', 0.86)); edited(); }   // smaller, and without location data
  catch (e) { say('e1', { code: 'photo' }); } URL.revokeObjectURL(u);
};
const given = () => now.qs.map((q, i) => ({ q: q.q, a: (now.ans[i] || '').trim() }));
async function check(answered) {
  const text = $('t').value.trim(); say('e1'); if ($('go').disabled) return; if (text.length < 8) { say('e1', { code: 'empty' }); $('t').focus(); return; }
  const b = answered ? $('send') : $('go'), was = b.textContent; [$('go'), $('send'), $('re')].forEach((x) => lock(x, true)); b.textContent = L.reading;
  try {
    const r = await call({ action: 'ideaCheck', text, photo, website: $('web').value, answers: answered ? given() : [] }); track('idea_check', { result: r.status, answered: !!answered });
    if (r.status === 'ask') { now.qs = r.questions.map(norm); now.ans = now.qs.map(() => ''); now.out = null; now.intro = r.message; questions($('qs'), now.qs, now.ans, edited); }
    else { if (!answered) { now.qs = []; now.ans = []; } now.out = { status: r.status, message: r.message, assume: r.assume || [] }; }
    now.stale = false; b.textContent = was; paint(); keep(); (now.out ? $('out') : $('ask1')).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } catch (x) { b.textContent = was; say('e1', x); }
  [$('go'), $('send'), $('re')].forEach((x) => lock(x, false));
}
$('f').onsubmit = (e) => { e.preventDefault(); check(now.ans.some((x) => (x || '').trim())); };   // answers already given are never thrown away
$('send').onclick = () => check(true); $('re').onclick = () => check(false);
function clear() { now = EMPTY(); $('t').value = ''; setPhoto(''); say('e1'); paint(); keep(); }
$('clear').onclick = () => { clear(); $('t').focus(); };
$('pay').onclick = async () => {
  say('e1'); if (!$('ok').checked) { say('e1', L.tick); $('ok').focus(); return; }
  lock($('pay'), true, spare ? L.opening : L.paying); keep();
  try { const text = $('t').value.trim(); await put('idea-draft', { text, photo, answers: given(), at: Date.now() }).catch(() => {}); if (spare) { location.assign('/design?m=' + pack.last() + '&new=idea&go=1'); return; } const d = await call({ action: 'ideaCreate', startNow: true, text, answers: given(), website: $('web').value }); track('begin_checkout', { value: 9, currency: 'EUR' }); location.assign(d.url); }
  catch (x) { say('e1', x); lock($('pay'), false, payText); }
};
const spare = token ? 0 : pack.lastLeft(), payText = spare ? L.design + ' · ' + pack.leftText(spare) : L.pay;
if (spare) { $('chk').hidden = $('small').hidden = true; $('ok').checked = true; $('pay').textContent = payText; }
addEventListener('pageshow', () => lock($('pay'), false, payText));
document.querySelectorAll('[data-ex]').forEach((b) => { b.onclick = () => { clear(); $('t').value = b.dataset.ex; keep(); $('t').focus({ preventScroll: true }); $('first').scrollIntoView({ block: 'center', behavior: 'smooth' }); }; });

/* ---------- after paying: 3D and measuring, loaded only here ---------- */
let V = null, engine = null, toSTL = null, view = null, parts = [], cur = -1, asked = [], replies = [], inPlace = false, fresh = false;   // fresh: the next thing they write starts another part
async function load() {
  const [T, O, M, E, font] = await Promise.all([import('three'), import('three/addons/controls/OrbitControls.js'), import('/part-solid.js'), import('/part-engine.js?v=2'), fetch('/part-font.json').then((r) => r.json()).catch(() => null)]);
  const w = await M.default({ locateFile: () => '/part.wasm' }); w.setup(); engine = E.makeEngine(w, font); toSTL = E.toSTL;
  const cv = $('cv'), r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }), s = new T.Scene(), c = new T.PerspectiveCamera(28, 1, 1, 6000), o = new O.OrbitControls(c, cv);
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); s.add(new T.HemisphereLight(0xffffff, 0x9999a5, 1.6)); const a = new T.DirectionalLight(0xffffff, 2.6); a.position.set(-1.2, 2.2, 1.6); s.add(a); const b = new T.DirectionalLight(0xffffff, 0.8); b.position.set(2, 0.6, -1); s.add(b);
  o.enableZoom = o.enablePan = false; o.enableDamping = true; o.autoRotateSpeed = 1.1; o.autoRotate = !matchMedia('(prefers-reduced-motion:reduce)').matches; o.addEventListener('start', () => { o.autoRotate = false; });
  let g = null, R = 1, zoom = null; const aim = () => { const d = R / Math.sin(14 * Math.PI / 180) / Math.min(1, c.aspect); c.position.normalize().multiplyScalar(d); c.near = d / 50; c.far = d * 6; c.updateProjectionMatrix(); };
  const fit = () => { const x = $('view').clientWidth, y = $('view').clientHeight; if (!x) return; r.setSize(x, y, false); c.aspect = x / y; aim(); }; c.position.set(-0.62, 0.52, 0.8); new ResizeObserver(fit).observe($('view')); fit();
  r.setAnimationLoop(() => {
    if (zoom) { const x = Math.min(1, Math.max(0, (performance.now() - zoom.t) / 1500)), e = x * x * (3 - 2 * x); R = zoom.a + (zoom.b - zoom.a) * e; g.position.copy(zoom.m).lerp(zoom.n, e).negate(); aim(); if (x === 1) zoom = null; }
    o.update(); r.render(s, c);
  });
  // scene: the part where it is used, with see-through grey shapes for what it touches. Otherwise the part alone, the way it prints.
  V = { put(tri, scene, turn = true) {
    zoom = null;
    if (g) { s.remove(g); g.traverse((x) => { x.geometry?.dispose(); x.material?.dispose(); }); g = null; } if (!tri) return;
    const geo = (a) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(a.slice(), 3)); q.rotateX(-Math.PI / 2); q.computeVertexNormals(); q.computeBoundingBox(); return q; };
    const q = geo(scene ? scene.tri : tri), size = (b) => b.getSize(new T.Vector3()).length() / 2, all = q.boundingBox.clone(); g = new T.Group();
    g.add(new T.Mesh(q, new T.MeshStandardMaterial({ color: CLAY, roughness: 0.7 })), new T.LineSegments(new T.EdgesGeometry(q, 28), new T.LineBasicMaterial({ color: 0x5a3322 })));
    if (scene) scene.things.forEach((x, i) => {
      const k = geo(x.tri), m = new T.Mesh(k, new T.MeshStandardMaterial({ color: 0x8d97a8, roughness: 0.9, transparent: true, opacity: 0.3, depthWrite: false })); m.renderOrder = 1 + i; all.union(k.boundingBox);
      const l = new T.LineSegments(new T.EdgesGeometry(k, 28), new T.LineBasicMaterial({ color: 0x5d6675, transparent: true, opacity: 0.55 })); g.add(m, l);
    });
    const own = size(q.boundingBox), mid = q.boundingBox.getCenter(new T.Vector3()); R = own;
    if (scene) { R = Math.min(size(all), own * 3.1) * 1.08; mid.lerp(all.getCenter(new T.Vector3()), R < size(all) ? 0.25 : 1); }   // something big around it must not make the part tiny
    const wide = size(all) * 1.08;                    // the whole thing first, then closer to the part
    if (scene && wide > R * 1.2 && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const m = all.getCenter(new T.Vector3()); zoom = { t: performance.now() + 700, a: wide, b: R, m, n: mid.clone() }; R = wide; mid.copy(m); }
    g.position.copy(mid).negate(); s.add(g); if (turn) c.position.set(-0.62, 0.52, 0.8); aim();
  } };
}
const busy = (t) => { $('busy').hidden = !t; if (t) $('step').textContent = t; $('go2').disabled = !!t; };
const mm = (v) => String(+v.toFixed(1)).replace('.', L.dot) + ' mm';
function show(a, r) {
  $('says').hidden = false; $('title').textContent = a.title || { ask: L.ask1, sculpt: L.sculpt, no: L.no }[a.status] || L.part; $('m').textContent = a.message || '';
  asked = a.status === 'ask' ? (a.questions || []).map(norm) : []; replies = asked.map(() => ''); $('ask').hidden = !asked.length; questions($('ask'), asked, replies, () => {});
  $('checks').replaceChildren(...(r ? r.checks : []).map((c) => { const d = el('div'); d.append(el('dt', c.label), el('dd', '✓ ' + mm(c.got))); if (c.say) d.append(el('small', c.say)); return d; }));
  const line = (k, x) => { const p = el('p'); p.append(el('b', k + ' '), x); return p; };
  $('more').hidden = !r; if (r) $('more').replaceChildren(line(L.best + ' ' + a.material + '.', a.why || ''), ...((a.assumed || []).length ? [line(L.chose, a.assumed.join('. ').replace(/\.?$/, '.'))] : []), ...(r.pieces.length > 1 ? [line(L.pieces.replace('#', r.pieces.length), L.side)] : []));
  $('act').hidden = !r; $('size').textContent = r ? r.size.map((x) => x.toFixed(0)).join(' × ') + ' mm' : ''; if (r) look(true);
}
// Two ways to look at the same part: alone, or where it goes.
function look(turn) {
  const p = parts[cur], s = p && p.s, on = !!s && inPlace; $('mode').hidden = !s; $('around').hidden = !on; $('size').hidden = on;
  $('m0').setAttribute('aria-pressed', String(!on)); $('m1').setAttribute('aria-pressed', String(on));
  if (on) $('around').textContent = L.around.replace('#', s.things.map((x) => x.name).filter(Boolean).join(', ')); if (p) V.put(p.r.tri, on ? s : null, turn);
}
$('m0').onclick = () => { if (inPlace) { inPlace = false; look(true); } };
$('m1').onclick = () => { if (!inPlace) { inPlace = true; look(true); track('idea_in_place'); } };
function tabs() {
  const on = view.paid && !view.refunded; if (view.refunded) pack.forget(token); $('count').hidden = $('vers').hidden = !on; if (on) { pack.counter($('count'), view.left, view.total); pack.remember(token, view.left); pack.topKeys(token, view.left); pack.versions($('vers'), { token, left: view.left, total: view.total, list: view.list, current: parts[cur]?.no, here: ['idea'], open, get: download, fresh: another }); }
  const n = view.left; $('f2').hidden = n < 1 || view.refunded; $('left').textContent = pack.leftText(n, view.total);
  const one = cur >= 0 && !fresh; $('go2').textContent = asked.length ? L.send : one ? L.edit : L.design; $('t2').placeholder = asked.length ? L.phExtra : one ? L.phEdit : L.phNew;
}
// Open or download any version of this page's kind. The pack counts photos and drawings too, so versions go by their number in the pack.
const HEAD = [$('h').textContent, $('p').textContent], seen = () => { $('view').hidden = $('tint').hidden = false; $('h').textContent = L.yours; $('p').textContent = L.lead; };
const indexOf = (no) => parts.findIndex((p) => p.no === no);
function open(no) { const i = indexOf(no); if (i < 0 || $('busy').hidden === false) return; say('e2'); fresh = false; seen(); cur = i; show(parts[i].a, parts[i].r); tabs(); $('view').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
function save(buf, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'model/stl' })); a.download = name + '.stl'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); track('model_download', { from: 'idea' }); }
async function download(no) {                         // from this page when it can, otherwise the copy we keep
  say('e2'); const p = parts[indexOf(no)], v = view.list[no - 1]; if (p) return save(toSTL(p.r.tri), fileName(p));
  try { save(Uint8Array.from(atob((await call({ action: 'file', token, n: no })).stl), (c) => c.charCodeAt(0)), v.name || L.file + ' ' + no); } catch (e) { say('e2', e); }
}
// Another part with the same pack.
function another() { if ($('busy').hidden === false) return; say('e2'); fresh = true; cur = -1; asked = []; replies = []; $('says').hidden = true; $('view').hidden = $('tint').hidden = $('around').hidden = true; [$('h').textContent, $('p').textContent] = HEAD; $('t2').value = ''; tabs(); $('t2').focus(); $('f2').scrollIntoView({ block: 'center', behavior: 'smooth' }); }

// What the server knows -> what is on screen. Carries on from wherever it stopped, on any device.
async function follow() {
  for (;;) {
    if (view.refunded) { busy(); parts = []; const a = view.answers.at(-1)?.a, own = a && a.status !== 'ok'; show({ ...(own ? a : { status: 'no', title: L.cant }), questions: [] }); $('m').textContent = ((own && a.message) || L.failed) + ' ' + L.back; tabs(); return; }
    if (view.working) { busy(L.busy); await wait(4000); view = await call({ action: 'ideaStatus', token }); continue; }
    const nos = view.list.map((x, i) => (x.kind === 'idea' ? i + 1 : 0)).filter(Boolean);
    parts = view.versions.map((n, j) => { const a = view.answers[n].a; try { const r = engine.build(a); let s = null; try { s = engine.place(a); } catch (e) {} return { a, r, no: nos[j], s: s && s.things.length ? s : null }; } catch (e) { return null; } }).filter(Boolean);
    const n = view.answers.length - 1, last = view.answers[n];
    if (last && last.a.status === 'ok' && !view.versions.includes(n)) {
      let r = null, problems; busy(L.measuring); await wait(30); try { r = engine.build(last.a); problems = r.problems; } catch (e) { problems = [e.message]; }
      if (!problems.length) { const b = new Uint8Array(toSTL(r.tri)); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); view = await call({ action: 'ideaKeep', token, stl: btoa(t) }); track('idea_made', { version: view.versions.length }); continue; }
      if (view.fixesLeft > 0) { busy(L.fixing); view = await call({ action: 'ideaFix', token, problems }); continue; }
      view = await call({ action: 'ideaFail', token }); if (view.refunded) continue; busy(); if (parts.length) { cur = parts.length - 1; show(parts[cur].a, parts[cur].r); } tabs(); say('e2', L.miss); return;
    }
    busy(); cur = parts.length - 1; if (wanted) { const i = indexOf(wanted); wanted = 0; if (i >= 0) { cur = i; show(parts[i].a, parts[i].r); tabs(); return; } } if (last && last.a.status !== 'ok') show(last.a, null); else if (parts.length) show(parts[cur].a, parts[cur].r); tabs(); return;
  }
}
let wanted = Number(params.get('v')) || 0;
async function ask(text, pic, answers) {
  const from = fresh || asked.length || cur < 0 ? undefined : parts[cur].no, was = fresh; say('e2'); seen(); busy(from ? L.changing : L.busy); if (fresh) V.put(null);
  try { view = await call({ action: 'ideaAsk', token, text, photo: pic || '', answers: answers && answers.length ? answers : undefined, fresh: was || undefined, from }); $('t2').value = ''; fresh = false; }
  catch (e) { if (!e.code || e.code === 'working') { await wait(3000); view = await call({ action: 'ideaStatus', token }); if (!view.working && !view.answers.length) throw e; fresh = false; } else throw e; }   // the phone dropped the line: the server carries on
  await follow();
}
const guard = async (fn) => { try { await fn(); } catch (e) { busy(); say('e2', e); if (view) tabs(); } };
$('f2').onsubmit = (e) => {
  e.preventDefault(); let t = $('t2').value.trim(); if ($('go2').disabled) return;
  if (asked.length) t = 'Answers to your questions:\n' + asked.map((q, i) => (i + 1) + '. ' + q.q + '\n   ' + ((replies[i] || '').trim() || '(left blank: I don\'t know, choose something sensible)')).join('\n') + (t ? '\n' + t : '');
  if (t.length < 2) { $('t2').focus(); return; } guard(() => ask(t));
};
const fileName = (p) => ((p.a.title || L.file).replace(/[^\p{L}\d -]/gu, '').trim().slice(0, 40) || L.file);
$('stl').onclick = () => download(parts[cur].no);
$('print').onclick = async () => {
  const p = parts[cur], n = fileName(p), files = p.r.pieces.map((t, i) => ({ name: n + (p.r.pieces.length > 1 ? ' ' + (i + 1) : '') + '.stl', buf: toSTL(t) }));
  try { await put('print', { ...(files.length > 1 ? { files } : files[0]), material: p.a.material, at: Date.now() }); track('model_print', { from: 'idea' }); location.assign('/?model=1#order'); } catch (e) { say('e2', L.pass); }
};

if (token) {
  document.querySelector('.start3').addEventListener('click', (e) => { if (e.target.closest('[aria-current]')) e.preventDefault(); });   // the black key is this page: don't lose the paid part
  $('first').hidden = true; $('part').hidden = false; $('ex').hidden = true; $('h').textContent = L.yours; $('p').textContent = L.lead; busy(L.opening);
  guard(async () => {
    const [, first] = await Promise.all([load(), call({ action: 'ideaStatus', token })]); view = first;
    for (let i = 0; !view.paid && i < 8; i++) { busy(L.payment); await wait(2500); view = await call({ action: 'ideaStatus', token }); }
    if (!view.paid) { busy(); say('e2', L.late); return; }
    const more = params.get('new') === 'idea' && view.left > 0 && !view.refunded && !view.working, go = params.get('go') === '1';
    if (more) {                                       // another part in the same pack
      try { history.replaceState(null, '', '/design?m=' + token); } catch (e) {}   // a reload must not use another version
      const d = go && await get('idea-draft'); wanted = 0; await follow(); fresh = true; cur = -1; tabs();
      if (d && d.text && Date.now() - d.at < 36e5) return ask(d.text, d.photo, d.answers); busy(); return another();
    }
    if (!view.answers.length && !view.working && !view.refunded && !view.list.length) { const d = await get('idea-draft'), mine = d && d.text && Date.now() - d.at < 864e5; if (view.draft || mine) return ask(view.draft || d.text, mine ? d.photo : ''); }
    await follow(); const n = Number(params.get('v')); if (params.get('get') && indexOf(n) >= 0) download(n);
  });
} else {
  // an example tapped on the home page, or what was here before going to the payment page or another tab
  const ex = params.get('ex'), b = ex && document.querySelector('[data-k="' + ex.replace(/\W/g, '') + '"]'); let was = null; try { was = JSON.parse(sessionStorage.getItem('idea-now')); } catch (e) {}
  if (b) $('t').value = b.dataset.ex;
  else if (was && was.text) {
    now = { ...EMPTY(), ...was }; $('t').value = was.text; if (now.qs.length) questions($('qs'), now.qs, now.ans, edited); paint();
    get('idea-draft').then((d) => { if (d && d.photo && d.text === was.text.trim()) setPhoto(d.photo); });
  }
  if (params.get('cancelled')) say('e1', L.cancelled);
}
