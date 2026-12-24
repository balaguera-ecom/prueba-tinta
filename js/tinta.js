/* Prueba de tinta: las tres tintas sobre la misma hoja, y lo que Safari entrega del Apple Pencil.
   No guarda nada, no envía nada y no usa el almacenamiento del navegador: lo escrito vive solo en
   esta pestaña y se borra al cerrarla. */
import { drawStroke, capsules, TOOL_DEF, PAPER_BG, LINE_STEP, MARGIN_X } from './ahora.js?v=3';
import { Recorrido, drawB, drawC, escalon, fijar, contorno } from './motores.js?v=3';

const VERSION = 'v3';
const $ = id => document.getElementById(id);
const hoja = $('hoja'), cvP = $('c-papel'), cvT = $('c-tinta'), cvV = $('c-vivo'), pista = $('pista');
const cP = cvP.getContext('2d', { alpha: false }), cT = cvT.getContext('2d'), cV = cvV.getContext('2d');

/* empieza con la que eligió Andrés: C con suavizado «poco» */
const ST = { m: 'C', t: 'pluma', f: .7, lupa: false, strokes: [] };
/* vista: pantalla = mundo × s0 × z + (x, y), en px CSS. La hoja mide 1000 de ancho, como en el Cuaderno */
const V = { z: 1, x: 12, y: 0 };
const LUPA = 2.5, LINEA0 = 66;
let W = 1, H = 1, D = 1, s0 = 1, R = null, act = null, pan = null;

/* ---------- lo que se mide ---------- */
const DG = {
  hz: 0, ne: 0, nm: 0, dur: 0, co: false, coMax: 0, pred: false, predN: 0, predEv: 0, hover: false,
  ent: 0, med: 0, dec: 0, pMin: 9, pMax: 0, alt: false, azi: false, sep: [], grid: null, otro: '',
  tot: 0, rep: 0, predOff: 0, predMs: 0, borde: null,
  ms: { A: [], B: [], C: [] }, mx: { A: 0, B: 0, C: 0 }
};

/* ---------- tamaño y vista ---------- */
function tamanos() {
  const r = hoja.getBoundingClientRect();
  W = Math.max(1, Math.floor(r.width)); H = Math.max(1, Math.floor(r.height));
  D = Math.min(window.devicePixelRatio || 1, 2);
  s0 = (W - 24) / 1000;
  for (const cv of [cvP, cvT, cvV]) {
    cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.style.transform = '';
  }
  R = null; pan = null;
  if (act) { act = null; }
  ST.lupa = false; $('lupa').setAttribute('aria-pressed', 'false');
  V.z = 1; V.x = 12; V.y = 0;
}
const rect = () => R || (R = cvV.getBoundingClientRect());
function vista(c) { const k = D * s0 * V.z; c.setTransform(k, 0, 0, k, Math.round(D * V.x), Math.round(D * V.y)); }
function limpiar(c) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); }
function papel() {
  const c = cP; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = PAPER_BG; c.fillRect(0, 0, cvP.width, cvP.height);
  vista(c);
  const k = s0 * V.z, x0 = -V.x / k, x1 = (W - V.x) / k, y0 = -V.y / k, y1 = (H - V.y) / k;
  c.lineWidth = 1 / k;
  c.strokeStyle = '#c6d3ea'; c.beginPath();
  for (let y = LINEA0 + Math.max(0, Math.ceil((y0 - LINEA0) / LINE_STEP)) * LINE_STEP; y <= y1; y += LINE_STEP) { c.moveTo(x0, y); c.lineTo(x1, y); }
  c.stroke();
  c.strokeStyle = '#eeb0b0'; c.beginPath(); c.moveTo(MARGIN_X, y0); c.lineTo(MARGIN_X, y1); c.stroke();
}

/* ---------- las tintas ---------- */
/* cuánto se puede alejar la curva de donde estuvo el Pencil: 0,6 px de la pantalla si la posición
   llega con decimales, 0,825 del escalón si llega en escalones; ventana de 3 px para la dirección.
   Se pasa a unidades de la hoja con el zoom «z» con que se escribió el trazo: con la lupa, la curva
   sigue al Pencil igual de cerca. z se guarda en cada trazo, así su forma no cambia al alejarse o
   acercarse después. El «Suavizado» escala la tolerancia. */
const opciones = (z = 1) => ({ tol: .6 / (s0 * z) * ST.f, gk: .825 * ST.f, wc: 3 / (s0 * z), z, ex: DG.borde && DG.borde.duro ? .25 : 0 });
/* ¿Safari endurece el borde donde se enciman figuras? (pasa con el lienzo normal, el acelerado). Se
   pinta un trazo de prueba como la tinta de hoy (cápsulas) y como una sola silueta, y se cuentan los
   píxeles del borde que quedan suavizados. Si hay muchos menos con cápsulas, la tinta de hoy se ve
   más dura y algo más gruesa en este iPad, y la nueva se engruesa ¼ de píxel para pesar igual. */
function probarBorde() {
  try {
    const w = 240, h = 120, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'), S = [];
    for (let x = 10; x <= 230; x++) S.push(x, 60 + 25 * Math.sin(x / 30), 3);
    const medir = f => {
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.fillStyle = '#000'; c.beginPath(); f(c, S); c.fill();
      const d = c.getImageData(0, 0, w, h).data; let e = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 5 && d[i] < 250) e++;
      return e;
    };
    const caps = medir(capsules), sil = medir(contorno);
    DG.borde = { caps, sil, duro: sil > 0 && caps < sil * .75 };
  } catch (x) { DG.borde = null; }
}
/* ¿en qué rejilla llega la posición del Pencil? 1 = píxeles enteros, 0,5 = medios píxeles, 0 = con
   decimales, null = aún no se sabe. Se mira en px de la pantalla: así sirve con cualquier zoom. */
function rejilla(e, m, d) { const t = e + m + d; if (t < 24) return null; if (d > t * .1) return 0; return m > t * .15 ? .5 : 1; }
/* A recibe los puntos tal cual llegan (como el Cuaderno de hoy); B y C, sin las muestras repetidas */
const comoHoy = s => s.pa ? { t: s.t, c: s.c, w: s.w, p: s.pa } : s;
function dibujar(c, s) {
  if (ST.m === 'A') drawStroke(c, comoHoy(s));
  else (ST.m === 'B' ? drawB : drawC)(c, s, { ...opciones(s.z), k: D * s0 * V.z, q: s.q });
}
function redibujar() {
  limpiar(cT); vista(cT);
  for (const s of ST.strokes) dibujar(cT, s);
  pista.hidden = ST.strokes.length > 0;
}
let rd = 0;
const programarRedibujo = () => { if (!rd) rd = requestAnimationFrame(() => { rd = 0; redibujar(); }); };
/* el trazo en vivo se redibuja entero en cada cuadro, con el pedacito predicho al final */
function pintar() {
  const a = act; if (!a) return;
  const t0 = performance.now(), s = a.s, q = a.pred;
  limpiar(cV); vista(cV);
  if (ST.m === 'A') drawStroke(cV, q && q.length ? { t: s.t, c: s.c, w: s.w, p: s.pa.concat(q) } : comoHoy(s));
  else (ST.m === 'B' ? drawB : drawC)(cV, s, { ...opciones(s.z), k: D * s0 * V.z, rec: a.rec, pred: q, vivo: true });
  const dt = performance.now() - t0; a.ms += dt; a.fr++; if (dt > a.max) a.max = dt;
}

/* ---------- el Pencil (igual que el Cuaderno: posición redondeada a 0,1 y presión a 0,01) ---------- */
function punto(ev) {
  const r = rect(), k = s0 * V.z;
  const x = (ev.clientX - r.left - V.x) / k, y = (ev.clientY - r.top - V.y) / k;
  let p = .5, alt = 1.4;
  if (ev.pointerType === 'pen') {
    p = ev.pressure || .5;
    if (ev.altitudeAngle != null) alt = ev.altitudeAngle;
    else if (ev.tiltX || ev.tiltY) { const tx = Math.tan(ev.tiltX * Math.PI / 180), ty = Math.tan(ev.tiltY * Math.PI / 180); alt = Math.atan(1 / Math.max(.001, Math.hypot(tx, ty))); }
  }
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(p * 100) / 100, Math.round(alt * 100) / 100];
}
const frac = v => v - Math.floor(v);
function medirMuestra(ev) {
  const a = act;
  if (a.t0 < 0) a.t0 = ev.timeStamp;
  a.t1 = ev.timeStamp; a.nm++;
  if (ev.pointerType !== 'pen') return;
  for (const f of [frac(ev.clientX), frac(ev.clientY)]) {
    if (f < 1e-4 || f > 1 - 1e-4) { DG.ent++; a.ge++; } else if (Math.abs(f - .5) < 1e-4) { DG.med++; a.gm++; } else { DG.dec++; a.gd++; }
  }
  if (ev.pressure > 0) { DG.pMin = Math.min(DG.pMin, ev.pressure); DG.pMax = Math.max(DG.pMax, ev.pressure); }
  if (ev.altitudeAngle != null) DG.alt = true;
  if (ev.azimuthAngle != null) DG.azi = true;
  if (a.lx != null) { const d = Math.hypot(ev.clientX - a.lx, ev.clientY - a.ly); if (d > 0) DG.sep.push(d); }
  a.lx = ev.clientX; a.ly = ev.clientY;
  if (DG.sep.length > 6000) DG.sep.splice(0, 3000);
}
function agregar(e, solo) {
  const a = act;
  let L = [e];
  if (!solo && typeof e.getCoalescedEvents === 'function') {
    const l = e.getCoalescedEvents();
    if (l && l.length) { L = l; if (e.pointerType === 'pen') { if (l.length > 1) DG.co = true; DG.coMax = Math.max(DG.coMax, l.length); } }
  }
  a.ev++;
  for (const ev of L) {
    const p = punto(ev);
    a.s.pa.push(p);
    if (a.cr.length < 3000) a.cr.push([ev.timeStamp, ev.clientX, ev.clientY, ev.pressure || 0, ev.altitudeAngle ?? -1, a.ev]);
    if (ev.pointerType === 'pen') DG.tot++;
    /* una muestra que ya había llegado (error 316105 de WebKit: vuelve con su misma hora) no se usa
       otra vez; si dos muestras distintas caen en el mismo milisegundo, las dos valen */
    if (ev.timeStamp < a.tu || (ev.timeStamp === a.tu && ev.clientX === a.ux && ev.clientY === a.uy)) { if (ev.pointerType === 'pen') DG.rep++; continue; }
    a.tu = ev.timeStamp; a.ux = ev.clientX; a.uy = ev.clientY;
    medirMuestra(ev);
    a.s.p.push(p); a.rec.add(p[0], p[1], p[2]);
    a.recent.push([p[0], p[1], ev.timeStamp]);
    while (a.recent.length > 5 && (ev.timeStamp - a.recent[0][2] > 45 || a.recent.length > 64)) a.recent.shift();
  }
  /* en cuanto se sabe en qué rejilla llega la posición, la curva la tiene en cuenta */
  if (a.g == null && a.pen) {
    const g = rejilla(a.ge, a.gm, a.gd);
    if (g != null) { a.g = g; a.s.q = g / (s0 * V.z); if (g && !a.rec.q) a.rec._tol(a.s.q); }
  }
}
/* predicción: el pedacito que viene, para que la tinta vaya pegada a la punta. Si Safari lo predice, se
   usa el suyo. Si no, A hace lo mismo que el Cuaderno de hoy (sigue la recta, un cuadro más o menos) y
   B y C siguen la curva (curvaQueViene) */
function prediccion(e) {
  const a = act; a.pred = null;
  const P = a.s.p; if (P.length < 2) return;
  const L = P[P.length - 1], k = s0 * V.z, r = rect(), hoy = ST.m === 'A';
  const pe = typeof e.getPredictedEvents === 'function' ? e.getPredictedEvents() : null;
  const saf = !!(pe && pe.length);
  let Q = [];
  if (saf) {
    if (e.pointerType === 'pen') { DG.pred = true; DG.predN += pe.length; DG.predEv++; DG.predMs += Math.max(0, pe[pe.length - 1].timeStamp - e.timeStamp); }
    for (const q of pe) Q.push([(q.clientX - r.left - V.x) / k, (q.clientY - r.top - V.y) / k, q.pressure > 0 ? q.pressure : L[2], L[3]]);
  } else if (hoy) {
    const R = a.recent, r0 = R[Math.max(0, R.length - 5)], r1 = R[R.length - 1], dt = r1 ? r1[2] - r0[2] : 0;
    if (dt <= 0) return;
    const hz = Math.max(8, Math.min(30, a.dt * 1.25)), vx = (r1[0] - r0[0]) / dt, vy = (r1[1] - r0[1]) / dt;
    for (const f of [.34, .67, 1]) Q.push([L[0] + vx * hz * f, L[1] + vy * hz * f, L[2], L[3]]);
  } else Q = curvaQueViene(a.recent, L, k);
  if (!Q.length) return;
  const cap = (saf ? 44 : 30) / k; let acc = 0, pv = L; const out = [];
  for (const q of Q) {
    const d = Math.hypot(q[0] - pv[0], q[1] - pv[1]);
    if (acc + d > cap) { const t = (cap - acc) / (d || 1); if (t > 0) out.push([pv[0] + (q[0] - pv[0]) * t, pv[1] + (q[1] - pv[1]) * t, q[2], q[3]]); break; }
    acc += d; out.push(q); pv = q;
  }
  /* si lo que predice Safari tuerce más de 40° respecto de hacia dónde iba la punta, se descarta: así no
     salen ganchos que luego desaparecen (Microsoft hace algo parecido con 35°). La predicción propia ya
     sigue la curva, así que a esa no se le aplica */
  if (saf && !hoy && out.length && P.length >= 4) {
    const B0 = P[P.length - 4], dx = L[0] - B0[0], dy = L[1] - B0[1], E = out[out.length - 1], ex = E[0] - L[0], ey = E[1] - L[1];
    const l1 = Math.hypot(dx, dy), l2 = Math.hypot(ex, ey);
    if (l1 * k > 1.5 && l2 * k > 1 && dx * ex + dy * ey < Math.cos(40 * Math.PI / 180) * l1 * l2) { DG.predOff++; a.pred = null; return; }
  }
  a.pred = out.length ? out : null;
}
/* lo que viene, siguiendo la curva: con las muestras de los últimos 33 ms se calcula la velocidad y cuánto
   va girando la punta, y se sigue ese arco 1,2 cuadros (20 ms a 60 Hz; la pantalla tarda más que eso en
   mostrar la tinta). En el banco de pruebas, con letra cursiva simulada y la misma distancia, deja la tinta
   más cerca de la punta que la recta de hoy y se sale la mitad hacia los lados en las vueltas. R: [x, y, hora en ms] */
function curvaQueViene(R, L, k) {
  const n = R.length; if (n < 4) return [];
  const tn = R[n - 1][2];
  let i0 = n - 1; while (i0 > 0 && tn - R[i0 - 1][2] <= 33) i0--;
  if (n - i0 < 4) i0 = n - 4;
  if (tn - R[i0][2] < 6) return [];   /* muestras sin hora distinta: no se puede medir la velocidad */
  /* mínimos cuadrados: x(u) = a + b·u + c·u², con u en ms antes de la última muestra */
  const S = [0, 0, 0, 0, 0], X = [0, 0, 0], Y = [0, 0, 0];
  for (let i = i0; i < n; i++) {
    const u = R[i][2] - tn; let w = 1;
    for (let j = 0; j < 5; j++) { S[j] += w; if (j < 3) { X[j] += w * R[i][0]; Y[j] += w * R[i][1]; } w *= u; }
  }
  const M = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]], cx = resolver3(M, X), cy = resolver3(M, Y);
  if (!cx || !cy) return [];
  const vx = cx[1], vy = cy[1], ax = 2 * cx[2], ay = 2 * cy[2], v = Math.hypot(vx, vy);   /* por ms */
  if (!(v * k * 1000 >= 20)) return [];   /* casi quieta: no hace falta adelantarse */
  const w = Math.max(-.04, Math.min(.04, (vx * ay - vy * ax) / (v * v))), th = Math.atan2(vy, vx);   /* giro: rad por ms */
  const at = Math.min(0, (vx * ax + vy * ay) / v);   /* si la punta va frenando (antes de una esquina), se frena igual */
  const T = Math.max(8, Math.min(22, 1.2 * 1000 / (DG.hz || 60))), out = [];
  for (const f of [.34, .67, 1]) {
    const u = T * f, sd = at < 0 && u > -v / at ? -v * v / (2 * at) : v * u + .5 * at * u * u;   /* camino recorrido */
    const ue = sd / v, recto = Math.abs(w) < 1e-7;
    const dx = recto ? sd * Math.cos(th) : v / w * (Math.sin(th + w * ue) - Math.sin(th));
    const dy = recto ? sd * Math.sin(th) : v / w * (Math.cos(th) - Math.cos(th + w * ue));
    out.push([L[0] + dx, L[1] + dy, L[2], L[3]]);
  }
  return out;
}
function resolver3(M, b) {   /* sistema de 3 × 3 (regla de Cramer) */
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const d = det(M); if (!d || !isFinite(d)) return null;
  const x = [0, 1, 2].map(c => det(M.map((r, i) => r.map((q, j) => j === c ? b[i] : q))) / d);
  return x.every(isFinite) ? x : null;
}

function down(e) {
  if (e.pointerType === 'touch') {
    e.preventDefault();
    if (ST.lupa && !act) empezarPaneo(e);
    else if (!act) { DG.otro = 'dedo'; avisar(ST.lupa ? 'Mueve la hoja con un dedo' : 'Aquí solo escribe el Pencil'); }
    return;
  }
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  if (pan) terminarPaneo();
  if (act) terminar();
  if (e.pointerType !== 'pen') DG.otro = e.pointerType || 'otro';
  try { cvV.setPointerCapture(e.pointerId); } catch (x) { /* nada */ }
  const def = TOOL_DEF[ST.t], g = DG.grid, q = g == null ? undefined : g / (s0 * V.z);
  const s = { k: 's', t: ST.t, c: def.c, w: def.w, p: [], pa: [], q, z: V.z };
  act = {
    s, pid: e.pointerId, pen: e.pointerType === 'pen', rec: new Recorrido({ ...opciones(V.z), q: q || 0 }),
    pred: null, recent: [], dt: 16, lt: e.timeStamp, ne: 0, nm: 0, t0: -1, t1: 0, lx: null, ly: null, ms: 0, fr: 0, max: 0,
    tu: -Infinity, ux: NaN, uy: NaN, ev: 0, cr: [], g: null, ge: 0, gm: 0, gd: 0
  };
  agregar(e, true);
  pista.hidden = true;
  pintar();
}
function move(e) {
  if (pan && e.pointerId === pan.pid) { moverPaneo(e); return; }
  if (!act || e.pointerId !== act.pid) {
    if (e.pointerType === 'pen' && !e.buttons && !DG.hover) { DG.hover = true; mostrar(); }
    return;
  }
  e.preventDefault();
  const a = act, t = e.timeStamp;
  if (a.pen) a.ne++;
  a.dt = a.dt * .85 + Math.max(4, Math.min(50, t - a.lt)) * .15; a.lt = t;
  agregar(e, false); prediccion(e); pintar();
}
function up(e) {
  if (pan && e.pointerId === pan.pid) { terminarPaneo(); return; }
  if (act && e.pointerId === act.pid) terminar();
}
function terminar() {
  const a = act; act = null; if (!a) return;
  const s = a.s;
  fijar(s, a.rec, opciones(s.z));
  s.cr = a.cr; s.rc = rect();
  /* la rejilla de la posición, para los trazos siguientes (se mira en todas las muestras del Pencil) */
  if (a.pen) DG.grid = rejilla(DG.ent, DG.med, DG.dec);
  if (s.q === undefined && !a.pen) {   /* mouse o dedo: se busca el escalón en los puntos */
    const X = [], Y = [];
    for (const q of s.p) { const l = X.length - 1; if (l >= 0 && q[0] === X[l] && q[1] === Y[l]) continue; X.push(q[0]); Y.push(q[1]); }
    if (X.length >= 16) s.q = escalon(X, Y, X.length, s.z);
  }
  ST.strokes.push(s);
  vista(cT); dibujar(cT, s);
  limpiar(cV);
  if (a.pen && a.t1 - a.t0 > 30) { DG.ne += a.ne; DG.nm += a.nm; DG.dur += a.t1 - a.t0; }
  if (a.fr) { const L = DG.ms[ST.m]; L.push(a.ms / a.fr); if (L.length > 40) L.shift(); DG.mx[ST.m] = Math.max(DG.mx[ST.m], a.max); }
  mostrar();
}

/* ---------- lupa: la hoja 2,5 veces más grande, redibujada (no estirada) ---------- */
function caja(s) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of s.p) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
  return [x0, y0, x1, y1];
}
function acotar() {
  const z = V.z;
  V.x = Math.min(12 * z, Math.max(W - (W - 12) * z, V.x));
  V.y = Math.min(0, Math.max(H - H * z, V.y));
  V.x = Math.round(V.x * D) / D; V.y = Math.round(V.y * D) / D;
}
function ponerLupa(on) {
  if (act) return;
  if (pan) terminarPaneo();
  ST.lupa = on; $('lupa').setAttribute('aria-pressed', String(on));
  if (on) {
    let cx = 500, cy = H / s0 / 2;
    const s = ST.strokes[ST.strokes.length - 1];
    if (s) { const b = caja(s); cx = (b[0] + b[2]) / 2; cy = (b[1] + b[3]) / 2; }
    V.z = LUPA; V.x = W / 2 - cx * s0 * V.z; V.y = H / 2 - cy * s0 * V.z; acotar();
    avisar('Lupa: mueve la hoja con un dedo');
  } else { V.z = 1; V.x = 12; V.y = 0; }
  papel(); redibujar();
}
function empezarPaneo(e) {
  pan = { pid: e.pointerId, x: e.clientX, y: e.clientY, vx: V.x, vy: V.y };
  try { cvV.setPointerCapture(e.pointerId); } catch (x) { /* nada */ }
}
function moverPaneo(e) {
  V.x = pan.vx + (e.clientX - pan.x); V.y = pan.vy + (e.clientY - pan.y); acotar();
  const tr = `translate(${V.x - pan.vx}px, ${V.y - pan.vy}px)`;
  cvP.style.transform = tr; cvT.style.transform = tr;
}
function terminarPaneo() {
  pan = null; cvP.style.transform = ''; cvT.style.transform = '';
  papel(); redibujar();
}

/* ---------- datos para ver cómo llega el Pencil ---------- */
const med = A => { if (!A.length) return 0; const B = A.slice().sort((a, b) => a - b); return B[B.length >> 1]; };
const pct = (a, t) => t ? Math.round(a * 100 / t) + '%' : '–';
function mostrar() {
  const ua = navigator.userAgent, ver = (ua.match(/Version\/([\d.]+)/) || [])[1] || '?';
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const vv = window.visualViewport ? Math.round(window.visualViewport.scale * 100) / 100 : 1;
  const L = [`Prueba de tinta ${VERSION} · Safari ${ver} · iPad ${ipad ? 'sí' : 'no'} · ventana ${innerWidth}×${innerHeight} · pantalla ${screen.width}×${screen.height} · DPR ${window.devicePixelRatio} · zoom ${vv} · ${DG.hz ? DG.hz + ' Hz' : 'midiendo Hz'}`];
  if (!DG.nm) L.push('Pencil: escribe un trazo con el Pencil para medir' + (DG.otro ? ` (llegó: ${DG.otro})` : ''));
  else {
    const s = DG.dur / 1000, co = typeof PointerEvent !== 'undefined' && 'getCoalescedEvents' in PointerEvent.prototype;
    L.push(`Pencil: ${Math.round(DG.ne / s)} eventos/s · ${Math.round(DG.nm / s)} muestras/s · agrupados ${DG.co ? 'sí (hasta ' + DG.coMax + ')' : co ? 'no llegan' : 'no existe'} · repetidas ${DG.rep} de ${DG.tot} · predicción de Safari ${DG.pred ? 'sí (' + (DG.predN / DG.predEv).toFixed(1) + ' puntos, ' + Math.round(DG.predMs / DG.predEv) + ' ms, descartada ' + DG.predOff + ')' : 'no (se usa la propia)'} · hover ${DG.hover ? 'sí' : 'no'}`);
    const t = DG.ent + DG.med + DG.dec, g = DG.grid;
    L.push(`Posición: ${pct(DG.ent, t)} enteras · ${pct(DG.med, t)} medios px · ${pct(DG.dec, t)} con decimales · rejilla ${g == null ? '–' : g ? g.toString().replace('.', ',') + ' px' : 'no'} · separación ${med(DG.sep).toFixed(2)} px`);
    const ms = m => DG.ms[m].length ? med(DG.ms[m]).toFixed(1) : '–';
    L.push(`Presión ${DG.pMax ? DG.pMin.toFixed(2) + '–' + DG.pMax.toFixed(2) : '–'} · inclinación ${DG.alt ? 'sí' : 'no'} · giro ${DG.azi ? 'sí' : 'no'} · dibujo por cuadro (ms): A ${ms('A')} · B ${ms('B')} · C ${ms('C')} · máx ${Math.max(DG.mx.A, DG.mx.B, DG.mx.C).toFixed(1)}`);
  }
  const bo = DG.borde;
  L.push(`Borde suavizado: tinta de hoy ${bo ? pct(bo.caps, bo.sil) : '–'} del de la nueva${bo ? (bo.duro ? ' (en este iPad la de hoy se ve más dura)' : '') : ''}`);
  $('datos-txt').textContent = L.join('\n');
}
function medirHz() {
  const T = []; let last = 0, n = 0;
  const f = t => {
    if (last) T.push(t - last);
    last = t;
    if (++n < 90) requestAnimationFrame(f); else { const m = med(T); DG.hz = m ? Math.round(1000 / m) : 0; mostrar(); }
  };
  requestAnimationFrame(f);
}
let avT = 0;
function avisar(txt) {
  const el = $('aviso'); el.textContent = txt; el.hidden = false;
  clearTimeout(avT); avT = setTimeout(() => { el.hidden = true; }, 1800);
}
/* los trazos de prueba tal como llegaron del Pencil (para ajustar la tinta con datos reales): hora,
   posición en la pantalla, presión, inclinación y en qué evento llegó cada muestra. Solo los de esta
   hoja de prueba, y solo si tocas «Copiar datos». */
function trazosCrudos() {
  const out = [], sel = [];
  let n = 0;
  for (let i = ST.strokes.length - 1; i >= 0 && n < 1500; i--) { const c = ST.strokes[i].cr; if (c && c.length >= 8) { sel.unshift(ST.strokes[i]); n += c.length; } }
  if (!sel.length) return '';
  out.push(`trazos ${sel.length} · s0 ${s0.toFixed(4)} · D ${D}`);
  for (const s of sel) {
    const c = s.cr, r = s.rc || { left: 0, top: 0 };
    let t0 = c[0][0], x0 = c[0][1], y0 = c[0][2], e0 = c[0][5];
    const L = [`${s.t} z${s.z} r${+r.left.toFixed(3)},${+r.top.toFixed(3)} q${s.q == null ? '?' : +s.q.toFixed(4)} | ${+x0.toFixed(3)},${+y0.toFixed(3)}`];
    let pt = t0, px = x0, py = y0, pe = e0;
    for (const m of c) {
      L.push([Math.round((m[0] - pt) * 10), Math.round((m[1] - px) * 1000), Math.round((m[2] - py) * 1000), Math.round(m[3] * 1000), Math.round(m[4] * 100), m[5] - pe].join(','));
      pt = m[0]; px = m[1]; py = m[2]; pe = m[5];
    }
    out.push(L.join(';'));
  }
  return out.join('\n');
}
async function copiar() {
  const cr = trazosCrudos(), txt = $('datos-txt').textContent + (cr ? '\n--- trazos ---\n' + cr : '');
  try { await navigator.clipboard.writeText(txt); avisar('Datos copiados'); return; } catch (x) { /* sigue abajo */ }
  const t = document.createElement('textarea');
  t.value = txt; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:0;top:0;opacity:0;-webkit-user-select:text;user-select:text';
  document.body.appendChild(t); t.select(); t.setSelectionRange(0, txt.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
  t.remove(); avisar(ok ? 'Datos copiados' : 'No se pudo copiar: toma una captura');
}

/* ---------- botones ---------- */
function marcar(sel, attr, val) { for (const b of document.querySelectorAll(sel)) b.setAttribute('aria-checked', String(b.dataset[attr] === val)); }
function elegirMotor(m) {
  if (m === ST.m) return;
  ST.m = m; marcar('#motores button', 'm', m);
  $('suave-caja').classList.toggle('apagado', m === 'A');
  redibujar(); pintar();
}
function etiquetaSuave() {
  const f = ST.f;
  $('suave-v').textContent = f < .85 ? 'poco' : f <= 1.15 ? 'normal' : f <= 1.4 ? 'más' : 'mucho';
}
for (const b of document.querySelectorAll('#motores button')) b.addEventListener('click', () => elegirMotor(b.dataset.m));
for (const b of document.querySelectorAll('#herramientas button')) b.addEventListener('click', () => { ST.t = b.dataset.t; marcar('#herramientas button', 't', ST.t); });
$('suave').addEventListener('input', e => { ST.f = +e.target.value; etiquetaSuave(); if (ST.m !== 'A') programarRedibujo(); });
$('lupa').addEventListener('click', () => ponerLupa(!ST.lupa));
$('borrar').addEventListener('click', () => { if (act) return; ST.strokes = []; redibujar(); });
$('copiar').addEventListener('click', copiar);

/* ---------- la hoja: solo el Pencil escribe; nada de scroll, zoom ni menús ---------- */
cvV.addEventListener('pointerdown', down);
cvV.addEventListener('pointermove', move);
cvV.addEventListener('pointerup', up);
cvV.addEventListener('pointercancel', up);
cvV.addEventListener('lostpointercapture', up);
for (const ev of ['touchstart', 'touchmove']) hoja.addEventListener(ev, e => e.preventDefault(), { passive: false });
hoja.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

function inicio() { tamanos(); papel(); redibujar(); mostrar(); }
new ResizeObserver(() => {
  const r = hoja.getBoundingClientRect();
  if (Math.floor(r.width) !== W || Math.floor(r.height) !== H || Math.min(window.devicePixelRatio || 1, 2) !== D) inicio();
}).observe(hoja);
probarBorde(); inicio(); etiquetaSuave(); medirHz();
