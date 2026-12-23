// Curiosario · motor de video vertical (1080x1920). Dibuja cada cuadro desde SPEC (JSON) en un canvas.
// Estilo "pop sticker": fondos planos saturados por bloque, tipografía Inter Display Black con palabra resaltada
// en caja de marcador, ilustraciones tipo sticker (contorno grueso + sombra dura), números que cuentan, barra de progreso
// y subtítulos karaoke. Sin Math.random: todo determinista con rng(seed).
(function () {
const W = 1080, H = 1920, INK = '#141414';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const prog = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a));
const eOut = (k) => 1 - Math.pow(1 - k, 3);
const eInOut = (k) => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const eBack = (k) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
const eElastic = (k) => k === 0 ? 0 : k === 1 ? 1 : Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function hex(c) { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(c.substr(i, 2), 16)); }
function mix(a, b, k) { const A = hex(a), B = hex(b); return 'rgb(' + A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',') + ')'; }
function rgba(c, a) { const A = hex(c); return `rgba(${A[0]},${A[1]},${A[2]},${a})`; }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
const FONT = (s, w = 900) => `${w} ${s}px "Inter Display", Inter, sans-serif`;

// ---------- sticker helpers
function sticker(ctx, pathFn, fill, opt = {}) {           // sombra dura + relleno + contorno
  const sh = opt.shadow ?? 12, lw = opt.lw ?? 10;
  ctx.save(); ctx.translate(sh, sh); pathFn(ctx); ctx.fillStyle = INK; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
  pathFn(ctx); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
}
const emojiCache = {};
function emojiSprite(e, size) {                          // emoji a color con contorno blanco + contorno tinta (sticker)
  const k = e + '|' + size; if (emojiCache[k]) return emojiCache[k];
  const pad = Math.round(size * 0.28), S = size + pad * 2;
  const base = document.createElement('canvas'); base.width = base.height = S;
  const b = base.getContext('2d'); b.textAlign = 'center'; b.textBaseline = 'middle'; b.font = `${size}px "Noto Color Emoji"`; b.fillText(e, S / 2, S / 2 + size * 0.06);
  const sil = (col) => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.drawImage(base, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, S, S); return c; };
  const white = sil('#fff'), ink = sil(INK);
  const out = document.createElement('canvas'); out.width = out.height = S + 24; const o = out.getContext('2d');
  const ring = (img, r, dx = 0, dy = 0) => { for (let a = 0; a < 24; a++) { const an = a / 24 * Math.PI * 2; o.drawImage(img, Math.cos(an) * r + dx, Math.sin(an) * r + dy); } };
  const so = Math.round(size * 0.06), wr = Math.round(size * 0.045), ir = wr + Math.round(size * 0.03);
  ring(ink, ir, so, so); ring(ink, ir); ring(white, wr); o.drawImage(base, 0, 0);
  emojiCache[k] = out; return out;
}
function customSticker(ctx, e, size) {   // stickers dibujados (no existen como emoji)
  const s = size / 200; ctx.scale(s, s);
  if (e === '@pyramid') {
    sticker(ctx, (c) => { c.beginPath(); c.moveTo(0, -95); c.lineTo(110, 75); c.lineTo(-110, 75); c.closePath(); }, '#F2C46B', { shadow: 10, lw: 9 });
    ctx.beginPath(); ctx.moveTo(0, -95); ctx.lineTo(110, 75); ctx.lineTo(25, 75); ctx.closePath(); ctx.fillStyle = 'rgba(160,100,30,0.45)'; ctx.fill();
    ctx.strokeStyle = 'rgba(20,20,20,0.35)'; ctx.lineWidth = 4; for (let i = 1; i < 5; i++) { const yy = -95 + i * 34, hw = 110 * (yy + 95) / 170; ctx.beginPath(); ctx.moveTo(-hw, yy); ctx.lineTo(hw, yy); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, -95); ctx.lineTo(110, 75); ctx.lineTo(-110, 75); ctx.closePath(); ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  }
}
function drawEmoji(ctx, e, x, y, size, rot = 0, sc = 1) {
  if (e[0] === '@') { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc); customSticker(ctx, e, size); ctx.restore(); return; }
  const sp = emojiSprite(e, size); ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc); ctx.drawImage(sp, -sp.width / 2 + 6, -sp.height / 2 + 6); ctx.restore();
}

// ---------- ajolote (personaje propio)
function axolotl(ctx, x, y, s, t, o = {}) {
  const P = o.pink || '#FF9CC2', G = o.gill || '#E8437F', B = o.belly || '#FFD3E4';
  const bob = Math.sin(t * 2.4) * 8, sway = Math.sin(t * 3.1) * 0.06;
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(s, s);
  // cola
  sticker(ctx, (c) => { c.beginPath(); c.moveTo(60, 170); c.bezierCurveTo(200 + Math.sin(t * 3) * 20, 150, 260, 60 + Math.sin(t * 3) * 25, 300, 120 + Math.sin(t * 3) * 30); c.bezierCurveTo(240, 230, 150, 250, 50, 230); c.closePath(); }, P);
  // patas (una puede regenerarse: o.leg 0..1)
  const leg = (lx, ly, rot, k = 1) => { if (k <= 0.01) return; ctx.save(); ctx.translate(lx, ly); ctx.rotate(rot); ctx.scale(k, k);
    sticker(ctx, (c) => { rr(c, -24, -10, 48, 92, 24); }, P, { shadow: 8, lw: 9 });
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(i * 16, 86, 12, 0, Math.PI * 2); ctx.fillStyle = P; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke(); }
    ctx.restore(); };
  leg(-95, 200, 0.35); leg(95, 200, -0.35, o.leg ?? 1);
  // cuerpo
  sticker(ctx, (c) => { c.beginPath(); c.ellipse(0, 170, 125, 115, 0, 0, Math.PI * 2); }, P);
  ctx.beginPath(); ctx.ellipse(0, 190, 78, 72, 0, 0, Math.PI * 2); ctx.fillStyle = B; ctx.fill();
  // branquias (3 por lado)
  ctx.save(); ctx.rotate(sway);
  const glow = o.gillGlow || 0;
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = (-0.55 + i * 0.5) * sd, wig = Math.sin(t * 4 + i * 1.3 + (sd > 0 ? 1 : 0)) * 0.08;
    ctx.save(); ctx.translate(sd * 150, -40 + i * 40); ctx.rotate(a + wig + (sd > 0 ? 0 : Math.PI));
    if (glow > 0) { ctx.beginPath(); ctx.ellipse(70, 0, 95, 42, 0, 0, Math.PI * 2); ctx.fillStyle = rgba('#FFF35C', 0.55 * glow); ctx.fill(); }
    sticker(ctx, (c) => { c.beginPath(); c.moveTo(0, -16); c.quadraticCurveTo(70, -34, 130, -6); c.quadraticCurveTo(140, 0, 130, 6); c.quadraticCurveTo(70, 34, 0, 16); c.closePath(); }, G, { shadow: 7, lw: 8 });
    for (let j = 1; j < 5; j++) { ctx.beginPath(); ctx.moveTo(j * 26, -14 + j); ctx.lineTo(j * 26 + 10, -30 + j * 2); ctx.moveTo(j * 26, 14 - j); ctx.lineTo(j * 26 + 10, 30 - j * 2); ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.stroke(); }
    ctx.restore(); }
  ctx.restore();
  // cabeza
  sticker(ctx, (c) => { c.beginPath(); c.ellipse(0, -10, 175, 135, 0, 0, Math.PI * 2); }, P);
  // ojos con parpadeo
  const blink = (t % 3.7) > 3.55 ? 0.15 : 1;
  for (const sd of [-1, 1]) { ctx.save(); ctx.translate(sd * 78, -30); ctx.scale(1, blink); ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill(); ctx.beginPath(); ctx.arc(-6, -7, 7, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore(); }
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 115, 20, 24, 14, 0, 0, Math.PI * 2); ctx.fillStyle = rgba('#FF5C93', 0.55); ctx.fill(); }
  ctx.beginPath(); ctx.arc(0, 8, 60, 0.18 * Math.PI, 0.82 * Math.PI); ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

// ---------- billete genérico (no es copia del diseño real)
function bill(ctx, x, y, s, t, val, A) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.06 + Math.sin(t * 1.5) * 0.02); ctx.scale(s, s);
  sticker(ctx, (c) => rr(c, -330, -160, 660, 320, 26), '#F06AA8');
  rr(ctx, -300, -130, 600, 260, 16); ctx.lineWidth = 6; ctx.strokeStyle = rgba(INK, 0.5); ctx.setLineDash([14, 10]); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = INK; ctx.font = FONT(150); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('$' + val, -280, -10);
  ctx.font = FONT(34, 800); ctx.fillText('PESOS', -270, 90);
  axolotl(ctx, 170, -10, 0.55, t);
  ctx.restore();
}

// ---------- fondo
function background(ctx, t, col, seed) {
  ctx.fillStyle = col; ctx.fillRect(0, 0, W, H);
  // retícula de puntos que se desliza
  const d = 54, off = (t * 18) % d; ctx.fillStyle = rgba(INK, 0.07);
  for (let y = -d; y < H + d; y += d) for (let x = -d; x < W + d; x += d) { ctx.beginPath(); ctx.arc(x + off, y + off * 0.5 + ((x / d) % 2) * d / 2, 4.5, 0, Math.PI * 2); ctx.fill(); }
  // formas flotantes
  const r = rng(seed * 31 + 7);
  for (let i = 0; i < 7; i++) {
    const bx = r() * W, by = r() * H, sz = 30 + r() * 70, sp = 0.3 + r() * 0.6, kind = Math.floor(r() * 3);
    const x = bx + Math.sin(t * sp + i) * 40, y = by + Math.cos(t * sp * 0.8 + i) * 50, rot = t * sp * 0.6 + i;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = 0.16; ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.lineCap = 'round';
    if (kind === 0) { ctx.beginPath(); ctx.arc(0, 0, sz * 0.5, 0, Math.PI * 2); ctx.stroke(); }
    else if (kind === 1) { ctx.beginPath(); ctx.moveTo(-sz / 2, 0); ctx.lineTo(sz / 2, 0); ctx.moveTo(0, -sz / 2); ctx.lineTo(0, sz / 2); ctx.stroke(); }
    else { ctx.beginPath(); for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 - Math.PI / 2; ctx.lineTo(Math.cos(a) * sz * 0.55, Math.sin(a) * sz * 0.55); } ctx.closePath(); ctx.stroke(); }
    ctx.restore();
  }
}

// ---------- titular con palabra resaltada
function wrapWords(ctx, words, maxW) { const lines = [[]]; let w = 0; const sp = ctx.measureText(' ').width;
  for (const wd of words) { const ww = ctx.measureText(wd).width; if (w + ww > maxW && lines[lines.length - 1].length) { lines.push([]); w = 0; } lines[lines.length - 1].push(wd); w += ww + sp; } return lines; }
function headline(ctx, b, t, cy) {
  const k = t - b.s; if (!b.head) return;
  const words = b.head.split(' '), hl = (b.hl || []).map(x => x.toUpperCase());
  let size = b.size || (words.join(' ').length > 34 ? 86 : 104);
  ctx.font = FONT(size); let lines = wrapWords(ctx, words, 920);
  while (lines.length > 3 && size > 64) { size -= 8; ctx.font = FONT(size); lines = wrapWords(ctx, words, 920); }
  const lh = size * 1.08, top = cy - (lines.length * lh) / 2; let wi = 0;
  const out = prog(t, b.e - 0.25, b.e);
  lines.forEach((ln, li) => {
    const sp = ctx.measureText(' ').width + size * 0.16, tw = ln.reduce((a, w) => a + ctx.measureText(w).width, 0) + sp * (ln.length - 1);
    let x = W / 2 - tw / 2; const y = top + li * lh + lh / 2;
    for (const w of ln) {
      const ww = ctx.measureText(w).width, d = 0.06 * wi, p = eBack(prog(k, d, d + 0.32)), isH = hl.includes(w.replace(/[^\wÁÉÍÓÚÑÜáéíóúñü#%$¿?¡!]/g, '').toUpperCase()) || hl.includes(w.toUpperCase());
      ctx.save(); ctx.translate(x + ww / 2, y + (1 - p) * 60 + out * -40); ctx.scale(lerp(0.4, 1, p), lerp(0.4, 1, p)); ctx.globalAlpha = clamp(p * 1.5) * (1 - out);
      if (isH) { const hp = eOut(prog(k, d + 0.15, d + 0.45)); ctx.save(); ctx.rotate(-0.035); ctx.fillStyle = INK; rr(ctx, -ww / 2 - 18 + 8, -size * 0.55 + 8, (ww + 36) * hp, size * 1.08, 14); ctx.fill(); ctx.fillStyle = b.accent || '#FFF35C'; rr(ctx, -ww / 2 - 18, -size * 0.55, (ww + 36) * hp, size * 1.08, 14); ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore(); }
      ctx.font = FONT(size); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (!isH) { ctx.fillStyle = INK; ctx.fillText(w, 6, 6); }
      ctx.fillStyle = isH ? INK : (b.fg || '#fff'); ctx.lineWidth = 10; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; if (!isH) ctx.strokeText(w, 0, 0); ctx.fillText(w, 0, 0);
      ctx.restore(); x += ww + sp; wi++;
    }
  });
}

// ---------- visuales
function visual(ctx, b, t, cx, cy) {
  const v = b.vis || {}, k = t - b.s, pin = eBack(prog(k, 0.05, 0.5)), out = prog(t, b.e - 0.22, b.e);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(lerp(0.2, 1, pin) * (1 - out * 0.6), lerp(0.2, 1, pin) * (1 - out * 0.6)); ctx.globalAlpha = 1 - out; ctx.translate(-cx, -cy);
  if (v.type === 'axolotl') {
    axolotl(ctx, cx, cy - 60, v.scale || 1.25, t, { leg: v.regrow ? clamp(eElastic(prog(k, v.regrow[0], v.regrow[1]))) : 1, gillGlow: v.glow ? 0.5 + 0.5 * Math.sin(t * 6) : 0 });
    if (v.emoji) v.emoji.forEach((e, i) => { const p = eBack(prog(k, 0.35 + i * 0.25, 0.75 + i * 0.25)); if (p > 0) drawEmoji(ctx, e, cx + (i % 2 ? 310 : -310), cy - 230 + i * 120, 150, Math.sin(t * 2 + i) * 0.15, p); });
    if (v.labels) v.labels.forEach((L, i) => { const p = eBack(prog(k, 0.4 + i * 0.3, 0.8 + i * 0.3)); if (p <= 0) return; ctx.save(); ctx.translate(L.x + cx, L.y + cy); ctx.scale(p, p); ctx.rotate(L.r || 0);
      ctx.font = FONT(46); const tw = ctx.measureText(L.t).width; sticker(ctx, (c) => rr(c, -tw / 2 - 24, -38, tw + 48, 76, 38), L.c || '#fff', { shadow: 8, lw: 7 }); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(L.t, 0, 2); ctx.restore(); });
  } else if (v.type === 'emoji') {
    const n = v.e.length; v.e.forEach((e, i) => { const p = eBack(prog(k, 0.05 + i * 0.18, 0.5 + i * 0.18)); if (p <= 0) return; const x = cx + (i - (n - 1) / 2) * (n > 2 ? 300 : 360), y = cy + (n > 1 ? (i % 2 ? 40 : -40) : 0) + Math.sin(t * 2.2 + i) * 14;
      drawEmoji(ctx, e, x, y, n === 1 ? 380 : n === 2 ? 290 : 230, Math.sin(t * 1.7 + i) * 0.1, p); });
    if (v.label) chip(ctx, v.label, cx, cy + (n === 1 ? 280 : 230), eBack(prog(k, 0.35, 0.7)), v.labelColor);
  } else if (v.type === 'bars') {
    const items = v.items, max = Math.max(...items.map(i => i.v)), bw = 230, gap = 120, base = cy + 300, hmax = 560;
    items.forEach((it, i) => { const x = cx + (i - (items.length - 1) / 2) * (bw + gap), p = eOut(prog(k, 0.25 + i * 0.35, 1.2 + i * 0.35)), h = Math.max(24, hmax * it.v / max * p);
      sticker(ctx, (c) => rr(c, x - bw / 2, base - h, bw, h, 22), it.c || '#fff');
      ctx.fillStyle = INK; ctx.font = FONT(78); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText((it.v * p).toFixed(it.v < 10 && p < 1 ? 1 : 0).replace(/\.0$/, '') + (v.unit || ''), x, base - Math.max(h, it.e ? 200 : 0) - 18);
      ctx.font = FONT(44, 800); ctx.textBaseline = 'top'; ctx.fillText(it.label, x, base + 26);
      if (it.e) drawEmoji(ctx, it.e, x, base - Math.max(h, 170) / 2, 120, 0, eBack(prog(k, 0.9 + i * 0.35, 1.3 + i * 0.35))); });
  } else if (v.type === 'counter') {
    const p = eInOut(prog(k, v.at || 0.4, (v.at || 0.4) + (v.dur || 2.2))), val = Math.round(lerp(v.from, v.to, p));
    // retícula de puntos (cada punto = un grupo) que se van apagando
    const cols = 12, rows = 8, gs = 64, gx = cx - (cols - 1) * gs / 2, gy = cy - 390, total = cols * rows, alive = Math.max(1, Math.round(total * lerp(1, v.to / v.from, p))), r = rng(77);
    const order = [...Array(total).keys()].sort(() => r() - 0.5).slice(0, total - alive);
    const dead = new Set(order);
    for (let i = 0; i < total; i++) { const x = gx + (i % cols) * gs, y = gy + Math.floor(i / cols) * gs; ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fillStyle = dead.has(i) ? rgba(INK, 0.12) : (v.dot || '#FF9CC2'); ctx.fill(); if (!dead.has(i)) { ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke(); } }
    const shake = (p > 0.02 && p < 0.98) ? Math.sin(t * 60) * 4 : 0;
    ctx.font = FONT(210); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 16; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    const txt = val.toLocaleString('es-MX'); ctx.fillStyle = INK; ctx.fillText(txt, cx + 10 + shake, cy + 140 + 10); ctx.strokeText(txt, cx + shake, cy + 140); ctx.fillStyle = p > 0.97 ? (v.endColor || '#FFF35C') : '#fff'; ctx.fillText(txt, cx + shake, cy + 140);
    if (v.years) { chip(ctx, p < 0.02 ? v.years[0] : v.years[1], cx, cy + 285, 1, p < 0.02 ? '#fff' : '#FFF35C'); }
    if (v.label) { ctx.font = FONT(44, 800); ctx.fillStyle = INK; ctx.fillText(v.label, cx, cy + 375); }
  } else if (v.type === 'card') {
    const p = eBack(prog(k, 0.05, 0.5)); ctx.save(); ctx.translate(cx, cy - 40); ctx.rotate(-0.04 + Math.sin(t * 1.4) * 0.015); ctx.scale(p, p);
    sticker(ctx, (c) => rr(c, -400, -260, 800, 520, 40), v.c || '#fff');
    if (v.e) drawEmoji(ctx, v.e, 0, -110, 190, Math.sin(t * 2) * 0.08);
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = FONT(96); ctx.fillText(v.title, 0, 60);
    if (v.sub) { ctx.font = FONT(46, 700); ctx.fillText(v.sub, 0, 160); }
    ctx.restore();
    if (v.chips) { ctx.font = FONT(52); const ws = v.chips.map(c => ctx.measureText(c).width + 60), gap = 30, tot = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1), sc = Math.min(1, 980 / tot); let x = cx - tot * sc / 2;
      v.chips.forEach((c, i) => { const p = eBack(prog(k, 0.5 + i * 0.3, 0.9 + i * 0.3)); ctx.save(); ctx.translate(x + ws[i] * sc / 2, cy + 330); ctx.scale(sc, sc); chip(ctx, c, 0, 0, p, i % 2 ? '#7CF2C9' : '#FFF35C'); ctx.restore(); x += (ws[i] + gap) * sc; }); }
  } else if (v.type === 'timeline') {
    const pts = v.points, x0 = 120, x1 = W - 120, y = cy + 20, show = v.show || pts.length, lp = eOut(prog(k, 0.1, 0.9));
    ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(lerp(x0, lerp(x0, x1, pts[Math.min(show, pts.length) - 1].pos), lp), y); ctx.stroke();
    pts.forEach((pt, i) => { if (i >= show) return; const x = lerp(x0, x1, pt.pos), p = eBack(prog(k, 0.3 + i * 0.45, 0.7 + i * 0.45)); if (p <= 0) return;
      ctx.save(); ctx.translate(x, y); ctx.scale(p, p); ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fillStyle = pt.c || '#fff'; ctx.fill(); ctx.lineWidth = 9; ctx.stroke(); ctx.restore();
      drawEmoji(ctx, pt.e, x, y - 170, 150, Math.sin(t * 2 + i) * 0.1, p);
      const cx2 = clamp(x, 170, W - 170); ctx.save(); ctx.translate(cx2, y + 110); ctx.scale(0.82, 0.82); chip(ctx, pt.year, 0, 0, p, pt.c || '#fff'); ctx.restore();
      ctx.font = FONT(40, 800); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (p > 0.5) ctx.fillText(pt.label, cx2, y + 205); });
    (v.gaps || []).forEach((g, i) => { if (Math.max(g.a, g.b) >= show) return; const xa = lerp(x0, x1, pts[g.a].pos), xb = lerp(x0, x1, pts[g.b].pos), p = eOut(prog(k, 0.8 + i * 0.5, 1.4 + i * 0.5)); if (p <= 0) return;
      const yy = y - 330; ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(xa, yy + 30); ctx.lineTo(xa, yy); ctx.lineTo(lerp(xa, xb, p), yy); if (p > 0.98) ctx.lineTo(xb, yy + 30); ctx.stroke();
      if (p > 0.6) { ctx.save(); ctx.translate((xa + xb) / 2, yy - 60); ctx.scale(0.8, 0.8); chip(ctx, g.t, 0, 0, eBack(prog(k, 1.1 + i * 0.5, 1.5 + i * 0.5)), g.c || '#FFF35C'); ctx.restore(); } });
  } else if (v.type === 'bill') {
    bill(ctx, cx, cy - 20, 1.25 * eBack(prog(k, 0.05, 0.6)), t, v.value || '50');
    if (v.emoji) v.emoji.forEach((e, i) => drawEmoji(ctx, e, cx + (i ? 330 : -330), cy + 330, 150, Math.sin(t * 2 + i) * 0.2, eBack(prog(k, 0.5 + i * 0.25, 0.9 + i * 0.25))));
  }
  ctx.restore();
}
function chip(ctx, txt, x, y, p, col) { if (p <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(p, p); ctx.font = FONT(52); const tw = ctx.measureText(txt).width;
  sticker(ctx, (c) => rr(c, -tw / 2 - 30, -44, tw + 60, 88, 44), col || '#fff', { shadow: 8, lw: 7 }); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, 3); ctx.restore(); }

// ---------- subtítulos karaoke (grupos de hasta 4 palabras)
function captions(ctx, t, words, y) {
  let gi = -1; for (let i = 0; i < words.length; i++) if (t >= words[i].s - 0.05) gi = i;
  if (gi < 0) return; const w0 = words[gi]; if (t > w0.e + 0.6 && (gi + 1 >= words.length || t < words[gi + 1].s - 0.05)) return;
  const g = w0.g, grp = words.filter(w => w.g === g);
  ctx.font = FONT(66); const sp = 22, widths = grp.map(w => ctx.measureText(w.w.toUpperCase()).width);
  let tw = widths.reduce((a, b) => a + b, 0) + sp * (grp.length - 1); let sc = tw > 960 ? 960 / tw : 1;
  ctx.save(); ctx.translate(W / 2, y); ctx.scale(sc, sc); let x = -tw / 2;
  const gStart = grp[0].s, pop = eBack(prog(t, gStart - 0.05, gStart + 0.18));
  ctx.scale(lerp(0.85, 1, pop), lerp(0.85, 1, pop));
  grp.forEach((w, i) => { const on = t >= w.s - 0.03 && t < (grp[i + 1] ? grp[i + 1].s - 0.03 : w.e + 0.6), ww = widths[i], up = w.w.toUpperCase();
    if (on) { ctx.fillStyle = INK; rr(ctx, x - 14 + 6, -46 + 6, ww + 28, 92, 16); ctx.fill(); ctx.fillStyle = '#FFF35C'; rr(ctx, x - 14, -46, ww + 28, 92, 16); ctx.fill(); }
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineWidth = 12; ctx.lineJoin = 'round'; ctx.strokeStyle = INK;
    if (!on) ctx.strokeText(up, x, 3); ctx.fillStyle = on ? INK : '#fff'; ctx.fillText(up, x, 3); x += ww + sp; });
  ctx.restore();
}

// ---------- marco
function frame(ctx, t, S, b) {
  const p = t / S.total;
  // barra de progreso
  ctx.fillStyle = rgba(INK, 0.25); rr(ctx, 60, 70, W - 120, 18, 9); ctx.fill(); ctx.fillStyle = INK; rr(ctx, 60, 70, (W - 120) * p, 18, 9); ctx.fill();
  // marca + número
  ctx.font = FONT(38); const bw = ctx.measureText(S.brand).width;
  sticker(ctx, (c) => rr(c, 60, 118, bw + 56, 70, 35), '#fff', { shadow: 6, lw: 6 }); ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(S.brand, 88, 155);
  ctx.font = FONT(38); const tw = ctx.measureText(S.tag).width;
  sticker(ctx, (c) => rr(c, W - 60 - tw - 56, 118, tw + 56, 70, 35), INK, { shadow: 6, lw: 6 }); ctx.fillStyle = '#FFF35C'; ctx.fillText(S.tag, W - 60 - tw - 28, 155);
}

window.CUR = { axolotl, drawEmoji, sticker, rr, FONT, rgba, rng, INK };
window.renderAt = function (ctx, t, S) {
  const bi = Math.max(0, S.beats.findIndex(b => t >= b.s && t < b.e)), b = S.beats[bi] || S.beats[S.beats.length - 1];
  const prev = S.beats[bi - 1];
  // cámara: golpe de zoom al iniciar cada bloque
  const kick = 1 + 0.035 * (1 - eOut(prog(t, b.s, b.s + 0.45))) ;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // transición: barrido diagonal del color nuevo
  const tp = prog(t, b.s, b.s + 0.38);
  if (prev && tp < 1) { background(ctx, t, prev.bg, bi - 1); ctx.save(); ctx.beginPath(); const e = eInOut(tp), X = lerp(-W * 0.6, W * 1.6, e); ctx.moveTo(-200, -200); ctx.lineTo(X + 400, -200); ctx.lineTo(X - 400, H + 200); ctx.lineTo(-200, H + 200); ctx.closePath(); ctx.clip(); background(ctx, t, b.bg, bi); ctx.restore(); }
  else background(ctx, t, b.bg, bi);
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(kick, kick); ctx.translate(-W / 2, -H / 2);
  headline(ctx, b, t, 420);
  visual(ctx, b, t, W / 2, 960);
  ctx.restore();
  captions(ctx, t, S.words, 1440);
  frame(ctx, t, S, b);
  // destello blanco breve en cada bloque marcado
  if (b.flash) { const f = 1 - prog(t, b.s, b.s + 0.25); if (f > 0) { ctx.fillStyle = `rgba(255,255,255,${0.6 * f})`; ctx.fillRect(0, 0, W, H); } }
};
})();
