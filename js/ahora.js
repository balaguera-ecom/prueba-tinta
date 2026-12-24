/* Copia exacta de la tinta del Cuaderno 1.2.2 (js/ink.js, commit 3021737): solo la parte de los trazos.
   Es la tinta «A» de la prueba, para comparar con las nuevas sin tocar la app. */
/* Dibujo: trazos con textura, papel, plantillas, notas adhesivas, fotos, flechas y zonas. */

export const PI2 = Math.PI * 2;
export const PENS = ['pluma', 'boli', 'lapiz', 'marcador', 'pincel'];
export const TOOL_DEF = {
  pluma: { n: 'Pluma', c: '#1b1b1f', w: 3.5 },
  boli: { n: 'Bolígrafo', c: '#2346d8', w: 2.6 },
  lapiz: { n: 'Lápiz', c: '#4a4d57', w: 5 },
  marcador: { n: 'Marcador', c: '#ffe14d', w: 7 },
  pincel: { n: 'Pincel', c: '#d7263d', w: 6 },
  goma: { n: 'Borrador', w: 10, g: 'trazo' },
  lazo: { n: 'Lazo' },
  nota: { n: 'Adhesiva', c: '#fde68a' },
  flecha: { n: 'Flecha', c: '#3b3f4a', w: 3 },
  zona: { n: 'Zona' },
  mano: { n: 'Mover' }
};
export const COLORS = ['#1b1b1f', '#5b6070', '#2346d8', '#1a2a6c', '#129c9c', '#1f7a4c', '#d7263d', '#e0457b', '#f08a24', '#7a4b2a', '#6b3fa0', '#ffffff'];
export const HL = ['#ffe14d', '#9ef0c0', '#ffb3d1', '#a9d4ff', '#ffc58a', '#d9c2ff'];
export const NOTE_COLORS = ['#fde68a', '#bbf7d0', '#fbcfe8', '#bfdbfe', '#fed7aa', '#ddd6fe'];
export const PAPER_BG = '#fdfcf8', DESK = '#e7e3d9';
export const HAND_FONT = "'Noteworthy', 'Bradley Hand', 'Segoe Print', 'Comic Sans MS', cursive";
export const UI_FONT = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', system-ui, sans-serif";
export const LINE0 = 150, LINE_STEP = 36, MARGIN_X = 80;

export function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/* ---- trazos ----
   Cada trazo es UNA sola figura: círculos a lo largo del recorrido, unidos por sus tangentes
   (cápsulas), que se rellena de una vez. Así el borde queda liso a cualquier zoom, sin costuras,
   sin huecos en las curvas cerradas y sin partes más oscuras donde el trazo se cruza consigo mismo. */
export function wAt(s, i, P = s.p, a = null) {
  const p = P[i], q = P[i - 1] || p, pr = p[2];
  switch (s.t) {
    case 'pluma': { if (a == null) a = Math.atan2(p[1] - q[1], p[0] - q[0]); const nib = .4 + .6 * Math.abs(Math.sin(a - Math.PI / 4)); return s.w * (.45 + .9 * pr) * nib + .5; }
    case 'boli': return s.w * (.72 + .4 * pr);
    case 'pincel': { const tap = Math.min(1, (i + 1 + (s.off || 0)) / 6); return s.w * (.12 + 1.9 * pr ** 1.4) * tap + .4; }
    default: return s.w;
  }
}
function path(c, P) {
  c.beginPath(); c.moveTo(P[0][0], P[0][1]);
  if (P.length === 1) { c.lineTo(P[0][0] + .01, P[0][1]); return; }
  for (let i = 1; i < P.length - 1; i++) { const m = mid(P[i], P[i + 1]); c.quadraticCurveTo(P[i][0], P[i][1], m[0], m[1]); }
  const L = P[P.length - 1]; c.lineTo(L[0], L[1]);
}
/* Safari en el iPad puede entregar la posición del Pencil redondeada a píxeles enteros: la línea
   queda en escalones y la pluma, que cambia de grosor según la dirección, sale dentada (se ve
   «pixelada»). Si los puntos de un trazo vienen en esa cuadrícula, se suaviza el recorrido unos
   dos píxeles; los trazos que llegan con decimales se dibujan igual que siempre. Las puntas no se mueven. */
const CLEAN = new WeakMap();   /* cada trazo se limpia una vez; el que se está escribiendo, en cada cuadro */
function cleanPts(P) {
  const n0 = P.length; if (n0 < 4) return P;
  const c = CLEAN.get(P);
  if (c && c.n === n0 && c.last === P[n0 - 1]) return c.Q;
  const Q = clean(P);
  CLEAN.set(P, { n: n0, last: P[n0 - 1], Q });
  return Q;
}
function clean(P) {
  /* sin los puntos repetidos (el Pencil quieto en el mismo píxel) */
  const n0 = P.length, A = [P[0]];
  for (let i = 1; i < n0; i++) {
    const p = P[i], l = A[A.length - 1];
    if (p[0] !== l[0] || p[1] !== l[1]) A.push(p);
    else if (p[2] > l[2]) A[A.length - 1] = [l[0], l[1], p[2], p[3]];
  }
  /* los saltos de un punto al siguiente, en x y en y (los ejes que no se movieron no cuentan) */
  const n = A.length, D = new Float64Array(2 * n); let nd = 0;
  for (let i = 1; i < n; i++) {
    const dx = Math.abs(A[i][0] - A[i - 1][0]), dy = Math.abs(A[i][1] - A[i - 1][1]);
    if (dx > .05) D[nd++] = dx;
    if (dy > .05) D[nd++] = dy;
  }
  if (nd < 8) return P;
  const d = D.subarray(0, nd).sort();
  /* en escalones, ningún salto es menor que un píxel de pantalla (medido en la hoja) y todos son
     múltiplos de él; con decimales hay saltos chiquitos y de todos los tamaños */
  let q = d[nd * .05 | 0], sq = 0, nq = 0;
  for (let i = 0; i < nd && d[i] <= q + .12; i++) if (d[i] >= q - .12) { sq += d[i]; nq++; }
  q = sq / nq;
  if (q < .45) return P;
  let ok = 0, tot = 0;
  for (let i = 0; i < nd; i++) { const v = d[i], m = Math.round(v / q); if (m > 8) break; tot++; if (m >= 1 && Math.abs(v - m * q) <= .1 + .02 * m) ok++; }
  if (tot < 8 || ok < tot * .85) return P;
  return smoothArc(A, Math.min(4, q * 3));
}
/* promedia cada punto con los que tiene a menos de r a lo largo del trazo (dos veces, para que
   quede bien redondo); cerca de las puntas la ventana se achica, así empieza y termina donde estaba */
function smoothArc(A, r) {
  const n = A.length, L = new Float64Array(n), X = new Float64Array(n), Y = new Float64Array(n), X2 = new Float64Array(n), Y2 = new Float64Array(n);
  for (let i = 0; i < n; i++) { X[i] = A[i][0]; Y[i] = A[i][1]; if (i) L[i] = L[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]); }
  const T = L[n - 1];
  const pass = (sx, sy, ox, oy) => {
    ox[0] = sx[0]; oy[0] = sy[0]; ox[n - 1] = sx[n - 1]; oy[n - 1] = sy[n - 1];
    for (let i = 1, a = 0, b = 0; i < n - 1; i++) {
      const w = Math.min(r, L[i], T - L[i]);
      if (w < 1e-6) { ox[i] = sx[i]; oy[i] = sy[i]; continue; }
      while (L[a] < L[i] - w) a++;
      if (b < i) b = i;
      while (b + 1 < n && L[b + 1] <= L[i] + w) b++;
      let ax = 0, ay = 0, aw = 0; const iw = 1 / w;
      for (let j = a; j <= b; j++) { const u = (L[j] - L[i]) * iw, k = 1 - u * u; ax += sx[j] * k; ay += sy[j] * k; aw += k; }
      ox[i] = ax / aw; oy[i] = ay / aw;
    }
  };
  pass(X, Y, X2, Y2); pass(X2, Y2, X, Y);
  const Q = new Array(n); Q[0] = A[0]; Q[n - 1] = A[n - 1];
  for (let i = 1; i < n - 1; i++) Q[i] = [X[i], Y[i], A[i][2], A[i][3]];
  return Q;
}
/* qué tan acostado va el Pencil: 1 = normal; más = trazo más ancho y más claro, como al sombrear */
const tiltK = q => 1 + Math.max(0, (.8 - (q[3] ?? 1.4)) / .8) * 2.6;
function radii(s, P) {
  const n = P.length, R = new Float32Array(n);
  if (s.t === 'marcador') { R.fill(s.w * 1.6); return R; }
  if (s.t === 'lapiz') for (let i = 0; i < n; i++) R[i] = s.w * (.26 + .34 * P[i][2]) * tiltK(P[i]) / 2 + .25;
  else if (s.t === 'pluma') {
    /* la plumilla sigue la dirección de los últimos 2,5 de recorrido, no la del punto anterior:
       entre dos muestras seguidas la dirección es casi puro ruido */
    for (let i = 0, j = 0; i < n; i++) {
      while (j + 1 < i && Math.hypot(P[i][0] - P[j + 1][0], P[i][1] - P[j + 1][1]) >= 2.5) j++;
      R[i] = wAt(s, i, P, i ? Math.atan2(P[i][1] - P[j][1], P[i][0] - P[j][0]) : 0) / 2;
    }
  }
  else for (let i = 0; i < n; i++) R[i] = wAt(s, i, P) / 2;
  /* suaviza los saltos de presión de un punto al siguiente */
  for (let k = s.t === 'pluma' ? 3 : 2; k > 0 && n > 2; k--) { let prev = R[0]; for (let i = 1; i < n - 1; i++) { const cur = R[i]; R[i] = (prev + 2 * cur + R[i + 1]) / 4; prev = cur; } }
  return R;
}
/* recorrido suavizado (curvas por los puntos medios, como siempre) en pasos cortos: x, y, radio */
function spine(P, R, step, minD, turn) {
  const Q = [P[0]], QR = [R[0]];
  for (let i = 1; i < P.length; i++) {
    const l = Q[Q.length - 1];
    if (i === P.length - 1 || Math.hypot(P[i][0] - l[0], P[i][1] - l[1]) >= minD) { Q.push(P[i]); QR.push(R[i]); }
    else if (R[i] > QR[QR.length - 1]) QR[QR.length - 1] = R[i];
  }
  const n = Q.length, S = [Q[0][0], Q[0][1], QR[0]];
  if (n === 1) return S;
  let ax = Q[0][0], ay = Q[0][1], ar = QR[0];
  for (let i = 1; i < n - 1; i++) {
    const cx = Q[i][0], cy = Q[i][1], cr = QR[i], bx = (cx + Q[i + 1][0]) / 2, by = (cy + Q[i + 1][1]) / 2, br = (cr + QR[i + 1]) / 2;
    const ux = cx - ax, uy = cy - ay, vx = bx - cx, vy = by - cy, ang = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy));
    const m = Math.max(1, Math.ceil((Math.hypot(ux, uy) + Math.hypot(vx, vy)) / step), Math.ceil(ang / turn));
    for (let j = 1; j <= m; j++) { const t = j / m, u = 1 - t, a = u * u, b = 2 * u * t, d = t * t; S.push(a * ax + b * cx + d * bx, a * ay + b * cy + d * by, a * ar + b * cr + d * br); }
    ax = bx; ay = by; ar = br;
  }
  const L = Q[n - 1], lr = QR[n - 1], m = Math.max(1, Math.ceil(Math.hypot(L[0] - ax, L[1] - ay) / step));
  for (let j = 1; j <= m; j++) { const t = j / m; S.push(ax + (L[0] - ax) * t, ay + (L[1] - ay) * t, ar + (lr - ar) * t); }
  return S;
}
/* todas las cápsulas giran en el mismo sentido: al rellenar quedan unidas en una sola forma */
function capsules(c, S) {
  c.beginPath();
  const n = S.length / 3;
  if (n === 1) { c.moveTo(S[0] + S[2], S[1]); c.arc(S[0], S[1], S[2], 0, PI2); return; }
  for (let i = 1; i < n; i++) {
    const ax = S[i * 3 - 3], ay = S[i * 3 - 2], ra = S[i * 3 - 1], bx = S[i * 3], by = S[i * 3 + 1], rb = S[i * 3 + 2];
    const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
    if (d <= Math.abs(ra - rb) + 1e-4) { const A = ra >= rb, x = A ? ax : bx, y = A ? ay : by, r = A ? ra : rb; c.moveTo(x + r, y); c.arc(x, y, r, 0, PI2); continue; }
    const th = Math.atan2(dy, dx), ph = Math.acos((ra - rb) / d);
    c.moveTo(ax + ra * Math.cos(th + ph), ay + ra * Math.sin(th + ph));
    c.arc(ax, ay, ra, th + ph, th + PI2 - ph);
    c.arc(bx, by, rb, th - ph, th + ph);
    c.closePath();
  }
}
/* grano del lápiz: ruido fino con manchas suaves, del color del lápiz; un patrón por color */
const GRAIN = new Map();
function grainPattern(c, color) {
  let p = GRAIN.get(color); if (p) return p;
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const x = cv.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 1, 1);
  const [r, g, b] = x.getImageData(0, 0, 1, 1).data;
  const rnd = rng(1234567), lo = 32, L = new Float32Array(lo * lo).map(rnd), F = new Float32Array(N * N).map(rnd);
  const at = (i, j) => L[((j + lo) % lo) * lo + ((i + lo) % lo)], sm = t => t * t * (3 - 2 * t);
  const img = x.createImageData(N, N), D = img.data;
  for (let y = 0; y < N; y++) for (let X = 0; X < N; X++) {
    const u = X / N * lo, v = y / N * lo, i = Math.floor(u), j = Math.floor(v), fu = sm(u - i), fv = sm(v - j);
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * fu, bb = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fu;
    const o = (y * N + X) * 4; D[o] = r; D[o + 1] = g; D[o + 2] = b;
    D[o + 3] = Math.round(Math.max(0, Math.min(1, .1 + .72 * F[y * N + X] + .38 * (a + (bb - a) * fv))) * 255);
  }
  x.putImageData(img, 0, 0);
  p = c.createPattern(cv, 'repeat'); GRAIN.set(color, p); return p;
}
export function drawStroke(c, s, fast = false) {
  if (!s.p || !s.p.length) return;
  const P = cleanPts(s.p);
  c.save();
  /* muy alejado (miniaturas, vista de lejos): una línea simple basta */
  if (fast && s.t !== 'marcador') {
    c.strokeStyle = s.c; c.lineCap = 'round'; c.lineJoin = 'round';
    if (s.t === 'lapiz') { c.globalAlpha = .7; c.lineWidth = s.w * .8; } else c.lineWidth = s.w * (s.t === 'pincel' ? 1.1 : .95);
    path(c, P); c.stroke(); c.restore(); return;
  }
  const t = c.getTransform(), k = Math.hypot(t.a, t.b) || 1, R = radii(s, P);
  if (s.t === 'marcador') {
    capsules(c, spine(P, R, Math.max(2 / k, R[0] * .45), Math.max(.9 / k, R[0] * .2), .12));
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = .45; c.fillStyle = s.c;
  } else {
    capsules(c, spine(P, R, Math.max(.12, Math.min(3, 2 / k)), Math.min(1.2, .9 / k), .25));
    if (s.t === 'lapiz') {
      let a = 0; for (const q of P) a += (.6 + .4 * q[2]) / Math.sqrt(tiltK(q));
      const g = grainPattern(c, s.c), z = 1.15 / k;
      g.setTransform(new DOMMatrix([z, 0, 0, z, 0, 0]));
      c.globalAlpha = Math.min(1, a / P.length); c.fillStyle = g;
    } else c.fillStyle = s.c;
  }
  c.fill(); c.restore();
}

export { capsules };
