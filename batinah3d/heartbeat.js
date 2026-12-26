/* Heart motion for an organ with "kin": illustrative kinematics built from published normal values. Not a physical simulation, not a patient.
   Targets: mitral ring descends 13 mm (normal mean about 12-15), tricuspid side 20 mm, apex almost still, twist 11 degrees (tagged MRI, young adults),
   wall volume kept constant, so the wall thickens inwards. The mesh is taken as end diastole; the source does not state its phase.
   Dead or stunned muscle does not squeeze or thicken but is still carried along by its neighbours (see still()). Its extent follows the coloured zone of the stage, not a measured scar. */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const NORMAL = { mapse: 1.3, tapse: 2.0, twistApex: -7, twistBase: 4, epi: .07, rv: .24, atrium: .09, hinge: 58 };
const NH = 14, NT = 28;

/* parts: [{ id, of, pos, nor }] in cm. Returns id -> { sys, b, mask }: sys = move at end systole, b = atrial squeeze or valve opening, mask = which of the two drives it */
export function field(parts, M) {
  const K = NORMAL, A = M.apex, ax = nrm(sub(M.mv, A)), L = len(sub(M.mv, A)), e1 = nrm(cross(ax, [0, 1, 0])), e2 = cross(ax, e1), byId = new Map(parts.map(p => [p.id, p]));
  const cyl = p => { const d = sub(p, A), h = dot(d, ax), q = add(d, ax, -h), r = len(q); return { h: h / L, r, q, th: Math.atan2(dot(q, e2), dot(q, e1)) }; };
  // inner and outer radius of the left ventricle by height and angle
  const ri = new Float32Array(NH * NT), ro = new Float32Array(NH * NT), lv = byId.get('lv'), hb = h => clamp(h / 1.05 * NH - .5, 0, NH - 1), tb = t => ((t / (2 * Math.PI) + 1) % 1) * NT;
  for (let i = 0; i < lv.pos.length; i += 3) { const c = cyl([lv.pos[i], lv.pos[i + 1], lv.pos[i + 2]]); if (c.h < -.02 || c.h > 1.05) continue; const o = c.q[0] * lv.nor[i] + c.q[1] * lv.nor[i + 1] + c.q[2] * lv.nor[i + 2], k = Math.round(hb(c.h)) * NT + Math.floor(tb(c.th)) % NT; if (o > .45 * c.r) ro[k] = Math.max(ro[k], c.r); else if (o < -.45 * c.r) ri[k] = ri[k] ? (ri[k] + c.r) / 2 : c.r; }
  const fill = (R, zero) => { for (let i = 0; i < NH; i++) { const row = R.subarray(i * NT, i * NT + NT), got = row.reduce((n, x) => n + (x > 0), 0); if (!got) { if (!zero && i) row.set(R.subarray(i * NT - NT, i * NT)); continue; } for (let p = 0; p < NT; p++) { let j = 0; while (!row.some(x => x > 0 && 0) && j < NT && !(row[(p + j) % NT] > 0) && !(row[(p - j + NT) % NT] > 0)) j++; if (!(row[p] > 0)) row[p] = -(Math.max(row[(p + j) % NT], 0) || Math.max(row[(p - j + NT) % NT], 0)); } for (let p = 0; p < NT; p++) row[p] = Math.abs(row[p]); }
    for (let n = 0; n < 3; n++) { const c = R.slice(); for (let i = 0; i < NH; i++) for (let p = 0; p < NT; p++) { const u = Math.max(0, i - 1) * NT + p, d = Math.min(NH - 1, i + 1) * NT + p, l = i * NT + (p + 1) % NT, r = i * NT + (p + NT - 1) % NT; R[i * NT + p] = (2 * c[i * NT + p] + c[u] + c[d] + c[l] + c[r]) / 6; } } };
  fill(ri, true); fill(ro, false);
  const map = (R, h, t) => { const x = hb(h), y = tb(t) - .5 + NT, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, i1 = Math.min(NH - 1, i + 1), a = j % NT, b = (j + 1) % NT; return mix(mix(R[i * NT + a], R[i * NT + b], v), mix(R[i1 * NT + a], R[i1 * NT + b], v), u); };
  const tq = sub(M.tv, M.mv), tp = add(tq, ax, -dot(tq, ax)), tl = len(tp), lam = 1 - K.mapse / L, rad = Math.PI / 180;
  const iv = byId.get('ivc'), root = [0, -1e9, 0]; if (iv) { let n = 0; for (let i = 1; i < iv.pos.length; i += 3) root[1] = Math.max(root[1], iv.pos[i]); for (let i = 0; i < iv.pos.length; i += 3) if (iv.pos[i + 1] > root[1] - .6) { root[0] += iv.pos[i]; root[2] += iv.pos[i + 2]; n++; } root[0] /= n; root[2] /= n; } // the inferior vena cava is tied to the diaphragm
  const sysAt = (p, own) => { // own: only the squeeze of the wall itself, without the parts that carry it along
    const c = cyl(p), h = c.h, side = ss(.1, 1, dot(sub(p, M.mv), tp) / tl / tl), D = mix(K.mapse, K.tapse, side);
    const e = sub(p, root), lon = (h <= 0 ? 0 : h < 1 ? h : 1 - ss(1.05, 1.8, h)) * (1 - .65 * Math.exp(-dot(e, e) / 3.6)); let r1 = c.r; const w = (1 - ss(.82, 1.12, h)) * ss(-.15, .12, h);
    if (c.r > 1e-3 && w > 0) { const O = Math.max(.3, map(ro, h, c.th)), I = Math.min(map(ri, h, c.th), O * .92), O1 = O * (1 - K.epi); let I1 = Math.sqrt(Math.max(0, O1 * O1 - (O * O - I * I) / lam)); I1 = Math.max(I1, I * .45); let t;
      if (c.r >= O) t = O1 + (c.r - O) * (1 - K.rv * ss(0, 1.2, c.r - O)); else if (I < .3 * O) t = c.r * O1 / O; else if (c.r <= I) t = c.r * I1 / I; else t = Math.sqrt(I1 * I1 + (c.r * c.r - I * I) * (O1 * O1 - I1 * I1) / (O * O - I * I)); r1 = mix(c.r, t, w); }
    const a = mix(K.twistApex, K.twistBase, clamp(h)) * rad * (1 - ss(1, 1.4, h)) * Math.min(1, 3.4 / Math.max(c.r, .1)), k = c.r > 1e-3 ? r1 / c.r : 1, q = c.q, t = cross(ax, q), C = Math.cos(a), S = Math.sin(a);
    return own ? [0, 1, 2].map(i => (q[i] * C + t[i] * S) * (k - 1)) : [0, 1, 2].map(i => (q[i] * C + t[i] * S) * k - q[i] - ax[i] * D * lon);
  };
  const out = new Map(), near = []; for (const id of ['pulm_veins', 'svc', 'ivc']) { const p = byId.get(id); if (p) for (let i = 0; i < p.pos.length; i += 9) near.push([p.pos[i], p.pos[i + 1], p.pos[i + 2]]); }
  const each = (p, f) => { const o = new Float32Array(p.pos.length); for (let i = 0; i < o.length; i += 3) o.set(f([p.pos[i], p.pos[i + 1], p.pos[i + 2]]), i); return o; }, cen = P => { const c = [0, 0, 0]; let n = 0; for (const p of P) for (let i = 0; i < p.pos.length; i += 3) { c[0] += p.pos[i]; c[1] += p.pos[i + 1]; c[2] += p.pos[i + 2]; n++; } return c.map(x => x / n); };
  const members = g => parts.filter(p => p.of === g || p.id === g), semi = new Map();
  for (const [g, up] of [['aortic_valve', 'aorta'], ['pulmonary_valve', 'pulmonary_trunk']]) { const P = members(g); if (!P.length) continue; const c = cen(P), line = byId.get(up).line, n = nrm(sub(line[Math.min(2, line.length - 1)], line[0])); const f1 = nrm(cross(n, [0.3, 1, 0.2])), f2 = cross(n, f1), W = new Float32Array(24), bin = e => Math.floor((Math.atan2(dot(e, f2), dot(e, f1)) / (2 * Math.PI) + 1) * 24) % 24; // wall radius by direction, the ring is not round
    for (const p of P) for (let i = 0; i < p.pos.length; i += 3) { const d = sub([p.pos[i], p.pos[i + 1], p.pos[i + 2]], c), e = add(d, n, -dot(d, n)), k = bin(e); W[k] = Math.max(W[k], len(e)); } const S = W.map((x, i) => Math.min(x, W[(i + 1) % 24] * 1.08, W[(i + 23) % 24] * 1.08)); semi.set(g, { c, n, wall: e => S[bin(e)] }); }
  for (const p of parts) {
    if (p.id === 'pericardium') continue; let sys; // the parietal sac is held by its surroundings
    if (p.id === 'ivc') { let lo = 1e9, hi = -1e9; for (let i = 1; i < p.pos.length; i += 3) { lo = Math.min(lo, p.pos[i]); hi = Math.max(hi, p.pos[i]); } sys = each(p, v => { const w = ss(lo, hi, v[1]), d = sysAt(v); return d.map(x => x * w); }); } else sys = each(p, sysAt);
    let b = null, mask = [0, 0, 0]; const g = p.of || p.id;
    if (/^(la|ra|sa_node|av_node)$/.test(p.id)) { const c = byId.get(p.id === 'la' ? 'la' : 'ra'), m = cen([c]); mask = [1, 0, 0]; b = each(p, v => { let d = 9; for (const q of near) { const e = Math.hypot(q[0] - v[0], q[1] - v[1], q[2] - v[2]); if (e < d) d = e; } const w = K.atrium * ss(.1, 1.6, d) * ss(1.0, 1.3, cyl(v).h); return sub(m, v).map(x => x * w); }); }
    else if (g === 'mitral' || g === 'tricuspid') { // leaflet turns about its ring; the pull fades out along the chordae to the papillary muscle
      const P = members(g), o = M[g === 'mitral' ? 'mv' : 'tv'], n = nrm(sub(cen(P), o)), m = sub(cen([p]), o), cd = nrm(add(m, n, -dot(m, n))); let R = 0, far = 0; for (const q of P) for (let i = 0; i < q.pos.length; i += 3) { const d = sub([q.pos[i], q.pos[i + 1], q.pos[i + 2]], o), t = dot(d, n); far = Math.max(far, t); R = Math.max(R, len(add(d, n, -t))); } mask = [0, 1, 0];
      const co = 1 - Math.cos(K.hinge * rad), si = Math.sin(K.hinge * rad); b = each(p, v => { const d = sub(v, o), t = dot(d, n), e = add(d, n, -t), r = len(e), dir = nrm(add([0, 1, 2].map(i => e[i] / Math.max(r, 1e-3) * Math.min(1, r / 1.2)), cd, .9)), a = Math.max(0, R * .94 - Math.max(0, dot(e, dir))), w = 1 - ss(.4, far * .85, t); return [0, 1, 2].map(i => (dir[i] * a * co + n[i] * a * si * .75) * w); });
    } else if (semi.has(g)) { const { c, n, wall } = semi.get(g), m = sub(cen([p]), c), cd = nrm(add(m, n, -dot(m, n))); mask = [0, 0, 1];
      b = each(p, v => { const d = sub(v, c), t = dot(d, n), e = add(d, n, -t), r = len(e), dir = nrm(add([0, 1, 2].map(i => e[i] / Math.max(r, 1e-3) * Math.min(1, r / .6)), cd, .7)), a = Math.max(0, wall(dir) * .84 - Math.max(0, dot(e, dir))); let q = add(e, dir, a); const l = len(q), m2 = Math.max(r, wall(q) * .9); if (l > m2) q = q.map(x => x * m2 / l); return [0, 1, 2].map(i => q[i] - e[i] + n[i] * a * .08); }); }
    out.set(p.id, { sys, b, mask, own: each(p, v => sysAt(v, true)) });
  }
  out.sysAt = sysAt; out.at = (h, th) => ({ ri: map(ri, h, th), ro: map(ro, h, th) }); out.L = L; return out;
}

/* how much of its own squeeze a marked zone has lost: 0 none, 1 no squeeze, above 1 it is pushed outwards in systole, below 0 it squeezes more.
   Grades are teaching choices, not measurements. Angina at rest and rhythm marks change nothing. */
export function still(disease, spot) {
  const amt = spot.amt === undefined ? 1 : spot.amt; if (!amt) return 0;
  if (disease === 'takotsubo-cardiomyopathy') return spot.bulge > .1 ? 1 : spot.bulge < 0 ? -.2 : .1;
  if (/^aneu/.test(spot.id)) return 1.25; if (spot.id === 'scar') return 1; if (!/^infarct/.test(spot.id)) return 0;
  return spot.color === '#2e1512' ? 1 : .5; // dark = dead through the wall, violet = partly lost
}

/* one beat, time from the start of ventricular systole. Systole keeps about the same length and diastole takes the rest, so a fast heart loses filling time */
export function phases(hr) { const T = 60 / hr; let ic = .05, ej = clamp(.413 - .0017 * hr, .15, .32), ir = .07, k = 1; const F = T - ic - ej - ir; if (F < .3 * T) k = .7 * T / (ic + ej + ir); ic *= k; ej *= k; ir *= k; const fill = T - ic - ej - ir; return { T, ic, ej, ir, fill, early: Math.min(.2, .5 * fill), kick: Math.min(.11, .32 * fill) }; }
export function beat(t, P, atrial = true) { // -> s: contraction 0-1, a: atrial squeeze, av / sl: valve opening, fs / fd: share of the systolic / diastolic flow already done
  const e0 = P.ic, e1 = e0 + P.ej, r1 = e1 + P.ir, f1 = r1 + P.early, k0 = P.T - P.kick, rest = atrial ? .24 : .04; let s;
  if (t < e0) s = .03 * ss(0, e0, t); else if (t < e1) { const x = (t - e0) / P.ej; s = .03 + .97 * (.5 - .5 * Math.cos(Math.PI * Math.pow(x, .85))); } else if (t < r1) s = 1 - .06 * ss(e1, r1, t); else if (t < f1) s = mix(.94, rest + .03, ss(r1, f1, t)); else if (t < k0) s = mix(rest + .03, rest, (t - f1) / Math.max(1e-3, k0 - f1)); else s = rest * (1 - ss(k0, P.T, t));
  const g = P.T - f1, o = Math.min(.045, P.kick * .9, P.early * .9), a = atrial ? (t >= k0 ? ss(k0, P.T, t) : 1 - ss(0, .1, t)) : 0, tail = atrial ? .8 : .4;
  let av = 0; if (t < e0) av = tail * (1 - ss(0, e0 * .8, t)); else if (t > r1) { const x = ss(r1, r1 + o, t), d = ss(f1 - .03, f1 + Math.min(.08, g), t); av = x * mix(1, .4, d); if (atrial) av = mix(av, tail, ss(k0, k0 + o, t)); }
  const sl = t > e0 && t < e1 ? ss(e0, e0 + o, t) * (1 - ss(e1 - o, e1, t)) : 0;
  return { s, a, av, sl, fs: ss(e0, e1, t), fd: atrial ? .72 * ss(r1, f1 + Math.min(.04, g), t) + .28 * ss(k0, P.T, t) : ss(r1, f1 + Math.min(.06, g), t) };
}
/* where a blood route is driven by the ventricle: fraction of the path from which blood waits for systole. null = not pulsed (conduction and others) */
export function drive(route) {
  const R = route.map(x => typeof x === 'string' ? x : ''), q = R.join('>'); if (/node|his|purkinje|lcx@|ductus/.test(q)) return null;
  if (/^(lca|rca|lad)/.test(R[0])) return { all: 'dia' }; if (/^(aorta|pulmonary_trunk)/.test(R[0]) && /(^|>)(lv|rv)($|>)/.test(q)) return { all: 'dia' };
  if (/^(lv|rv)$/.test(R[0]) && /mark:|valve|mitral/.test(q)) return { all: 'sys' }; const v = R.findIndex(x => /^(mark:mv|mark:tv|mitral|tricuspid)$/.test(x)); if (v < 0) return null; const c = R[v + 1]; return c === 'lv' || c === 'rv' ? { from: c } : null;
}
