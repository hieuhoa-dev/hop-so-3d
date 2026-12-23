// Hình học hộp số hành tinh. Đơn vị mm, trục quay = z, đầu vào ở phía −z.
// Mỗi khối là lưới kín: tri (tam giác) + line (cạnh sắc / cạnh trơn chỉ hiện khi là đường bao).
const TAU = Math.PI * 2, M = 2, ZS = 18, ZP = 18, ZR = 54, ALPHA = 20 * Math.PI / 180, CD = M * (ZS + ZP) / 2;

const circle = (r, n = 72, cx = 0, cy = 0) =>
  Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * TAU), cy + r * Math.sin(i / n * TAU)]);

// Biên dạng răng thân khai. Vành răng trong dùng cùng biên dạng, đổi chỗ đỉnh và chân.
function gear(N, tip, root, slack) {
  const rp = M * N / 2, rb = rp * Math.cos(ALPHA), inv = a => Math.tan(a) - a;
  const half = r => Math.PI / (2 * N) + slack / rp + inv(ALPHA) - inv(Math.acos(Math.min(1, rb / r)));
  const lo = Math.max(rb, root), rs = Array.from({ length: 6 }, (_, i) => lo + (tip - lo) * i / 5), out = [];
  for (let k = 0; k < N; k++) {
    const c = k / N * TAU, at = (r, a) => out.push([r * Math.cos(c + a), r * Math.sin(c + a)]);
    if (root < lo - .01) at(root, -half(lo));
    rs.forEach(r => at(r, -half(r)));
    rs.slice().reverse().forEach(r => at(r, half(r)));
    if (root < lo - .01) at(root, half(lo));
    const a0 = half(lo), a1 = TAU / N - a0;
    for (const t of [1 / 3, 2 / 3]) at(root, a0 + (a1 - a0) * t);
  }
  return out;
}
function keyed(r, w, depth) { // vòng tròn có rãnh then ở phía trên
  const a = Math.asin(w / 2 / r), out = [], n = 60, s = Math.PI / 2 + a, e = Math.PI / 2 - a + TAU;
  for (let i = 0; i <= n; i++) { const t = s + (e - s) * i / n; out.push([r * Math.cos(t), r * Math.sin(t)]); }
  return out.concat([[w / 2, r - depth], [-w / 2, r - depth]]);
}
function rounded3(R, r) { // tam giác bo tròn: bao lồi của ba vòng tròn
  const out = [];
  for (let k = 0; k < 3; k++) {
    const c = Math.PI / 2 + k * TAU / 3;
    for (let i = 0; i <= 24; i++) { const t = c - TAU / 6 + TAU / 3 * i / 24; out.push([R * Math.cos(c) + r * Math.cos(t), R * Math.sin(c) + r * Math.sin(t)]); }
  }
  return out;
}

const turn = (l, a) => l.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);

const area = l => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
function triangulate(outer, holes = []) {
  let poly = area(outer) > 0 ? outer.slice() : outer.slice().reverse();
  const rest = holes.map(h => area(h) < 0 ? h.slice() : h.slice().reverse());
  while (rest.length) { // nối từng lỗ vào biên ngoài qua cặp đỉnh gần nhất
    let b = [1e9];
    rest.forEach((h, k) => h.forEach((p, i) => poly.forEach((q, j) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < b[0]) b = [d, k, i, j]; })));
    const [, k, i, j] = b, h = rest.splice(k, 1)[0];
    poly = [...poly.slice(0, j + 1), ...h.slice(i), ...h.slice(0, i + 1), ...poly.slice(j)];
  }
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-9, tris = [];
  let i = 0, miss = 0;
  while (poly.length > 3) {
    const n = poly.length, a = poly[(i + n - 1) % n], b = poly[i % n], c = poly[(i + 1) % n];
    let ok = cr(a, b, c) > 1e-10;
    if (ok) for (const p of poly) if (!same(p, a) && !same(p, b) && !same(p, c) && cr(a, b, p) >= -1e-10 && cr(b, c, p) >= -1e-10 && cr(c, a, p) >= -1e-10) { ok = false; break; }
    if (ok || miss > n) { tris.push([a, b, c]); poly.splice(i % n, 1); if (miss > n) triangulate.fail++; miss = 0; i = i % n; }
    else { i = (i + 1) % n; miss++; }
  }
  tris.push(poly);
  return tris;
}
triangulate.fail = 0;

class Mesh {
  tri = []; line = [];
  seg(a, b, n1, n2, kind, op, s) { this.line.push(...a, ...b, ...n1, ...n2, kind, op, s); }
  loop(l, z, op = 1) { let s = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length]; this.seg([...p, z], [...q, z], [0, 0, 0], [0, 0, 0], 0, op, s); s += Math.hypot(q[0] - p[0], q[1] - p[1]); }); return this; }
  strip(A, za, B, zb) {
    const n = A.length, N = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = [...A[i], za], b = [...A[j], za], c = [...B[j], zb], d = [...B[i], zb];
      this.tri.push(...a, ...b, ...c, ...a, ...c, ...d);
      const u = c.map((v, k) => v - a[k]), w = d.map((v, k) => v - b[k]);
      const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(...m) || 1;
      N.push(m.map(v => v / L));
    }
    for (let i = 0; i < n; i++) {
      const p = N[(i + n - 1) % n], q = N[i], dot = p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
      this.seg([...A[i], za], [...B[i], zb], p, q, dot < .88 ? 0 : 1, dot < .88 ? .6 : 1, 0);
    }
    return this;
  }
  ext(l, z0, z1, hole) { (hole ? this.strip(l, z1, l, z0) : this.strip(l, z0, l, z1)); return this.loop(l, z0).loop(l, z1); }
  face(z, dir, outer, holes) { for (const t of triangulate(outer, holes)) for (const p of dir > 0 ? t : [t[2], t[1], t[0]]) this.tri.push(...p, z); return this; }
  rev(prof, n = 72, lines = true) { // prof: [r, z, trơn?]
    const c = prof.map(p => circle(p[0], n));
    for (let i = 0; i + 1 < prof.length; i++) this.strip(c[i], prof[i][1], c[i + 1], prof[i + 1][1]);
    if (lines) prof.forEach((p, i) => p[2] || p[0] < .1 || this.loop(c[i], p[1]));
    return this;
  }
}

const BOLT_R = 61, bolts = r => Array.from({ length: 6 }, (_, k) => circle(r, 20, BOLT_R * Math.cos(Math.PI / 6 + k * TAU / 6), BOLT_R * Math.sin(Math.PI / 6 + k * TAU / 6)));
const HALF = Math.PI / 18; // xoay nửa bước để có một răng nằm đúng 12 giờ, trên mặt cắt A–A
const sunLoop = turn(gear(ZS, 20, 15.5, -.05), HALF), planetLoop = turn(gear(ZP, 20, 15.5, -.05), HALF), ringLoop = turn(gear(ZR, 56.5, 52, .05), Math.PI / ZR); // lệch nửa bước để ăn khớp
const pinAt = k => [CD * Math.cos(Math.PI / 2 + k * TAU / 3), CD * Math.sin(Math.PI / 2 + k * TAU / 3)];
const keyIn = keyed(7, 5, 3), keyOut = keyed(12.5, 8, 4), carrierLoop = rounded3(CD, 10);

function bearingRings(ri, ro, z0, z1, rb) {
  const rp = (ri + ro) / 2, zc = (z0 + z1) / 2, g = rb * 1.04, t0 = Math.acos(.5 * rb / g), m = new Mesh;
  const arc = (s, a, b) => Array.from({ length: 9 }, (_, i) => { const t = a + (b - a) * i / 8; return [rp + s * g * Math.cos(t), zc + g * Math.sin(t), i > 0 && i < 8]; });
  m.rev([[ro, z0], [ro, z1], [rp + .5 * rb, z1], ...arc(1, t0, -t0), [rp + .5 * rb, z0], [ro, z0]]);
  return m.rev([[ri, z1], [ri, z0], [rp - .5 * rb, z0], ...arc(-1, -t0, t0), [rp - .5 * rb, z1], [ri, z1]]);
}
function ballMesh(r) {
  const m = new Mesh, n = 14, p = [];
  for (let i = 0; i <= n; i++) p.push([Math.max(1e-6, r * Math.sin(i / n * Math.PI)), -r * Math.cos(i / n * Math.PI), 1]);
  return m.rev(p, 24, false);
}

const mesh = {
  cover: (() => { const m = new Mesh, b = bolts(2.75), o = circle(66, 96);
    m.ext(o, -20, -12); b.forEach(h => m.ext(h, -20, -12, true));
    m.face(-12, 1, o, [circle(12), ...b]).face(-20, -1, o, [circle(23), ...b]);
    return m.rev([[12, -12], [12, -24], [17.5, -24], [17.5, -35], [18.5, -36], [22, -36], [23, -35], [23, -20]]); })(),
  sun: new Mesh().ext(sunLoop, -10, 10).face(10, 1, sunLoop).face(-10, -1, sunLoop, [circle(8.5)]).rev([[8.5, -50], [8.5, -10]])
    .face(-50, -1, circle(8.5), [keyIn]).ext(keyIn, -72, -50).face(-72, -1, keyIn),
  planet: new Mesh().ext(planetLoop, -10, 10).ext(circle(6, 40), -10, 10, true).face(10, 1, planetLoop, [circle(6, 40)]).face(-10, -1, planetLoop, [circle(6, 40)]),
  bush: new Mesh().rev([[6, -10], [6, 10], [4, 10], [4, -10], [6, -10]], 40),
  ring: (() => { const m = new Mesh, b = bolts(2.75), o = circle(66, 96);
    m.ext(o, -12, 12).ext(ringLoop, -12, 12, true); b.forEach(h => m.ext(h, -12, 12, true));
    return m.face(12, 1, o, [ringLoop, ...b]).face(-12, -1, o, [ringLoop, ...b]); })(),
  carrier: (() => { const m = new Mesh, p = [0, 1, 2].map(k => circle(4, 32, ...pinAt(k)));
    m.ext(carrierLoop, 12, 20).face(12, -1, carrierLoop, p).face(20, 1, carrierLoop, [circle(15)]);
    p.forEach(c => m.ext(c, -11, 12).face(-11, -1, c));
    return m.rev([[15, 20], [15, 50]]).face(50, 1, circle(15), [keyOut]).ext(keyOut, 50, 84).face(84, 1, keyOut); })(),
  rear: (() => { const m = new Mesh, b = bolts(2.5), o = circle(66, 96);
    m.ext(o, 12, 20); b.forEach(h => m.ext(h, 12, 20, true));
    m.face(12, -1, o, [circle(50), ...b]).face(20, 1, o, [circle(56), ...b]);
    return m.rev([[56, 20], [56, 29], [54, 31], [36, 31], [36, 45], [35, 46], [28.5, 46], [27.5, 45], [27.5, 31], [20, 31], [20, 23], [50, 23], [50, 12]]); })(),
  b3: bearingRings(8.5, 17.5, -34, -24, 2.38), b3ball: ballMesh(2.38),
  b6: bearingRings(15, 27.5, 31, 44, 3.57), b6ball: ballMesh(3.57),
  screw: (() => { const m = new Mesh, h = circle(4.25, 32), s = circle(2.5, 20), x = circle(4 / Math.sqrt(3), 6);
    m.ext(h, -25, -20).ext(x, -25, -22.5, true).face(-25, -1, h, [x]).face(-22.5, -1, x).face(-20, 1, h, [s]).ext(s, -20, 20).face(20, 1, s);
    for (let z = 5; z < 20; z += 1.6) m.loop(s, z, .35);
    return m; })()
};

// Giao tuyến của khối với mặt phẳng x = 0 (sau khi xoay a quanh z và dời dx, dy, dz) → các đoạn [y,z,y,z]
function cutMesh(m, a, dx, dy, dz, out = []) {
  const c = Math.cos(a), s = Math.sin(a), t = m.tri, e = 1e-4;
  for (let i = 0; i < t.length; i += 9) {
    const x0 = c * t[i] - s * t[i + 1] + dx - e, x1 = c * t[i + 3] - s * t[i + 4] + dx - e, x2 = c * t[i + 6] - s * t[i + 7] + dx - e;
    if ((x0 > 0) === (x1 > 0) && (x1 > 0) === (x2 > 0)) continue;
    const x = [x0, x1, x2];
    for (let k = 0; k < 3; k++) {
      const j = (k + 1) % 3; if ((x[k] > 0) === (x[j] > 0)) continue;
      const f = x[k] / (x[k] - x[j]), p = i + k * 3, q = i + j * 3;
      const yp = s * t[p] + c * t[p + 1], yq = s * t[q] + c * t[q + 1];
      out.push(yp + (yq - yp) * f + dy, t[p + 2] + (t[q + 2] - t[p + 2]) * f + dz);
    }
  }
  return out;
}
