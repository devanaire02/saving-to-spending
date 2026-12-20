/* The paycheck wall: one column per year. Above the baseline, the paycheck (stacked layers); below it, what was sold
   to pay it. Every chapter draws through drawWall, so one picture carries the whole story. Look: mock-up D.

   drawWall(svg, spec) → Promise, resolved when the wall has settled.
   spec = {
     years: [2000, ...],
     above: [{ key, label, color: hex | (i) → hex, values: [] }],   stacked up from the baseline, first layer lowest
     below: [{ key, label, color: hex | (i) → hex, values: [] }],   stacked down from the baseline
     marks: [{ i, text }],          small gold labels over column i (the return in a down year); one that would touch
                                    another moves up a line
     bands: [{ from, to, label }],  horizontal bands in paycheck units (essential, won't give up, flexible)
     notes: [{ i, text }],          one line under the wall, starting at column i: reading text (ink, upright Archivo)
     yMax?, belowMax?,              fixed scales, so steps of a chapter compare like with like (raised if a column is taller)
     format?: v → text              y-axis labels (default: dollars, $50k)
     bare?: true                    a tiny wall: no axis, gridlines or year labels, columns fill the box
   }
   It is idempotent. When the year count matches the wall already drawn, columns move from where they are to the new
   values over 750 ms with the global easing; otherwise, or when motion is reduced, the wall is drawn at once. */

const WALL_MS = 750;
const WALL_INK = { grid: '#e4dccb', axis: '#6f6a60', year: '#3a3732', base: '#1b1a18', mark: '#80591a', note: '#1b1a18', band: '#efe8da', bandLabel: '#3a3732', bandEdge: '#6f6a60', halo: '#fffefb' };

/* cubic-bezier(.4,0,.2,1): solve x(t) = p for t by Newton steps, then return y(t). */
function wallEase(p) {
  const x1 = 0.4, y1 = 0, x2 = 0.2, y2 = 1;
  const bx = t => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = t => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  const dx = t => 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t;
  let t = p;
  for (let k = 0; k < 8; k++) { const d = dx(t); if (Math.abs(d) < 1e-6) break; t -= (bx(t) - p) / d; t = Math.min(1, Math.max(0, t)); }
  return by(t);
}

function wallNiceStep(raw) {
  const m = 10 ** Math.floor(Math.log10(raw)), f = raw / m;
  return m * (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10);
}

function wallMoney(v) {
  if (v >= 1e6) return '$' + +(v / 1e6).toFixed(2) + 'M';
  if (v >= 1e3) return '$' + +(v / 1e3).toFixed(1) + 'k';
  return '$' + Math.round(v);
}

const wallSum = (layers, i) => layers.reduce((s, l) => s + Math.max(0, +l.values[i] || 0), 0);
const wallColor = (c, i) => typeof c === 'function' ? c(i) : c;
const wallEsc = escHtml;   // js/app.js

/* What moves: layer values by key, the two scales, and where the plot's top, baseline and bottom sit (these shift when
   a step adds or removes marks, notes or the layers below, so they move with the columns rather than jump). */
function wallValues(spec, g) {
  const n = spec.years.length, num = l => Array.from({ length: n }, (_, i) => Math.max(0, +l.values[i] || 0));
  const above = spec.above || [], below = spec.below || [];
  const topMax = Math.max(0, ...spec.years.map((_, i) => wallSum(above, i)));
  const botMax = Math.max(0, ...spec.years.map((_, i) => wallSum(below, i)));
  return {
    n,
    above: Object.fromEntries(above.map(l => [l.key, num(l)])),
    below: Object.fromEntries(below.map(l => [l.key, num(l)])),
    // A fixed scale is kept unless a column would run past it.
    yMax: spec.yMax > 0 ? Math.max(spec.yMax, topMax) : (topMax > 0 ? topMax * 1.06 : 1),
    belowMax: spec.belowMax > 0 ? Math.max(spec.belowMax, botMax) : (botMax > 0 ? botMax : 1),
    top: g.top, base: g.base, belowEnd: g.belowEnd
  };
}

/* Values part way from a to b; layers missing from a grow from zero. */
function wallMix(a, b, t) {
  const lerp = (x, y) => x + (y - x) * t, side = k => Object.fromEntries(Object.entries(b[k]).map(([key, v]) =>
    [key, v.map((y, i) => lerp(a[k][key] ? a[k][key][i] : 0, y))]));
  const out = { n: b.n, above: side('above'), below: side('below') };
  for (const k of ['yMax', 'belowMax', 'top', 'base', 'belowEnd']) out[k] = lerp(a[k], b[k]);
  return out;
}

/* Sizes from the box the wall sits in. Type scales with the box and never goes under 12px. */
function wallGeometry(svg, spec) {
  const r = svg.getBoundingClientRect(), W = r.width, H = r.height;
  const fs = Math.max(12, Math.min(16, W / 72, H / 26)), noteFs = Math.max(13, Math.min(18, fs * 1.15));   // notes: small Archivo
  const n = spec.years.length, hasBelow = (spec.below || []).length > 0, hasNotes = (spec.notes || []).length > 0;
  if (spec.bare) {
    const bw = W / Math.max(1, n);
    return { W, H, fs, noteFs, n, axisW: 0, plotW: Math.max(1, W), bw, gap: Math.max(1, bw * 0.24), top: 1, base: H - 1, belowEnd: H - 1, yearsY: H };
  }
  const axisW = fs * 4.2, plotW = Math.max(1, W - axisW), bw = plotW / Math.max(1, n), gap = Math.max(2, bw * 0.24);
  const yearsY = H - fs * 0.35, belowEnd = yearsY - fs * 1.35 - (hasNotes ? noteFs * 1.5 : 0);
  const top = fs * ((spec.marks || []).length ? 2.6 : 1.2);
  const base = hasBelow ? top + (belowEnd - top) * 0.62 : belowEnd;
  return { W, H, fs, noteFs, n, axisW, plotW, bw, gap, top, base, belowEnd, yearsY };
}

/* Builds the wall's elements for a spec (texts and colors final), with no geometry yet. */
function wallBuild(svg, spec, g) {
  const fmt = spec.format || wallMoney, v = wallValues(spec, g), step = wallNiceStep(v.yMax / 5), ticks = [];
  if (!spec.bare) for (let t = step; t <= v.yMax * 1.0001; t += step) ticks.push(t);
  let h = '';
  h += ticks.map(t => `<line data-tick="${t}" x1="0" x2="${g.plotW}" stroke="${WALL_INK.grid}"/>` +
    `<text data-role="axis" data-tick="${t}" x="${g.W}" text-anchor="end" font-size="${g.fs}" fill="${WALL_INK.axis}">${wallEsc(fmt(t))}</text>`).join('');
  h += (spec.bands || []).map((b, k) => `<rect data-band="${k}" x="0" width="${g.plotW}" fill="${k % 2 ? 'none' : WALL_INK.band}"/>`).join('');
  const cols = (side, layers) => layers.map(l => spec.years.map((_, i) =>
    `<rect data-side="${side}" data-k="${wallEsc(l.key)}" data-i="${i}" x="${(i * g.bw + g.gap / 2).toFixed(2)}" width="${Math.max(1, g.bw - g.gap).toFixed(2)}" fill="${wallColor(l.color, i)}"/>`).join('')).join('');
  h += cols('above', spec.above || []) + cols('below', spec.below || []);
  h += `<line data-role="base" x1="0" x2="${g.plotW}" stroke="${WALL_INK.base}" stroke-width="1.5"/>`;
  // Band edges and names sit over the columns, so the presenter can show which layer covers which band.
  h += (spec.bands || []).map((b, k) => `<line data-band="${k}" x1="0" x2="${g.plotW}" stroke="${WALL_INK.bandEdge}" stroke-dasharray="4 4"/>` +
    `<text data-role="band" data-band="${k}" x="${g.fs * 0.4}" font-size="${g.fs}" font-weight="600" fill="${WALL_INK.bandLabel}" stroke="${WALL_INK.halo}" stroke-width="${(g.fs * 0.3).toFixed(1)}" stroke-linejoin="round" paint-order="stroke">${wallEsc(b.label)}</text>`).join('');
  h += (spec.marks || []).map((m, k) => `<text data-role="mark" data-m="${k}" x="${(m.i + 0.5) * g.bw}" text-anchor="middle" font-size="${g.fs}" font-weight="600" fill="${WALL_INK.mark}">${wallEsc(m.text)}</text>`).join('');
  const last = g.n - 1, showLast = last % 5 === 0 || last % 5 >= 3;
  if (!spec.bare) h += spec.years.map((yr, i) => (i % 5 === 0 || (i === last && showLast)) ?
    `<text data-role="year" x="${(i + 0.5) * g.bw}" y="${g.yearsY}" text-anchor="middle" font-size="${g.fs}" fill="${WALL_INK.year}">${wallEsc(yr)}</text>` : '').join('');
  h += (spec.notes || []).map(nt => {
    const right = nt.i > g.n * 0.6, x = right ? (nt.i + 1) * g.bw : nt.i * g.bw;
    return `<text data-role="note" x="${x}" y="${g.belowEnd + g.noteFs * 1.15}" text-anchor="${right ? 'end' : 'start'}" font-size="${g.noteFs}" fill="${WALL_INK.note}">${wallEsc(nt.text)}</text>`;
  }).join('');
  svg.innerHTML = h;
  const q = s => [...svg.querySelectorAll(s)];
  return {
    ticks: q('line[data-tick]'), tickText: q('text[data-tick]'), bandRect: q('rect[data-band]'), bandEdge: q('line[data-band]'), bandText: q('text[data-band]'),
    rects: q('rect[data-side]'), base: svg.querySelector('[data-role="base"]'), marks: q('text[data-role="mark"]'),
    // Each mark's width, for keeping marks apart (an estimate where the text cannot be measured).
    markW: q('text[data-role="mark"]').map(e => (e.getComputedTextLength && e.getComputedTextLength()) || g.fs * 0.62 * e.textContent.length)
  };
}

/* Places every moving part for a set of values. */
function wallPlace(st, v) {
  const { g, el, spec } = st, yp = x => v.base - (v.base - v.top) * x / v.yMax, ys = u => (v.belowEnd - v.base - 3) * u / v.belowMax;
  el.ticks.forEach((e, k) => {
    // A gridline above the plot's top (while the scale grows) stays hidden until it moves into the plot.
    const y = yp(+e.dataset.tick), vis = y >= v.top - 0.5 ? 'visible' : 'hidden';
    e.setAttribute('y1', y); e.setAttribute('y2', y); e.setAttribute('visibility', vis);
    el.tickText[k].setAttribute('y', y + g.fs / 3); el.tickText[k].setAttribute('visibility', vis);
  });
  (spec.bands || []).forEach((b, k) => {
    const y0 = Math.max(v.top, yp(b.to)), y1 = Math.min(v.base, yp(b.from));
    el.bandRect[k].setAttribute('y', y0); el.bandRect[k].setAttribute('height', Math.max(0, y1 - y0));
    el.bandEdge[k].setAttribute('y1', y0); el.bandEdge[k].setAttribute('y2', y0);
    el.bandText[k].setAttribute('y', y0 + g.fs * 1.1);
  });
  const upTo = Array(v.n).fill(0), downTo = Array(v.n).fill(0);
  el.rects.forEach(r => {
    const i = +r.dataset.i, val = v[r.dataset.side][r.dataset.k][i];
    if (r.dataset.side === 'above') {
      const y0 = yp(upTo[i]), y1 = yp(upTo[i] + val); upTo[i] += val;
      r.setAttribute('y', y1); r.setAttribute('height', Math.max(0, y0 - y1));
    } else {
      const y0 = v.base + 3 + ys(downTo[i]), hgt = ys(val); downTo[i] += val;
      r.setAttribute('y', y0); r.setAttribute('height', Math.max(0, hgt));
    }
  });
  el.base.setAttribute('y1', v.base); el.base.setAttribute('y2', v.base);
  // Marks sit over their columns; a mark that would touch one already placed moves up a line until it is clear.
  const placed = [], line = g.fs * 1.15, pad = g.fs * 0.25;
  el.marks.forEach((e, k) => {
    const cx = (spec.marks[k].i + 0.5) * g.bw, x0 = cx - el.markW[k] / 2 - pad, x1 = cx + el.markW[k] / 2 + pad;
    let y = yp(upTo[spec.marks[k].i]) - g.fs * 0.7;
    for (let tries = 0; tries < 6 && placed.some(b => x0 < b.x1 && b.x0 < x1 && Math.abs(b.y - y) < line); tries++) y -= line;
    placed.push({ x0, x1, y });
    e.setAttribute('y', y);
  });
}

/* One observer for every wall: redraw at the new size, without motion, when a wall's box changes size. A wall taken off
   the page is no longer watched. */
let wallSizes = null;
function wallWatch(svg) {
  if (typeof ResizeObserver === 'undefined') return;
  wallSizes = wallSizes || new ResizeObserver(entries => entries.forEach(({ target: svg }) => {
    const st = svg.__wall;
    if (!svg.isConnected || !st) { wallSizes.unobserve(svg); if (st) st.watched = false; return; }
    const r = svg.getBoundingClientRect();
    if (Math.abs(r.width - st.size.width) < 0.5 && Math.abs(r.height - st.size.height) < 0.5) return;
    st.size = r; if (st.stop) st.stop();
    st.g = wallGeometry(svg, st.spec); st.el = wallBuild(svg, st.spec, st.g); st.cur = wallValues(st.spec, st.g); wallPlace(st, st.cur);
  }));
  wallSizes.observe(svg);
}

function drawWall(svg, spec) {
  const st = svg.__wall || (svg.__wall = {});
  if (st.stop) st.stop();                        // a newer drawing replaces one still moving; it starts from where that one is
  const n = spec.years.length, inRange = m => Number.isInteger(m.i) && m.i >= 0 && m.i < n;
  spec = { ...spec, marks: (spec.marks || []).filter(inRange), notes: (spec.notes || []).filter(inRange) };
  st.spec = spec; st.g = wallGeometry(svg, spec); st.el = wallBuild(svg, spec, st.g);
  const to = wallValues(spec, st.g), from = st.cur;
  st.size = svg.getBoundingClientRect();
  if (!st.watched) { st.watched = true; wallWatch(svg); }
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!from || from.n !== to.n || reduced) { st.cur = to; wallPlace(st, to); return Promise.resolve(); }
  return new Promise(resolve => {
    const t0 = performance.now();
    let raf = 0;
    st.stop = () => { cancelAnimationFrame(raf); st.stop = null; resolve(); };
    const frame = now => {
      const p = Math.min(1, (now - t0) / WALL_MS);
      st.cur = p < 1 ? wallMix(from, to, wallEase(p)) : to;
      wallPlace(st, st.cur);
      if (p < 1) raf = requestAnimationFrame(frame); else { st.stop = null; resolve(); }
    };
    wallPlace(st, st.cur = wallMix(from, to, 0));
    raf = requestAnimationFrame(frame);
  });
}
