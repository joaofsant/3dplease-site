/* 3D Please "Idea": turns a list of plain shapes (JSON written by Claude) into a solid, then measures the solid itself.
   Nothing here runs code written by the model: only the shapes below exist. Works in the browser and in Node. */
const AX = { x: 0, y: 1, z: 2 };
const num = (v, name, lo = -400, hi = 400) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) throw new Error(`${name} must be a number from ${lo} to ${hi}, got ${JSON.stringify(v)}`); return n; };
const vec = (v, name, n = 3, lo, hi) => { if (!Array.isArray(v) || v.length !== n) throw new Error(`${name} must be ${n} numbers`); return v.map((x, i) => num(x, `${name}[${i}]`, lo, hi)); };

export function makeEngine({ Manifold, CrossSection }, font) {
  const segs = d => Math.max(24, Math.min(128, Math.ceil(Math.PI * d / 0.7 / 4) * 4));
  let count = 0;

  function textShape(str, size) {
    if (!font) throw new Error('text is not available here');
    const s = String(str).slice(0, 24), k = size / font.resolution, polys = []; let x = 0;
    for (const ch of s) {
      const g = font.glyphs[ch] || font.glyphs['?'], a = (g.o || '').split(' '); let cur = null, px = 0, py = 0;
      for (let i = 0; i < a.length;) {
        const c = a[i++], P = () => [x + a[i++] * k, a[i++] * k];
        if (c === 'm') { cur = [P()]; polys.push(cur); [px, py] = cur[0]; }
        else if (c === 'l') { const p = P(); cur.push(p); [px, py] = p; }
        else if (c === 'q') { const e = P(), q = P(); for (let t = 1; t <= 5; t++) { const u = t / 5, w = 1 - u; cur.push([w * w * px + 2 * w * u * q[0] + u * u * e[0], w * w * py + 2 * w * u * q[1] + u * u * e[1]]); } [px, py] = e; }
        else if (c === 'b') { const e = P(), q = P(), r = P(); for (let t = 1; t <= 6; t++) { const u = t / 6, w = 1 - u; cur.push([0, 1].map(j => w ** 3 * [px, py][j] + 3 * w * w * u * q[j] + 3 * w * u * u * r[j] + u ** 3 * e[j])); } [px, py] = e; }
      }
      x += g.ha * k;
    }
    const cs = new CrossSection(polys.filter(p => p.length > 2).map(p => p.reverse()), 'NonZero'), b = cs.bounds();
    return cs.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2]);
  }
  function along(m, axis, h) {           // drawn flat and pulled up in z: lay it along x or y instead
    if (axis === 'x') return m.transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1]);
    if (axis === 'y') return m.transform([1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, h, 0, 1]);
    return m;
  }
  const ccw = p => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); return a < 0 ? p.slice().reverse() : p; };   // outlines may come in either direction
  const poly = (p, name) => { if (!Array.isArray(p) || p.length < 3 || p.length > 400) throw new Error(`${name} needs 3 to 400 points`); return ccw(p.map((q, i) => vec(q, `${name}[${i}]`, 2))); };

  function make(n, path = 'part') {
    if (!n || typeof n !== 'object') throw new Error(`${path} is not a shape`);
    if (++count > 400) throw new Error('too many shapes');
    let m; const kids = () => { if (!Array.isArray(n.of) || !n.of.length) throw new Error(`${path}.of needs shapes`); return n.of.map((k, i) => make(k, `${path}.of[${i}]`)); };
    const axis = n.axis || 'z'; if (!(axis in AX)) throw new Error(`${path}.axis must be x, y or z`);
    switch (n.op) {
      case 'box': {
        const [x, y, z] = vec(n.size, path + '.size', 3, 0.1, 400), r = Math.min(num(n.r || 0, path + '.r', 0, 200), x / 2 - 0.01, y / 2 - 0.01);
        m = r > 0.05 ? CrossSection.square([x - 2 * r, y - 2 * r], true).offset(r, 'Round', 2, segs(2 * r)).extrude(z) : Manifold.cube([x, y, z], true).translate([0, 0, z / 2]); break;
      }
      case 'cyl': { const h = num(n.h, path + '.h', 0.1, 400), d = num(n.d, path + '.d', 0, 400), d2 = n.d2 === undefined ? d : num(n.d2, path + '.d2', 0, 400); m = along(Manifold.cylinder(h, d / 2, d2 / 2, n.sides ? num(n.sides, path + '.sides', 3, 128) : segs(Math.max(d, d2))), axis, h); break; }
      case 'sphere': { const d = num(n.d, path + '.d', 0.1, 400); m = Manifold.sphere(d / 2, segs(d)); break; }
      case 'prism': { const h = num(n.h, path + '.h', 0.1, 400); let c = new CrossSection([poly(n.points, path + '.points')], 'NonZero'); if (n.r) { const r = num(n.r, path + '.r', 0, 50); c = c.offset(-r, 'Round', 2, 48).offset(r, 'Round', 2, 48); } m = along(c.extrude(h), axis, h); break; }
      case 'revolve': m = Manifold.revolve(new CrossSection([poly(n.points, path + '.points')], 'NonZero'), segs(2 * Math.max(...n.points.map(p => p[0]))), n.deg ? num(n.deg, path + '.deg', 1, 360) : 360); break;
      case 'text': { const h = num(n.h, path + '.h', 0.1, 50); let c = textShape(n.text, num(n.size, path + '.size', 2, 200)); const b = c.bounds(), wide = b.max[0] - b.min[0], w = n.w ? num(n.w, path + '.w', 2, 400) : wide; if (wide > w) c = c.scale(w / wide); m = along(c.extrude(h), axis, h); break; }
      case 'union': m = Manifold.union(kids()); break;
      case 'diff': { const k = kids(); m = k.length > 1 ? k[0].subtract(Manifold.union(k.slice(1))) : k[0]; break; }
      case 'inter': m = kids().reduce((a, b) => a.intersect(b)); break;
      case 'hull': m = Manifold.hull(kids()); break;
      case 'repeat': { const k = make(Array.isArray(n.of) ? n.of[0] : n.of, path + '.of'), c = Math.round(num(n.n, path + '.n', 1, 100)), out = [];
        for (let i = 0; i < c; i++) { if (n.round) out.push(k.rotate([0, 0, 360 * i / c])); else { const s = vec(n.step, path + '.step'); out.push(k.translate(s.map(v => v * i))); } } m = Manifold.union(out); break; }
      default: throw new Error(`${path}.op "${n.op}" does not exist`);
    }
    if (m.isEmpty()) throw new Error(`${path} (${n.op}) came out empty`);
    if (n.rot) m = m.rotate(vec(n.rot, path + '.rot', 3, -360, 360));
    if (n.at) m = m.translate(vec(n.at, path + '.at'));
    return m;
  }

  // Distance between the two surfaces either side of a point, along one axis. Read from the finished mesh, not from the numbers asked for.
  function across(tri, p, a) {
    const b = (a + 1) % 3, c = (a + 2) % 3; let lo = -Infinity, hi = Infinity; const pb = p[b] + 1.3e-4, pc = p[c] + 0.7e-4;
    for (let i = 0; i < tri.length; i += 9) {
      const ab = tri[i + b], ac = tri[i + c], bb = tri[i + 3 + b] - ab, bc = tri[i + 3 + c] - ac, cb = tri[i + 6 + b] - ab, cc = tri[i + 6 + c] - ac, det = bb * cc - bc * cb;
      if (Math.abs(det) < 1e-12) continue;
      const u = ((pb - ab) * cc - (pc - ac) * cb) / det, v = (bb * (pc - ac) - bc * (pb - ab)) / det;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const h = tri[i + a] + u * (tri[i + 3 + a] - tri[i + a]) + v * (tri[i + 6 + a] - tri[i + a]) - p[a];
      if (h > 0) hi = Math.min(hi, h); else lo = Math.max(lo, h);
    }
    return hi - lo;
  }

  const flat = m => { const q = m.getMesh(), n = q.numProp, o = new Float32Array(q.triVerts.length * 3); q.triVerts.forEach((v, i) => { for (let k = 0; k < 3; k++) o[i * 3 + k] = q.vertProperties[v * n + k]; }); return o; };
  const box = m => { const b = m.boundingBox(); return { min: [...b.min], max: [...b.max], mid: [0, 1, 2].map(i => (b.min[i] + b.max[i]) / 2) }; };

  // The part where it is used, with plain grey shapes for what it touches. Only a picture: it never reaches the file.
  // Anything drawn through the part, or away from it, would tell the customer something untrue, so that thing is left out.
  function place(spec) {
    const a = spec.around; if (!a || !Array.isArray(a.things) || !a.things.length) return null;
    count = 0; let pieces = make(spec.part).decompose().filter(b => b.volume() > 0.5);
    for (const m of (Array.isArray(a.move) ? a.move : []).slice(0, 12)) {
      const p = vec(m.piece, 'move.piece'), i = pieces.findIndex(b => { const x = box(b); return p.every((v, k) => v > x.min[k] - 0.5 && v < x.max[k] + 0.5); }); if (i < 0) throw new Error('move.piece is not in any piece');
      const c = box(pieces[i]).mid; let q = pieces[i].translate(c.map(v => -v)); if (m.rot) q = q.rotate(vec(m.rot, 'move.rot', 3, -360, 360)); const d = box(q).mid; pieces[i] = q.translate(vec(m.to, 'move.to').map((v, k) => v - d[k]));
    }
    const part = Manifold.union(pieces), things = [], left = [];
    a.things.slice(0, 4).forEach((t, i) => {
      try {
        const s = make(t.part, `things[${i}]`), hit = part.intersect(s).volume(), limit = Math.max(15, 0.015 * Math.min(part.volume(), s.volume())), gap = hit > 0 ? 0 : part.minGap(s, 12);
        things.push({ name: String(t.name || '').slice(0, 40), s, hit, gap, bad: hit > limit });
      } catch (e) { left.push(`${t && t.name}: ${e.message}`); }
    });
    for (const t of things) if (!t.bad && t.gap > 6 && !things.some(o => o !== t && !o.bad && o.gap <= 6 && o.s.minGap(t.s, 12) <= 6)) t.bad = true;   // held by nothing
    things.filter(t => t.bad).forEach(t => left.push(`${t.name}: overlap ${t.hit.toFixed(0)} mm3, gap ${t.gap.toFixed(1)} mm`));
    const good = things.filter(t => !t.bad); if (!good.length) return { things: [], left };
    const rot = a.rot ? vec(a.rot, 'around.rot', 3, -360, 360) : [0, 0, 0];
    return { tri: flat(part.rotate(rot)), things: good.map(t => ({ name: t.name, tri: flat(t.s.rotate(rot)), hit: t.hit, gap: t.gap })), left };
  }

  function build(spec) {
    count = 0;
    const solid = make(spec.part), problems = [];
    if (solid.isEmpty()) throw new Error('the part is empty');
    const st = solid.status(); if (st && st !== 'NoError' && st.value) throw new Error('the solid is broken: ' + st);
    const g = solid.getMesh(), P = g.numProp, tri = new Float32Array(g.triVerts.length * 3);
    g.triVerts.forEach((v, i) => { for (let k = 0; k < 3; k++) tri[i * 3 + k] = g.vertProperties[v * P + k]; });
    const bb = solid.boundingBox(), size = [0, 1, 2].map(i => bb.max[i] - bb.min[i]);
    const parts = solid.decompose().filter(b => b.volume() > 0.5), bodies = parts.length, want = Math.max(1, Math.round(Number(spec.pieces) || 1));
    if (bodies !== want) problems.push(`the solid has ${bodies} separate bodies, expected ${want}: shapes that belong together must overlap by at least 0.2 mm`);
    const longest = Math.max(...parts.map(b => { const x = b.boundingBox(); return Math.max(...[0, 1, 2].map(i => x.max[i] - x.min[i])); }));
    if (longest > 250) problems.push(`one piece is ${longest.toFixed(0)} mm long, the printer takes 250`);
    const checks = (spec.checks || []).slice(0, 12).map(c => {
      let got = NaN; const e = Number(c.expect);
      try { got = c.of === 'size' ? size[AX[c.axis]] : across(tri, vec(c.at, 'check.at'), AX[c.axis]); } catch (x) {}
      const ok = Number.isFinite(got) && Math.abs(got - e) <= Math.max(0.12, Number(c.tol) || 0);
      if (!ok) problems.push(`check "${c.label}": asked for ${e} mm, the finished solid measures ${Number.isFinite(got) ? got.toFixed(2) + ' mm' : 'nothing there (no surface on both sides of that point)'}`);
      return { label: String(c.label || ''), expect: e, got, ok, say: c.say ? String(c.say) : '' };
    });
    // thinnest wall, from points spread over the surface; and how much hangs in the air as drawn
    let thin = Infinity, thinAt = null, hang = 0, area = 0; const T = tri.length / 9, every = Math.max(1, Math.floor(T / 500));
    for (let t = 0; t < T; t++) {
      const i = t * 9, A = [0, 1, 2].map(k => tri[i + k]), u = [0, 1, 2].map(k => tri[i + 3 + k] - A[k]), w = [0, 1, 2].map(k => tri[i + 6 + k] - A[k]);
      const N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(...N); if (L < 1e-6) continue;
      area += L / 2; const zc = A[2] + (u[2] + w[2]) / 3 - bb.min[2]; if (N[2] / L < -0.75 && zc > 0.4) hang += L / 2;
      if (t % every || L < 1) continue;
      const a = [0, 1, 2].find(k => Math.abs(N[k]) / L > 0.98); if (a === undefined) continue;
      const c = [0, 1, 2].map(k => A[k] + (u[k] + w[k]) / 3); c[a] -= Math.sign(N[a]) * 0.02; const d = across(tri, c, a); if (d > 0.05 && d < thin) { thin = d; thinAt = c; }
    }
    if (thin < 0.79) problems.push(`a wall near [${thinAt.map(v => v.toFixed(1))}] is only ${thin.toFixed(2)} mm thick: 1.2 mm is the least`);
    return { pieces: parts.length > 1 ? parts.map(flat) : [tri], tri, size, min: bb.min, volume: solid.volume() / 1000, bodies, checks, thin, hang: hang / area, problems, ok: !problems.length };
  }
  return { build, place };
}

export function toSTL(tri) {
  const n = tri.length / 9, b = new DataView(new ArrayBuffer(84 + n * 50)); b.setUint32(80, n, true);
  for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) b.setFloat32(84 + i * 50 + 12 + k * 4, tri[i * 9 + k], true);
  return b.buffer;
}
