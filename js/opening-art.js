/* The moving picture on the opening page: fine gold lines on the light page that drift and settle. Three options are on
   trial, picked with ?art=a, ?art=b or ?art=c; with none, the opening has no picture.
     a  the wall, engraved: evenly spaced lines turn gold where they cross the household's real paycheck wall
     b  the chapters around it: the same wall inside three slowly turning rings (the seal's rosettes), chapters round the rings
     c  saving to spending: a silk ribbon rises through the saving years, rolls as it flows, and gives off a strand a year
   It runs only while the opening is on screen, pauses with the tab, draws one still frame under reduced motion, and never
   blocks a key or a click. */

const OPART_INK = { gold: '#b98f42', deep: '#80591a', grey: '#c9c3b6', faint: '#e3dccd', base: '#1b1a18', text: '#6f6a60' };

function opartVariant() {
  if (typeof location === 'undefined') return '';
  const v = (new URLSearchParams(location.search).get('art') || '').toLowerCase();
  return ['a', 'b', 'c'].includes(v) ? v : '';
}

function opartEase(p) { p = Math.min(1, Math.max(0, p)); return p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2; }

/* The household's real-history wall: paycheck, shares sold, and which years were down (as chapter 5 colours them). */
function opartWallData() {
  const R = paycheckRuns(getHH());
  return { pay: R.fwd.paycheck, sold: R.fwd.sharesSold, down: R.retF.map((r, i) => payDown(R.retF, i)), first: R.first, last: R.last, n: R.n };
}

/* The engraved wall in box {x, y, w, h}: horizontal lines every `gap` px, gold inside a paycheck column, deep gold or grey
   inside a shares-sold column, faint grey elsewhere. Lines ripple a little outside the columns and lie almost still inside. */
function opartWall(ctx, box, D, t, still, o = {}) {
  const n = D.n, colW = box.w / n, inner = colW * .66, gut = (colW - inner) / 2;
  const base = box.y + box.h * .66, upH = box.h * .6, dnH = box.h * .3;
  const pmax = Math.max(...D.pay) * 1.04, smax = Math.max(1, ...D.sold);
  const rise = D.pay.map((_, i) => still ? 1 : opartEase((t - .25 - i * .045) / 1.1));
  const gap = o.gap || Math.min(6, Math.max(3.5, box.h / 200)), step = Math.max(1, Math.min(5, colW / 4));
  const P = { gold: new Path2D(), deep: new Path2D(), grey: new Path2D(), faint: new Path2D() };
  for (let k = 0, y = box.y + gap / 2; y < box.y + box.h; k++, y += gap) {
    let cur = null;
    for (let x = box.x; x <= box.x + box.w + .1; x += step) {
      const c = Math.min(n - 1, Math.floor((x - box.x) / colW)), lx = x - box.x - c * colW, inCol = lx >= gut && lx <= gut + inner;
      const amp = inCol ? .35 : 1.5, wy = y + (still ? 0 : amp * Math.sin(x * .011 + t * .55 + k * .37));
      let cls = 'faint';
      if (inCol && wy <= base && wy >= base - D.pay[c] / pmax * upH * rise[c]) cls = 'gold';
      else if (inCol && wy > base && wy <= base + D.sold[c] / smax * dnH * rise[c]) cls = D.down[c] ? 'deep' : 'grey';
      if (o.clip && !o.clip(x, wy)) cls = null;
      if (cls !== cur) { if (cls) P[cls].moveTo(x, wy); cur = cls; } else if (cls) P[cls].lineTo(x, wy);
    }
  }
  ctx.lineCap = 'round';
  opartFaint(ctx, box, P.faint, o.clip);
  [['grey', 1], ['deep', 1.1], ['gold', 1.1]].forEach(([c, w]) => { ctx.strokeStyle = OPART_INK[c]; ctx.lineWidth = w; ctx.stroke(P[c]); });
  ctx.strokeStyle = OPART_INK.base; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(box.x, base); ctx.lineTo(box.x + box.w, base); ctx.stroke();
}

/* The faint lines round the wall, drawn on a layer of their own that fades to nothing at the box's edges (a clipped
   wall, as in b, needs no fade). */
let opartLayer = null;
function opartFaint(ctx, box, path, clipped) {
  const m = ctx.getTransform();
  if (clipped) { ctx.strokeStyle = OPART_INK.faint; ctx.lineWidth = .6; ctx.stroke(path); return; }
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  if (!opartLayer) opartLayer = document.createElement('canvas');
  if (opartLayer.width !== cw || opartLayer.height !== ch) { opartLayer.width = cw; opartLayer.height = ch; }
  const L = opartLayer.getContext('2d');
  L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'source-over'; L.clearRect(0, 0, cw, ch); L.setTransform(m);
  L.lineCap = 'round'; L.strokeStyle = OPART_INK.faint; L.lineWidth = .6; L.stroke(path);
  L.globalCompositeOperation = 'destination-in';
  const gx = L.createLinearGradient(box.x, 0, box.x + box.w, 0), gy = L.createLinearGradient(0, box.y, 0, box.y + box.h);
  [[0, 0], [.1, 1], [.9, 1], [1, 0]].forEach(([at, a]) => { gx.addColorStop(at, `rgba(0,0,0,${a})`); gy.addColorStop(at, `rgba(0,0,0,${a})`); });
  L.fillStyle = gx; L.fillRect(box.x, box.y, box.w, box.h); L.fillStyle = gy; L.fillRect(box.x, box.y, box.w, box.h);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(opartLayer, 0, 0); ctx.restore();
}

/* a: the wall fills the picture. */
function opartA(ctx, W, H, t, still, D) {
  opartWall(ctx, { x: 0, y: H * .04, w: W, h: H * .92 }, D, t, still);
}

/* b: the wall in a circle, inside the seal's three rosettes turning slowly, each drawn as a band of fine strands. */
function opartBGeom(W, H) {
  const label = Math.min(190, Math.max(110, W * .2));
  const R = Math.max(90, Math.min((W / 2 - label) / 1.14, H * .36));
  return { cx: W / 2, cy: H * .5, R };
}
function opartB(ctx, W, H, t, still, D) {
  const { cx, cy, R } = opartBGeom(W, H), s = R / 46;
  const grow = still ? 1 : opartEase(t / 1.6);
  [[46, 1], [40, -1], [34, 1]].forEach(([r, dir], q) => {
    const turn = still ? 0 : dir * t * .035;
    for (let strand = -1; strand <= 1; strand++) {
      ctx.beginPath();
      for (let k = 0; k <= 480; k++) {
        const a = k / 480 * Math.PI * 2, z = (r + 3.2 * Math.cos(12 * (a - turn) + q * Math.PI)) * s + strand * 2.6;
        const g = z * grow, X = cx + g * Math.cos(a), Y = cy + g * Math.sin(a);
        k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
      }
      ctx.strokeStyle = strand ? OPART_INK.grey : OPART_INK.gold; ctx.lineWidth = strand ? .55 : .9; ctx.stroke();
    }
  });
  const r = 29 * s, box = { x: cx - r * .86, y: cy - r * .78, w: 1.72 * r, h: r * 1.56 };
  opartWall(ctx, box, D, t, still, { gap: Math.max(3, r / 30), clip: (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r });
}
/* Places the chapter list round the rings: eight fixed points, the first at the top, clockwise. */
function opartPlaceRing(fig, W, H) {
  const { cx, cy, R } = opartBGeom(W, H), far = R * 1.16;
  fig.querySelectorAll('.toc li').forEach((li, k, all) => {
    const a = -Math.PI / 2 + k / all.length * Math.PI * 2, x = cx + far * Math.cos(a), y = cy + far * Math.sin(a), c = Math.cos(a);
    li.style.left = x + 'px'; li.style.top = y + 'px';
    li.style.transform = `translate(${Math.abs(c) < .2 ? -50 : c < 0 ? -100 : 0}%, ${Math.sin(a) < -.9 ? -100 : Math.sin(a) > .9 ? 0 : -50}%)`;
    li.style.textAlign = Math.abs(c) < .2 ? 'center' : c < 0 ? 'right' : 'left';
  });
}

/* c: a ribbon whose width is the savings: it rises through the working years, peaks at retirement, and narrows as it
   pays out, rolling as it flows (the roll travels left to right). From retirement on, one strand a year drops to the
   line below: the paycheck. */
function opartC(ctx, W, H, t, still) {
  const peak = .42, years = 26, top = H * .12, span = H * .46, floor = H * .86, N = 18;
  const bal = s => s < peak ? .1 + .9 * Math.pow(s / peak, 1.7) : 1 - .42 * ((s - peak) / (1 - peak)) + .025 * Math.sin((s - peak) * 38);
  const yAt = s => top + (1 - bal(s)) * span;
  const reveal = still ? 1 : opartEase(t / 2.4);
  ctx.lineCap = 'round';
  for (let i = 0; i < N; i++) {
    const u = (i + .5) / N - .5;
    ctx.beginPath();
    for (let x = 0; x <= W * reveal; x += 4) {
      const s = x / W, half = (10 + 46 * bal(s)) * (H / 1000), th = s * 11 - (still ? 0 : t * .7);
      const y = yAt(s) + u * 2 * half * Math.cos(th) + (still ? 0 : Math.sin(s * 6 + t * .4) * 1.2);
      x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = Math.abs(u) > .4 ? OPART_INK.grey : OPART_INK.gold; ctx.lineWidth = .8; ctx.stroke();
  }
  for (let k = 0; k < years; k++) {
    const s = peak + (k + .5) / years * (1 - peak), x = s * W;
    const show = still ? 1 : opartEase((t - 1.5 - k * .06) / .9);
    if (show <= 0 || x > W * reveal) continue;
    const y0 = yAt(s) + 8, y1 = y0 + (floor - y0) * show;
    ctx.beginPath(); ctx.moveTo(x, y0);
    ctx.bezierCurveTo(x, y0 + (y1 - y0) * .4, x + (still ? 0 : Math.sin(t * .6 + k) * 2), y0 + (y1 - y0) * .7, x, y1);
    ctx.strokeStyle = OPART_INK.gold; ctx.lineWidth = .9; ctx.stroke();
  }
  ctx.strokeStyle = OPART_INK.base; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, floor); ctx.lineTo(W, floor); ctx.stroke();
  const px = peak * W;
  ctx.strokeStyle = OPART_INK.grey; ctx.setLineDash([2, 4]);
  ctx.beginPath(); ctx.moveTo(px, top - H * .05); ctx.lineTo(px, floor); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = OPART_INK.text; ctx.font = `500 ${Math.round(Math.max(12, Math.min(16, H / 60)))}px Archivo, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('Saving', px / 2, floor + 24); ctx.fillText('Spending', (px + W) / 2, floor + 24);
  ctx.fillStyle = OPART_INK.deep; ctx.fillText('Retirement', px, top - H * .065);
}

function opartCaption(v, D) {
  if (v === 'c') return 'Savings grow while you work, then become the paycheck: <b>one strand for each year</b> of spending.';
  return `<b>${D.n} years of paychecks</b>, ${D.first} to ${D.last}, in the order the markets came. Above the line, the paycheck; below it, the shares sold to pay it, darker in and just after a down year.`;
}

/* Starts the picture in <figure class="opart">. Returns nothing; it stops itself once the figure leaves the page. */
function startOpeningArt(fig, v) {
  const cv = fig.querySelector('canvas'), ctx = cv.getContext('2d');
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const D = v === 'c' ? null : opartWallData();
  fig.querySelector('figcaption').innerHTML = opartCaption(v, D);
  let W = 0, H = 0, raf = 0;
  const t0 = performance.now();
  window.opartFrames = 0;
  const paint = t => {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    const dpr = cv.width / (W || 1); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (v === 'a') opartA(ctx, W, H, t, still, D); else if (v === 'b') opartB(ctx, W, H, t, still, D); else opartC(ctx, W, H, t, still);
  };
  const size = () => {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr));
    if (v === 'b') opartPlaceRing(fig, W, H);
    if (still) paint(99);
  };
  const ro = new ResizeObserver(size); ro.observe(cv); size();
  if (still) return;
  const frame = now => {
    if (!cv.isConnected) { ro.disconnect(); window.opartRunning = false; return; }
    paint((now - t0) / 1000); window.opartFrames++;
    raf = requestAnimationFrame(frame);
  };
  window.opartRunning = true;
  raf = requestAnimationFrame(frame);
}
