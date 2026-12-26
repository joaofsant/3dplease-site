/* The €9 pack, the same file on every 3D Please site: 6 versions, for photos, drawings and ideas together.
   Shows how many are left and every version made, each one with its own download. The server decides the numbers. */
const W = {
  en: { left: '# of % left', note: 'No expiry, no renewal', yours: 'Your versions', drawing: 'Drawing', photo: 'Photo', idea: 'Idea', get: 'Download', open: 'Open version #', dl: 'Download version #', more: 'Make something else with this pack', none: 'You’ve used all %. Your files stay here.', buy: 'Get 6 more · €9' },
  es: { left: 'Quedan # de %', note: 'Sin caducidad ni renovación', yours: 'Tus versiones', drawing: 'Dibujo', photo: 'Foto', idea: 'Idea', get: 'Descargar', open: 'Abrir la versión #', dl: 'Descargar la versión #', more: 'Haz otra cosa con este pack', none: 'Has usado las %. Tus archivos se quedan aquí.', buy: '6 más · 9 €' },
  de: { left: 'Noch # von %', note: 'Kein Ablauf, keine Verlängerung', yours: 'Deine Versionen', drawing: 'Zeichnung', photo: 'Foto', idea: 'Idee', get: 'Herunterladen', open: 'Version # öffnen', dl: 'Version # herunterladen', more: 'Mach noch etwas mit diesem Paket', none: 'Du hast alle % genutzt. Deine Dateien bleiben hier.', buy: '6 weitere · 9 €' },
  fr: { left: 'Encore # sur %', note: 'Sans expiration ni renouvellement', yours: 'Vos versions', drawing: 'Dessin', photo: 'Photo', idea: 'Idée', get: 'Télécharger', open: 'Ouvrir la version #', dl: 'Télécharger la version #', more: 'Faire autre chose avec ce pack', none: 'Vous avez utilisé les %. Vos fichiers restent ici.', buy: '6 de plus · 9 €' }
}[document.documentElement.lang.slice(0, 2)] || null;
const w = W, TOTAL = 6;
const css = `.pk-n{display:flex;align-items:center;flex-wrap:wrap;gap:6px 11px;margin:0 0 16px;font-size:16px;line-height:1.3}.pk-n b{font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.pk-n span{font-size:14px;color:#646467}
.pk-n i{display:inline-flex;gap:4px}.pk-n i::before{content:none}.pk-n i u{width:9px;height:9px;border-radius:50%;background:#d8410c}.pk-n i u.o{background:none;box-shadow:inset 0 0 0 1.5px #b9b9bf}
.pk{margin-top:22px;text-align:left}.pk h3{font-size:16px;font-weight:600;letter-spacing:-.02em;margin:0 0 2px}.pk ol{list-style:none;margin:0;padding:0}.pk li{display:flex;align-items:center;gap:8px;border-top:1px solid #e6e6e7}.pk li:first-child{border-top:0}
.pk li button{font:inherit;letter-spacing:inherit;color:#0b0b0c;background:none;border:0;min-height:52px;padding:6px 0;cursor:pointer;text-align:left}.pk .see{flex:1;min-width:0;display:flex;align-items:center;gap:12px}.pk .see em{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:15px;font-weight:600;background:#f0f0f1}.pk .see[aria-current] em{background:#0b0b0c;color:#fff}
.pk .see span{min-width:0;font-size:16px;font-weight:540;line-height:1.28;overflow-wrap:anywhere;padding:5px 0}.pk .see small{display:block;font-size:13.5px;font-weight:400;color:#646467}.pk .get{flex:none;padding-left:10px;font-size:15px;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:1px}
.pk p{margin:16px 0 9px;font-size:15px;color:#46464b}.pk .start3{view-transition-name:none}.pk .start3 a{color:#0b0b0c}.pk .buy{display:inline-flex;align-items:center;min-height:46px;padding:10px 20px;border-radius:99px;background:#0b0b0c;color:#fff;font-size:15px;font-weight:560;text-decoration:none}.pk :focus-visible{outline:3px solid #d8410c;outline-offset:2px}`;
const el = (t, x, c) => { const e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; return e; };
document.head.append(el('style', css));

export const leftText = (left, total = TOTAL) => w.left.replace('#', left).replace('%', total);
export const page = (kind) => (kind === 'idea' ? '/design' : '/idea');
export const start = (kind, token) => page(kind) + '?m=' + token + '&new=' + kind;

/* ---------- this device's latest pack, so nobody pays again with versions left ---------- */
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; };
export const last = () => { const t = store('last-model') || ''; return /^[a-f0-9]{32}$/.test(t) ? t : ''; };
export const lastLeft = () => (last() ? Math.max(0, Math.min(TOTAL, Number(store('last-model-left')) || 0)) : 0);
export function remember(token, left) { store('last-model', token); store('last-model-left', String(left)); }
export function forget(token) { if (last() === token) { store('last-model', null); store('last-model-left', null); } }

/* ---------- the counter: always on screen while a pack is open ---------- */
export function counter(root, left, total = TOTAL) {
  const dots = el('i'); dots.setAttribute('aria-hidden', 'true'); for (let i = 0; i < total; i++) dots.append(el('u', '', i < left ? '' : 'o'));
  const p = el('div', '', 'pk-n'); p.setAttribute('role', 'status'); p.append(dots, el('b', leftText(left, total))); if (left > 0) p.append(el('span', w.note)); root.replaceChildren(p);
}

/* ---------- every version, and a way to use the rest ---------- */
// s: { token, left, total, list: [{kind, name}], current, here: kinds this page opens itself, open(n), get(n), fresh(kind)? }
export function versions(root, s) {
  root.className = 'pk'; root.replaceChildren(); const list = s.list || [], ol = el('ol');
  const go = (n, extra) => location.assign(page(list[n - 1].kind) + '?m=' + s.token + '&v=' + n + (extra || ''));
  list.forEach((v, i) => {
    const n = i + 1, mine = s.here.includes(v.kind), li = el('li'), see = el('button', '', 'see'), t = el('span', v.name || w[v.kind]); see.type = 'button';
    if (v.name) t.append(el('small', w[v.kind])); see.append(el('em', String(n)), t); see.setAttribute('aria-label', w.open.replace('#', n) + ': ' + (v.name || w[v.kind])); if (n === s.current) see.setAttribute('aria-current', 'true');
    see.onclick = () => (mine ? s.open(n) : go(n));
    const get = el('button', w.get, 'get'); get.type = 'button'; get.setAttribute('aria-label', w.dl.replace('#', n)); get.onclick = () => (mine ? s.get(n) : go(n, '&get=1'));
    li.append(see, get); ol.append(li);
  });
  if (list.length) root.append(el('h3', w.yours), ol);
  if (s.left > 0) {
    const keys = el('div', '', 'start3'); keys.setAttribute('role', 'group'); keys.setAttribute('aria-label', w.more);
    ['drawing', 'photo', 'idea'].forEach((k) => { const a = el('a', w[k]); a.href = start(k, s.token); if (s.fresh && s.here.includes(k)) a.onclick = (e) => { if (s.fresh(k) !== false) e.preventDefault(); }; keys.append(a); });
    if (list.length) root.append(el('p', w.more), keys);
  } else if (list.length) { const a = el('a', w.buy, 'buy'); a.href = s.here.includes('idea') ? '/design' : '/idea'; root.append(el('p', w.none.replace('%', s.total)), a); }
}
// The three keys at the top go on using this pack.
export function topKeys(token, left) { if (left > 0) document.querySelectorAll('.startbar .start3 a').forEach((a) => { if (!a.hasAttribute('aria-current')) a.href = start(a.dataset.key, token); }); }
