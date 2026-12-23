{
const $ = id => document.getElementById(id), stage = $("stage"), cv = $("gl"), over = $("over");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const HOME = { yaw: 3.98, pitch: .42, zoom: 1 };
const S = { ...HOME, ex: 1, exTo: 1, cut: false, run: !calm, th: 0, hover: -1, pin: -1, focus: -1 };
parts.forEach(p => p.h = 0);
const active = () => S.hover >= 0 ? S.hover : S.focus >= 0 ? S.focus : S.pin;

/* ---------- Vị trí từng khối theo góc trục vào ---------- */
function nodes() {
  const th = S.th, tc = th / 4, out = [], add = (i, m, a, x, y, z, extra) => out.push({ i, m, a, x, y, z: z + parts[i].ex * S.ex, ...extra });
  parts.forEach((p, i) => {
    if (p.id === "vit") for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * TAU / 6; add(i, "screw", 0, BOLT_R * Math.cos(a), BOLT_R * Math.sin(a), 0); }
    else if (p.id === "mat-troi") add(i, "sun", th - HALF, 0, 0, 0);
    else if (p.id === "can-dan") add(i, "carrier", tc, 0, 0, 0);
    else if (p.id === "vanh-rang") add(i, "ring", 0, 0, 0, 0);
    else if (p.id === "hanh-tinh" || p.id === "bac") for (let k = 0; k < 3; k++) {
      const f = tc + Math.PI / 2 + k * TAU / 3; // pha ăn khớp: răng bánh hành tinh lọt đúng khe bánh mặt trời
      add(i, p.mesh, f + Math.PI - Math.PI / ZP + ZS * (f - th) / ZP - HALF, CD * Math.cos(f), CD * Math.sin(f), 0);
    }
    else {
      add(i, p.mesh, 0, 0, 0, 0);
      const b = p.id === "bi-vao" ? [10, 13, -29, 2.38, th] : p.id === "bi-ra" ? [11, 21.25, 37.5, 3.57, tc] : null;
      if (b) for (let k = 0; k < b[0]; k++) { const a = b[4] * .5 * (1 - b[3] / b[1]) + Math.PI / 2 + k * TAU / b[0]; add(i, p.mesh + "ball", 0, b[1] * Math.cos(a), b[1] * Math.sin(a), b[2], { ball: b[3] }); }
    }
  });
  return out;
}
/* ---------- WebGL ---------- */
const gl = cv.getContext("webgl2", { antialias: true, stencil: true, alpha: false });
if (!gl) stage.insertAdjacentHTML("beforeend", '<p id="err">Trình duyệt này không bật WebGL2 nên không dựng được hình 3D. Danh sách và mặt cắt bên cạnh vẫn dùng được.</p>');
const COMMON = `#version 300 es
precision highp float;`, XF = `
uniform vec3 R,U,F,T;uniform vec2 A,C,K;uniform float ZK;
vec3 rot(vec3 p){return vec3(A.x*p.x-A.y*p.y,A.y*p.x+A.x*p.y,p.z);}
vec4 clip(vec3 w){return vec4((dot(w,R)-C.x)*K.x,(dot(w,U)-C.y)*K.y,-dot(w,F)*ZK,1.);}`;
const CUT = `uniform float side;in vec3 vw;void cutaway(){if(side!=0.&&vw.x*side>1e-3)discard;}`;
function program(v, f) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, COMMON + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
  gl.linkProgram(p); const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
}
let face, line, cap, buf = {}, lineBuf, pickFb, pickTex, pickZ;
function init() {
  face = program(XF + `layout(location=0) in vec3 p;out vec3 vw;void main(){vw=rot(p)+T;gl_Position=clip(vw);}`, CUT + `uniform vec4 col;out vec4 o;void main(){cutaway();o=col;}`);
  line = program(XF + `
layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec3 n1;layout(location=3) in vec3 n2;layout(location=4) in vec3 meta;
uniform vec2 px;uniform float width,scale;out vec3 vw;out float s,op;
void main(){int i=gl_VertexID;float t=(i==1||i==2||i==4)?1.:0.,e=(i==2||i==4||i==5)?1.:-1.;
if(meta.x>.5&&dot(rot(n1),F)*dot(rot(n2),F)>0.){gl_Position=vec4(2,2,2,1);return;}
vec3 wa=rot(a)+T,wb=rot(b)+T;vec4 ca=clip(wa),cb=clip(wb);vec2 d=(cb.xy-ca.xy)*px*.5;float L=length(d);d=L>1e-4?d/L:vec2(1,0);
vw=mix(wa,wb,t);vec4 c=mix(ca,cb,t);c.xy+=(vec2(-d.y,d.x)*e+d*(t*2.-1.)*.5)*width/px;c.z-=.35*ZK;s=meta.z*scale+t*L;op=meta.y;gl_Position=c;}`,
    CUT + `uniform vec3 ink,paper;uniform float alpha,dpr;uniform int dash;in float s,op;out vec4 o;
void main(){cutaway();float q=s/dpr;if(dash==1&&mod(q,7.)>4.)discard;if(dash==2){float m=mod(q,15.);if((m>8.&&m<11.)||m>12.)discard;}o=vec4(mix(paper,ink,alpha*op),1);}`);
  cap = program(XF + `layout(location=0) in vec3 p;out vec3 vw;void main(){vw=p;gl_Position=clip(p);}`,
    `in vec3 vw;uniform vec3 ink,paper;uniform float dir,alpha,tint,pitch;out vec4 o;
void main(){float c=(vw.y+dir*vw.z)/pitch,f=fwidth(c);float d=abs(fract(c)-.5);float l=1.-smoothstep(f*.45,f*1.15,d);o=vec4(mix(paper,ink,max(tint,l*alpha)),1);}`);
  for (const k in mesh) buf[k] = { t: upload(mesh[k].tri), nt: mesh[k].tri.length / 3, l: upload(mesh[k].line), nl: mesh[k].line.length / 15 };
  lineBuf = gl.createBuffer(); buf.quad = upload([0, -300, -400, 0, 300, -400, 0, -300, 400, 0, 300, 400]);
  pickFb = gl.createFramebuffer(); pickTex = gl.createTexture(); pickZ = gl.createRenderbuffer();
  gl.bindTexture(gl.TEXTURE_2D, pickTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 7, 7, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindRenderbuffer(gl.RENDERBUFFER, pickZ); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, 7, 7);
  gl.bindFramebuffer(gl.FRAMEBUFFER, pickFb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pickTex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pickZ);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
const upload = a => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); return b; };
function attribs(b, n, off = 0) {
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  for (let i = 0; i < 5; i++) {
    if (i < n) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, n > 1 ? 60 : 0, off + i * 12); } else gl.disableVertexAttribArray(i);
    gl.vertexAttribDivisor(i, n > 1 ? 1 : 0);
  }
}

/* ---------- Khung nhìn ---------- */
let W = 1, H = 1, dpr = 1, V = {};
function view() {
  const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
  const F = [cp * sy, sp, cp * cy], R = [cy, 0, -sy], U = [-sp * sy, cp, -sp * cy], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z0 = -72 - 143 * S.ex, z1 = 84 + 102 * S.ex, B = [1e9, -1e9, 1e9, -1e9];
  const e = S.ex, rims = [[-25 - 190 * e, 66], [-20 - 120 * e, 66], [20 + 140 * e, 66], [46 + 140 * e, 36], [-72 - 58 * e, 9], [84 + 38 * e, 13]];
  for (const [z, r] of rims) for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU, p = [r * Math.cos(a), r * Math.sin(a), z], x = dot(p, R), y = dot(p, U);
    B[0] = Math.min(B[0], x); B[1] = Math.max(B[1], x); B[2] = Math.min(B[2], y); B[3] = Math.max(B[3], y);
  }
  const top = dot([0, 100, (z0 + z1) / 2], U); B[3] = Math.max(B[3], top + 8);
  const small = W < 620, t = small ? 112 : 70, b = small ? 122 : 78, sc = Math.min((W - (small ? 24 : 70)) / (B[1] - B[0]), (H - t - b) / (B[3] - B[2])) * S.zoom;
  V = { F, R, U, dot, sc, cx: (B[0] + B[1]) / 2, cy: (B[2] + B[3]) / 2 + (t - b) / 2 / sc, side: S.cut ? Math.sign(F[0]) || 1 : 0 };
}
const P = p => [W / 2 + (V.dot(p, V.R) - V.cx) * V.sc, H / 2 - (V.dot(p, V.U) - V.cy) * V.sc];
function uniforms(g, pick) {
  gl.useProgram(g.p); const u = g.u; gl.uniform3fv(u.R, V.R); gl.uniform3fv(u.U, V.U); gl.uniform3fv(u.F, V.F); gl.uniform1f(u.ZK, 1 / 520);
  const w = pick ? 3.5 : W / 2, h = pick ? 3.5 : H / 2;
  gl.uniform2f(u.K, V.sc / w, V.sc / h);
  gl.uniform2f(u.C, V.cx + (pick ? (pick[0] - W / 2) / V.sc : 0), V.cy + (pick ? (H / 2 - pick[1]) / V.sc : 0));
}
function place(u, n) { gl.uniform2f(u.A, Math.cos(n.a), Math.sin(n.a)); gl.uniform3f(u.T, n.x, n.y, n.z); }
const whole = n => parts[n.i].whole;
const shown = n => !V.side || !whole(n) || n.x * V.side < 1; // trục và vít theo quy ước không bị cắt dọc
const rgb = v => { const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); c.fillStyle = getComputedStyle(document.body)[v]; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(x => x / 255); };
let ink, paper; const colors = () => { ink = rgb("color"); paper = rgb("backgroundColor"); };

function draw(N) {
  const act = active(), any = Math.max(...parts.map(p => p.h)), side = V.side, mix = t => paper.map((p, i) => p + (ink[i] - p) * t);
  gl.viewport(0, 0, cv.width, cv.height); gl.depthMask(true); gl.colorMask(true, true, true, true);
  gl.clearColor(...paper, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
  const vis = N.filter(shown), solid = n => { attribs(buf[n.m].t, 1); place(face.u, n); gl.drawArrays(gl.TRIANGLES, 0, buf[n.m].nt); };
  uniforms(face); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
  for (const n of vis) { gl.uniform1f(face.u.side, whole(n) ? 0 : side); gl.uniform4f(face.u.col, ...mix(.07 * parts[n.i].h), 1); solid(n); }
  gl.disable(gl.POLYGON_OFFSET_FILL);
  const dyn = parts.map(() => []), P0 = [0, 0, 0];
  const push = (a, x1, y1, z1, x2, y2, z2, op = 1, s = 0) => a.push(x1, y1, z1, x2, y2, z2, 0, 0, 0, 0, 0, 0, 0, op, s);
  if (side) { // nắp mặt cắt: đếm mặt trước/sau bằng stencil rồi phủ gạch chéo lên phần vật liệu
    gl.enable(gl.STENCIL_TEST);
    parts.forEach((p, i) => {
      if (p.whole) return;
      const mine = N.filter(n => n.i === i);
      gl.clear(gl.STENCIL_BUFFER_BIT); gl.colorMask(false, false, false, false); gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
      gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.INCR_WRAP); gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.DECR_WRAP);
      uniforms(face); gl.uniform1f(face.u.side, side); mine.forEach(solid);
      gl.colorMask(true, true, true, true); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
      gl.stencilFunc(gl.NOTEQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      uniforms(cap); const u = cap.u; gl.uniform3fv(u.ink, ink); gl.uniform3fv(u.paper, paper); gl.uniform1f(u.dir, p.hatch); gl.uniform1f(u.pitch, Math.max(3.2, 7 / V.sc));
      gl.uniform1f(u.alpha, act >= 0 ? .16 + .4 * p.h : .34); gl.uniform1f(u.tint, .07 * p.h);
      attribs(buf.quad, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      for (const n of mine) { const c = cutMesh(mesh[n.m], n.a, n.x, n.y, n.z); for (let k = 0; k < c.length; k += 4) push(dyn[i], 0, c[k], c[k + 1], 0, c[k + 2], c[k + 3]); }
    });
    gl.disable(gl.STENCIL_TEST);
  }
  for (const n of vis) if (n.ball) for (let k = 0; k < 28; k++) { // đường bao của viên bi luôn là vòng tròn hướng về người xem
    const q = t => [0, 1, 2].map(j => [n.x, n.y, n.z][j] + n.ball * (V.R[j] * Math.cos(t) + V.U[j] * Math.sin(t))); push(dyn[n.i], ...q(k / 28 * TAU), ...q((k + 1) / 28 * TAU)); }
  const axes = []; { const e = S.ex; push(axes, 0, 0, -90 - 143 * e, 0, 0, 102 + 102 * e);
    if (e > .05) for (const n of N) if (parts[n.i].id === "hanh-tinh") push(axes, n.x, n.y, -20 - 48 * e, n.x, n.y, 20 + 28 * e);
    if (e > .05) for (const n of N) if (n.m === "screw") push(axes, n.x, n.y, -30 - 190 * e, n.x, n.y, 24 + 142 * e); }
  const all = [], start = dyn.map(d => { const s = all.length; for (const v of d) all.push(v); return s; }), ax = all.length; all.push(...axes);
  gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.DYNAMIC_DRAW);
  uniforms(line); const u = line.u;
  gl.uniform3fv(u.ink, ink); gl.uniform3fv(u.paper, paper); gl.uniform2f(u.px, cv.width, cv.height); gl.uniform1f(u.dpr, dpr); gl.uniform1f(u.scale, V.sc * dpr); gl.uniform1f(u.width, Math.max(1.15, 1.1 * dpr));
  const free = { a: 0, x: 0, y: 0, z: 0 };
  const lines = (i, alpha) => {
    gl.uniform1f(u.alpha, alpha);
    for (const n of vis) if (n.i === i) { gl.uniform1f(u.side, whole(n) ? 0 : side); attribs(buf[n.m].l, 5); place(u, n); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, buf[n.m].nl); }
    if (dyn[i].length) { gl.uniform1f(u.side, side); place(u, free); attribs(lineBuf, 5, start[i] * 4); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, dyn[i].length / 15); }
  };
  const order = parts.map((_, i) => i).sort((a, b) => parts[a].h - parts[b].h);
  gl.uniform1i(u.dash, 2); gl.uniform1f(u.alpha, .3); gl.uniform1f(u.side, 0); place(u, free); attribs(lineBuf, 5, ax * 4); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, axes.length / 15);
  for (const i of order) if (parts[i].h > .02) { gl.depthFunc(gl.GREATER); gl.depthMask(false); gl.uniform1i(u.dash, 1); lines(i, .3 * parts[i].h); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); }
  gl.uniform1i(u.dash, 0);
  for (const i of order) lines(i, .86 - .64 * any * (1 - parts[i].h) + .14 * parts[i].h);
}
function pick(x, y) {
  if (!gl) return -1;
  gl.bindFramebuffer(gl.FRAMEBUFFER, pickFb); gl.viewport(0, 0, 7, 7); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  uniforms(face, [x, y]);
  for (const n of nodes().filter(shown)) { gl.uniform1f(face.u.side, whole(n) ? 0 : V.side); gl.uniform4f(face.u.col, n.i / 255, 0, 0, 1); attribs(buf[n.m].t, 1); place(face.u, n); gl.drawArrays(gl.TRIANGLES, 0, buf[n.m].nt); }
  const d = new Uint8Array(196); gl.readPixels(0, 0, 7, 7, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const c = [24, 23, 25, 17, 31, 8, 12, 36, 40].map(k => d[k * 4]).find(v => v < 255); return c === undefined ? -1 : c;
}

/* ---------- Lớp chú thích: số chi tiết, đường dóng, kích thước ---------- */
const L2 = (a, b, c = "s") => `<path class="${c}" d="M${a.map(v => v.toFixed(1))}L${b.map(v => v.toFixed(1))}"/>`;
function dimension(a, b, off, text) { // a, b: điểm chứng 3D; off: hướng dóng 3D
  const A = P(a), B = P(b), A2 = P(a.map((v, i) => v + off[i])), B2 = P(b.map((v, i) => v + off[i])), d = [B2[0] - A2[0], B2[1] - A2[1]], len = Math.hypot(...d);
  if (len < 3) return "";
  const u = d.map(v => v / len), ov = (p, q) => { const e = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...e) || 1; return [q[0] + e[0] / l * 6, q[1] + e[1] / l * 6]; };
  const m = [(A2[0] + B2[0]) / 2, (A2[1] + B2[1]) / 2], gap = 8 + text.length * 3.8, tick = p => L2([p[0] - 4, p[1] + 4], [p[0] + 4, p[1] - 4], "p");
  let s = L2(A, ov(A, A2), "d") + L2(B, ov(B, B2), "d") + tick(A2) + tick(B2);
  if (len > gap * 2 + 12) s += L2(A2, [m[0] - u[0] * gap, m[1] - u[1] * gap], "d") + L2([m[0] + u[0] * gap, m[1] + u[1] * gap], B2, "d") + `<text x="${m[0]}" y="${m[1] + 4.5}" text-anchor="middle">${text}</text>`;
  else { const q = [B2[0] + u[0] * 14, B2[1] + u[1] * 14]; s += L2(A2, q, "d") + `<text x="${q[0] + u[0] * 6}" y="${q[1] + 4.5}" text-anchor="${u[0] < 0 ? "end" : "start"}">${text}</text>`; }
  return s;
}
function overlay(N) {
  const act = active(); let s = "";
  const pt = parts.map((p, i) => { const n = N.filter(n => n.i === i && !n.ball).sort((a, b) => b.y - a.y)[0], own = p.axis === CD; // chi tiết lặp lại: chọn cái ở cao nhất
    const a = own ? [n.x, n.y + p.anchor[1], n.z + p.anchor[2]] : [0, p.anchor[1], p.anchor[2] + p.ex * S.ex]; return { i, n, a, z: a[2] }; });
  const row = pt.slice().sort((a, b) => a.z - b.z || a.i - b.i), pz = Math.hypot(V.R[2], V.U[2]) * V.sc, gap = 27 / Math.max(pz, .3);
  for (let k = 0; k < 60; k++) for (let j = 1; j < row.length; j++) { const d = gap - (row[j].z - row[j - 1].z); if (d > 0) { row[j].z += d / 2; row[j - 1].z -= d / 2; } }
  for (const r of row) {
    const on = r.i === act, c = P([0, 98, r.z]), a = P(r.a), d = [a[0] - c[0], a[1] - c[1]], l = Math.hypot(...d) || 1, dim = act >= 0 && !on;
    s += `<g opacity="${dim ? .35 : 1}">` + L2([c[0] + d[0] / l * 11, c[1] + d[1] / l * 11], a, on ? "p" : "s") + `<circle cx="${a[0]}" cy="${a[1]}" r="1.8" fill="var(--ink)"/><circle cx="${c[0]}" cy="${c[1]}" r="11" stroke="var(--ink)" fill="${on ? "var(--ink)" : "var(--paper)"}"/><text x="${c[0]}" y="${c[1] + 4.5}" text-anchor="middle" style="stroke:none;${on ? "fill:var(--paper)" : ""}">${r.i + 1}</text></g>`;
    if (on) { const p = parts[r.i], t = p.short || p.name, rise = V.R[2] * V.U[2] > 0, w = t.length * 8 + 12, left = rise ? c[0] - w > 0 : c[0] + w > W; s += `<text style="font-size:16px" x="${c[0] + (left ? 10 : -10)}" y="${c[1] - 19}" text-anchor="${left ? "end" : "start"}">${t}</text>`; }
  }
  if (act >= 0) {
    const p = parts[act], n = pt[act].n, base = p.axis ? [n.x, n.y] : [0, 0], z = n.z;
    for (const d of p.dims) {
      if (d[0] === "D") { const zz = z + d[1], s0 = V.R[0] >= 0 ? 1 : -1; s += dimension([base[0], base[1] - d[2], zz], [base[0], base[1] + d[2], zz], [(-s0) * d[3], 0, 0], d[4]); }
      else { const y = base[1] - d[2]; s += dimension([base[0], y, z + d[3]], [base[0], y, z + d[4]], [0, -16, 0], d[5]); }
    }
  }
  over.innerHTML = s;
}

/* ---------- Bảng bên: hình chiếu + mặt cắt A–A, sinh từ cùng lưới 3D ---------- */
const path = (l, X, Y) => "M" + l.map(p => X(p[0]).toFixed(2) + " " + Y(p[1]).toFixed(2)).join("L") + "Z";
function figure(p) {
  const pts = p.front.flat(), R = Math.max(...pts.map(q => Math.hypot(...q))), c = cutMesh(mesh[p.mesh], 0, 0, 0, 0);
  if (mesh[p.mesh + "ball"]) { const b = p.mesh === "b3" ? [13, -29] : [21.25, 37.5]; for (const s of [1, -1]) cutMesh(mesh[p.mesh + "ball"], 0, 0, s * b[0], b[1], c); }
  let z0 = 1e9, z1 = -1e9; for (let i = 1; i < c.length; i += 2) { z0 = Math.min(z0, c[i]); z1 = Math.max(z1, c[i]); }
  const L = z1 - z0, k = Math.min(150 / (2 * R), 238 / (2 * R + L), 9), h = 2 * R * k, w = h + 44 + L * k, x0 = (336 - w - 26) / 2 + 4, cy = 24 + h / 2, cx = x0 + h / 2, sx = x0 + h + 44, sz = sx + L * k, by = cy + h / 2;
  const X = v => cx + v * k, Y = v => cy - v * k, Zx = v => sx + (v - z0) * k, n = v => String(Math.round(v * 10) / 10).replace(".", ",");
  let s = L2([x0 - 10, cy], [cx + h / 2 + 10, cy], "c") + L2([cx, cy - h / 2 - 10], [cx, by + 10], "c") + L2([sx - 10, cy], [sz + 10, cy], "c");
  for (const l of p.front) s += `<path class="p" d="${path(l, X, Y)}"/>`;
  for (const r of p.pcd || []) s += `<circle class="c" cx="${cx}" cy="${cy}" r="${r * k}"/>`;
  s += L2([cx + 8, cy - h / 2], [sx - 6, cy - h / 2], "h") + L2([cx + 8, by], [sx - 6, by], "h");
  let o = ""; for (let i = 0; i < c.length; i += 4) o += `M${Zx(c[i + 1]).toFixed(2)} ${Y(c[i]).toFixed(2)}L${Zx(c[i + 3]).toFixed(2)} ${Y(c[i + 2]).toFixed(2)}`;
  s += `<path class="p" stroke-linecap="round" d="${o}"/>`;
  if (p.hatch) { // gạch chéo: giao từng đường 45° với biên mặt cắt, tô theo cặp chẵn lẻ
    let g = ""; const st = 5 / k, q = p.hatch, f = (y, z) => y + q * z;
    for (let v = -R - 90 - st * .37; v < R + 90; v += st) {
      const hit = []; for (let i = 0; i < c.length; i += 4) { const a = f(c[i], c[i + 1]) - v, b = f(c[i + 2], c[i + 3]) - v; if ((a > 0) !== (b > 0)) { const t = a / (a - b); hit.push([c[i + 1] + (c[i + 3] - c[i + 1]) * t, c[i] + (c[i + 2] - c[i]) * t]); } }
      hit.sort((a, b) => a[0] - b[0]); for (let i = 0; i + 1 < hit.length; i += 2) g += `M${Zx(hit[i][0]).toFixed(1)} ${Y(hit[i][1]).toFixed(1)}L${Zx(hit[i + 1][0]).toFixed(1)} ${Y(hit[i + 1][1]).toFixed(1)}`;
    } s += `<path class="h" d="${g}"/>`;
  }
  const tick = (x, y) => L2([x - 4, y + 4], [x + 4, y - 4], "d"), dx = sz + 18, dy = by + 18, len = L * k, wide = len > 40;
  s += L2([sz + 4, cy - h / 2], [dx + 5, cy - h / 2]) + L2([sz + 4, by], [dx + 5, by]) + L2([dx, cy - h / 2], [dx, cy - 22]) + L2([dx, cy + 22], [dx, by]) + tick(dx, cy - h / 2) + tick(dx, by) + `<text transform="translate(${dx + 4} ${cy}) rotate(-90)" text-anchor="middle">Ø${n(2 * R)}</text>`;
  s += L2([sx, by + 4], [sx, dy + 5]) + L2([sz, by + 4], [sz, dy + 5]) + tick(sx, dy) + tick(sz, dy) + (wide ? L2([sx, dy], [(sx + sz) / 2 - 14, dy]) + L2([(sx + sz) / 2 + 14, dy], [sz, dy]) : L2([sx, dy], [sz, dy])) + `<text x="${(sx + sz) / 2}" y="${wide ? dy + 4 : dy + 17}" text-anchor="middle">${n(L)}</text>`;
  s += `<text x="${Math.max(cx, 46)}" y="${dy + 17}" text-anchor="middle" opacity=".72">Nhìn từ đầu vào</text>` + `<text x="${(sx + sz) / 2}" y="12" text-anchor="middle" opacity=".72">Cắt A–A</text>`;
  for (const [z, r] of p.steps || []) s += L2([Zx(z), Y(r)], [Zx(z), Y(-r)], "p"); // trục và vít để nguyên, không gạch chéo
  return `<svg id="fig" viewBox="0 0 336 ${(dy + 24).toFixed(0)}" role="img" aria-label="Hình chiếu và mặt cắt: ${p.name}">${s}</svg>`;
}
function train() { // trạng thái mặc định: mặt bằng ăn khớp
  const k = 1.62, X = v => 168 + v * k, Y = v => 100 - v * k, rot = (l, a, x = 0, y = 0) => l.map(p => [p[0] * Math.cos(a) - p[1] * Math.sin(a) + x, p[0] * Math.sin(a) + p[1] * Math.cos(a) + y]);
  const f = i => Math.PI / 2 + i * TAU / 3; let s = `<path class="p" d="${path(ringLoop, X, Y)}"/><path class="p" d="${path(rot(sunLoop, -HALF), X, Y)}"/>`;
  for (let i = 0; i < 3; i++) { const [x, y] = pinAt(i); s += `<path class="p" d="${path(rot(planetLoop, f(i) + Math.PI - Math.PI / ZP + f(i) - HALF, x, y), X, Y)}"/><circle class="s" cx="${X(x)}" cy="${Y(y)}" r="${6 * k}"/><circle class="c" cx="${X(x)}" cy="${Y(y)}" r="${18 * k}"/>` + L2([X(0), Y(0)], [X(x), Y(y)], "c"); }
  for (const r of [18, 54]) s += `<circle class="c" cx="168" cy="100" r="${r * k}"/>`;
  const call = (x, y, tx, t, e) => L2([x, y], [tx, y], "s") + `<text x="${tx + (e ? 5 : -5)}" y="${y + 4}" text-anchor="${e ? "start" : "end"}">${t}</text>`;
  s += call(X(-52), 100, 66, "54 răng", 0) + call(X(49), Y(-18), 276, "18 răng", 1) + call(X(20), 100, 276, "18 răng", 1);
  return `<svg id="fig" viewBox="0 0 336 200" role="img" aria-label="Mặt trời 18 răng, ba hành tinh 18 răng, vành răng 54 răng">${s}</svg>`;
}
let shownPart = -2;
function info() {
  const i = active(); if (i === shownPart) return; shownPart = i;
  const p = parts[i], rows = p ? p.spec : [["Tỉ số truyền", "1 + 54 ÷ 18 = 4"], ["Mô đun, góc áp lực", "2 mm, 20°"], ["Vỏ", "Ø132 × 82"], ["Trục vào, trục ra", "Ø14, Ø25"]];
  $("info").innerHTML = `<h2>${p ? p.name : "Cách tạo ra tỉ số 4:1"}</h2>${p ? figure(p) : train()}<p>${p ? p.text : "Bánh mặt trời dẫn động, vành răng đứng yên. Ba bánh hành tinh lăn ở giữa và kéo cần dẫn: trục vào quay bốn vòng thì trục ra quay một vòng, cùng chiều."}</p><dl>${rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join("")}</dl>`;
  [...$("list").querySelectorAll("button")].forEach((b, k) => { b.classList.toggle("on", k === i); b.setAttribute("aria-pressed", k === S.pin); });
}
const refresh = () => { shownPart = -2; info(); wake(); };

/* ---------- Vòng lặp ---------- */
let raf = 0, last = 0, warm = 0, mouse = null;
const wake = () => { warm = 3; if (!raf) raf = requestAnimationFrame(tick); };
function tick(t) {
  raf = 0; const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; let busy = false;
  if (mouse) { const m = mouse; mouse = null; view(); S.hover = pick(...m); // cần khung nhìn trước khi dò, kể cả ở khung hình đầu tiên
    cv.classList.toggle("on", S.hover >= 0); info(); }
  const act = active();
  if (S.run) { S.th += dt * (act >= 0 ? .35 : .9); busy = true; }
  const ease = calm ? 1 : 1 - Math.exp(-dt * 9), near = (v, to) => Math.abs(to - v) < .002 ? to : (busy = true, v + (to - v) * ease);
  S.ex = near(S.ex, S.exTo); parts.forEach((p, i) => p.h = near(p.h, i === act ? 1 : 0));
  view(); const N = nodes(); if (gl) draw(N); overlay(N);
  if ((busy || --warm > 0) && !document.hidden) raf = requestAnimationFrame(tick);
}
function size() { W = stage.clientWidth; H = stage.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2.5); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); wake(); }

/* ---------- Tương tác ---------- */
$("list").innerHTML = parts.map((p, i) => `<li><button type="button" id="part-${p.id}" data-i="${i}"><span>${i + 1}</span><span>${p.short || p.name}</span><span>×${p.qty}</span></button></li>`).join("");
$("list").addEventListener("pointerover", e => { const b = e.target.closest("button"); if (b && e.pointerType === "mouse") { S.hover = +b.dataset.i; info(); wake(); } });
$("list").addEventListener("pointerleave", () => { S.hover = -1; info(); wake(); });
$("list").addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) { S.focus = +e.target.dataset.i; info(); wake(); } });
$("list").addEventListener("focusout", () => { S.focus = -1; info(); wake(); });
$("list").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { const i = +b.dataset.i; S.pin = S.pin === i ? -1 : i; refresh(); } });
const ptr = new Map; let moved = 0, spread = 0;
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const zoom = f => { S.zoom = Math.min(5, Math.max(.6, S.zoom * f)); wake(); };
cv.addEventListener("pointerdown", e => { ptr.set(e.pointerId, at(e)); cv.setPointerCapture(e.pointerId); if (ptr.size === 1) moved = 0; spread = 0; cv.classList.add("drag"); });
cv.addEventListener("pointermove", e => {
  const p = at(e), o = ptr.get(e.pointerId);
  if (!o) { if (e.pointerType === "mouse") { mouse = p; wake(); } return; }
  ptr.set(e.pointerId, p);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (spread) zoom(d / spread); spread = d; moved = 99; return; }
  const dx = p[0] - o[0], dy = p[1] - o[1]; moved += Math.abs(dx) + Math.abs(dy);
  if (moved > 4) { S.yaw -= dx * .008; S.pitch = Math.min(1.35, Math.max(-1.35, S.pitch + dy * .008)); wake(); }
});
const up = e => { if (!ptr.delete(e.pointerId)) return; spread = 0; if (!ptr.size) cv.classList.remove("drag");
  if (e.type === "pointerup" && moved <= 4 && !ptr.size) { const i = pick(...at(e)); S.pin = i === S.pin ? -1 : i; if (e.pointerType !== "mouse") S.hover = -1; refresh(); } };
cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
cv.addEventListener("pointerleave", () => { mouse = null; S.hover = -1; info(); wake(); });
cv.addEventListener("wheel", e => { if (innerWidth <= 1000 && !e.ctrlKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015)); }, { passive: false });
cv.addEventListener("keydown", e => { const k = { ArrowLeft: [.1, 0], ArrowRight: [-.1, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key];
  if (k) { S.yaw += k[0]; S.pitch = Math.min(1.35, Math.max(-1.35, S.pitch + k[1])); } else if (e.key === "+" || e.key === "=") zoom(1.15); else if (e.key === "-") zoom(1 / 1.15); else return; e.preventDefault(); wake(); });
addEventListener("keydown", e => { if (e.key === "Escape") { S.pin = -1; refresh(); } });
const sync = () => { $("cut").setAttribute("aria-pressed", S.cut); $("run").setAttribute("aria-pressed", S.run); wake(); };
$("ex").addEventListener("input", e => { S.exTo = e.target.value / 100; wake(); });
$("cut").onclick = () => { S.cut = !S.cut; if (S.cut && S.exTo > .5) { S.exTo = 0; $("ex").value = 0; } sync(); };
$("run").onclick = () => { S.run = !S.run; sync(); };
$("reset").onclick = () => { Object.assign(S, HOME, { exTo: 1, cut: false, pin: -1, hover: -1 }); $("ex").value = 100; refresh(); sync(); };

const boot = () => { if (gl) { init(); colors(); } size(); };
cv.addEventListener("webglcontextlost", e => e.preventDefault()); cv.addEventListener("webglcontextrestored", () => { buf = {}; boot(); });
const stageSize = new ResizeObserver(size); stageSize.observe(stage);
const recolor = () => { if (gl) colors(); wake(); };
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);
const theme = new MutationObserver(recolor); theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
document.addEventListener("visibilitychange", wake);
boot(); sync(); info();
}
