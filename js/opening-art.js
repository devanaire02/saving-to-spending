/* The chart on the opening page: the household's savings by age. Savings climb to the portfolio at retirement (what was saved,
   and the growth on top of it), then come down as paychecks; the bars underneath show what is saved and paid out each year.
   It draws itself once, then gold marks move up through the saving years and down through the spending years. It runs only
   while the opening is on screen, pauses with the tab, draws one still frame under reduced motion, and never blocks a key
   or a click. The earlier options (?art=a, b and c) are in git at 3cf0063. */

const OPART_INK = { gold: '#b98f42', deep: '#80591a', faint: '#e3dccd', base: '#1b1a18', text: '#6f6a60', ink2: '#3a3732', halo: '#fdfbf5', grown: '#f5ecd6', put: '#dfc88f', kept: '#f7f0df' };

function opartEase(p) { p = Math.min(1, Math.max(0, p)); return p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2; }

/* The arithmetic behind it, in today's dollars: level saving for OPART_SAVE years reaches the household's portfolio at
   retirement, then its paycheck comes out for OPART_SPEND years, with savings growing OPART_REAL above inflation. */
const OPART_SAVE = 35, OPART_SPEND = 30, OPART_REAL = .04;

function opartLife(hh) {
  const r = OPART_REAL, put = hh.start * r / ((1 + r) ** OPART_SAVE - 1), bal = [0], paid = [];
  for (let k = 0; k < OPART_SAVE; k++) bal.push(bal[k] * (1 + r) + put);
  let b = hh.start;
  for (let k = 0; k < OPART_SPEND; k++) { b *= 1 + r; const out = Math.min(b, hh.pay); paid.push(out); b -= out; bal.push(b); }
  const gone = paid.findIndex(v => v < hh.pay - .5);
  return { put, pay: hh.pay, bal, paid, start: hh.start, end: b, age: hh.ages[0], wentIn: put * OPART_SAVE,
    cameOut: paid.reduce((a, v) => a + v, 0), goneAge: gone < 0 ? null : hh.ages[0] + gone };
}

function opartShort(v) { return v >= 999500 ? '$' + Math.round(v / 1e5 + 1e-6) / 10 + 'M' : '$' + Math.round(v / 1e3) + 'k'; }
/* What was saved, the growth on top and the total, rounded so that the two parts always add up to the total shown. */
function opartParts(D) {
  const cut = D.wentIn >= 999500 && D.start % 1e5 === 0 ? 1e5 : D.start % 1e4 === 0 ? 1e4 : 1e3;
  const total = Math.round(D.start / cut) * cut, saved = Math.round(D.wentIn / cut) * cut;
  const say = v => v >= 1e6 ? '$' + +(v / 1e6).toFixed(3) + 'M' : '$' + Math.round(v / 1e3) + 'k';
  return { saved: say(saved), growth: say(total - saved), total: say(total) };
}
function opartThousands(v) { return '$' + (Math.round(v / 1000) * 1000).toLocaleString('en-US'); }

/* Text in runs of [text, weight, color], from x (or ending at x), so a number can sit in bold beside its label. */
function opartRuns(ctx, runs, x, y, px, right, halo) {
  const font = w => `${w} ${px}px Archivo, sans-serif`;
  let w = 0; runs.forEach(r => { ctx.font = font(r[1]); r[3] = ctx.measureText(r[0]).width; w += r[3]; });
  let at = right ? x - w : x; ctx.textAlign = 'left';
  runs.forEach(r => {
    ctx.font = font(r[1]);
    if (halo) { ctx.strokeStyle = halo; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.strokeText(r[0], at, y); }
    ctx.fillStyle = r[2]; ctx.fillText(r[0], at, y); at += r[3];
  });
  return w;
}

function opartDraw(ctx, W, H, t, still, D) {
  const I = OPART_INK, n = OPART_SAVE + OPART_SPEND, f = Math.round(Math.max(12.5, Math.min(17, H / 46)) * 2) / 2;
  const big = Math.max(30, Math.min(58, H * .07)), top = big + f * 3.2, floor = H * .7, up = floor - top;
  const step = wallNiceStep(D.start / 3), yMax = Math.max(...D.bal), X = k => k / n * W, Y = v => floor - v / yMax * up, px = X(OPART_SAVE);
  const at = k => { const i = Math.min(n - 1, Math.floor(k)); return D.bal[i] + (D.bal[i + 1] - D.bal[i]) * (k - i); };
  const put = k => D.put * k;
  const reach = still ? n + 6 : opartEase(t / 3.4) * (n + 6);                             // the year the drawing has reached
  const shown = k => still ? 1 : Math.min(1, Math.max(0, (reach - k) / 5));        // a label fades in once its year is drawn
  const say = (k, draw) => { const a = shown(k); if (a > 0) { ctx.globalAlpha = a; draw(); ctx.globalAlpha = 1; } };

  // Dollar gridlines.
  ctx.lineWidth = 1; ctx.strokeStyle = I.faint; ctx.textAlign = 'left'; ctx.font = `400 ${f - 1}px Archivo, sans-serif`; ctx.fillStyle = I.text;
  for (let v = step; v <= yMax * 1.001; v += step) {
    ctx.beginPath(); ctx.moveTo(0, Y(v)); ctx.lineTo(W, Y(v)); ctx.stroke(); ctx.fillText(wallMoney(v), 0, Y(v) - f * .4);
  }

  // The savings: what went in, its growth, and what is left while it pays.
  const area = (from, to, hi, lo, color) => {
    const end = Math.min(to, reach); if (end <= from) return;
    ctx.beginPath(); ctx.moveTo(X(from), Y(lo(from)));
    for (let k = from; k < end; k += .5) ctx.lineTo(X(k), Y(hi(k)));
    ctx.lineTo(X(end), Y(hi(end)));
    for (let k = end; k > from; k -= .5) ctx.lineTo(X(k), Y(lo(k)));
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  };
  area(0, OPART_SAVE, put, () => 0, I.put);
  area(0, OPART_SAVE, at, put, I.grown);
  area(OPART_SAVE, n, at, () => 0, I.kept);

  if (reach > 0) {                                                                   // the top of what was saved, where the growth starts
    const e = Math.min(OPART_SAVE, reach); ctx.beginPath(); ctx.moveTo(0, floor); ctx.lineTo(X(e), Y(put(e)));
    ctx.strokeStyle = I.gold; ctx.lineWidth = 1.4; ctx.stroke();
  }

  // One strand for each year, from the line to the savings.
  ctx.beginPath();
  for (let k = 1; k < n; k++) if (k <= reach && k !== OPART_SAVE) { ctx.moveTo(X(k), floor); ctx.lineTo(X(k), Y(at(k))); }
  ctx.strokeStyle = I.gold; ctx.globalAlpha = .55; ctx.lineWidth = .8; ctx.stroke(); ctx.globalAlpha = 1;

  // The savings line: fine silk lines under one strong edge, wider where the savings are larger.
  const curve = (off, a = 0, b = Math.min(n, reach)) => {
    ctx.beginPath();
    for (let k = a; ; k = Math.min(b, k + .5)) { const v = at(k), y = Math.min(floor, Y(v) + off * v / yMax); k === a ? ctx.moveTo(X(k), y) : ctx.lineTo(X(k), y); if (k >= b) break; }
    ctx.stroke();
  };
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = I.gold;
  if (reach > 0) { ctx.lineWidth = .8; for (let q = 1; q <= 6; q++) curve(q * up * .011); ctx.lineWidth = 2.4; curve(0); }

  // Money moving: up the strands into the savings while saving, down them as paychecks after.
  if (!still && t > 3.8) {
    const T = t - 3.8, on = Math.min(1, T / 1.5), CUT = 8;
    ctx.strokeStyle = I.gold; ctx.lineWidth = 2.2; ctx.lineCap = 'butt';
    for (let k = 2; k < n; k++) {
      if (k === OPART_SAVE) continue;
      const p = (T * .11 + k * .618) % 1.6; if (p > 1.2) continue;
      const y0 = floor, y1 = Y(at(k)), dir = k < OPART_SAVE ? 1 : -1;
      for (let q = 0; q < CUT; q++) {
        const a = Math.min(1, Math.max(0, p - q * .025)), b = Math.min(1, Math.max(0, p - (q + 1) * .025)); if (a <= b) continue;
        const h = s => dir > 0 ? y0 + (y1 - y0) * s : y1 + (y0 - y1) * s;
        ctx.globalAlpha = on * (1 - q / CUT) * .9; ctx.beginPath(); ctx.moveTo(X(k), h(b)); ctx.lineTo(X(k), h(a)); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // The line, the ages and retirement.
  ctx.strokeStyle = I.base; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, floor); ctx.lineTo(W, floor); ctx.stroke();
  if (reach >= OPART_SAVE) { ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, floor); ctx.lineTo(px, Y(D.start)); ctx.stroke(); }
  ctx.font = `400 ${f}px Archivo, sans-serif`; ctx.fillStyle = I.ink2;
  for (let k = 0; k <= n; k += k === 0 ? 15 : 10) { ctx.textAlign = k === 0 ? 'left' : k === n ? 'right' : 'center'; ctx.fillText((k === 0 ? 'Age ' : '') + (D.age - OPART_SAVE + k), X(k), floor + f * 1.5); }

  // Labels on the graph. Two brackets at retirement stack what was saved and the growth on top of it up to the total.
  const two = up > 300, num = Math.max(20, f * 1.6), P = opartParts(D), brX = px - f * .55, txX = brX - f * .75;
  const bracket = (lo, hi) => {
    const a = Y(lo) - 3, b = Y(hi) + 3; ctx.beginPath(); ctx.moveTo(brX - f * .4, a); ctx.lineTo(brX, a); ctx.lineTo(brX, b); ctx.lineTo(brX - f * .4, b);
    ctx.strokeStyle = I.deep; ctx.lineWidth = 1.5; ctx.lineJoin = 'miter'; ctx.stroke();
  };
  const tag = (label, v, y, halo) => {
    if (two) {
      ctx.font = `400 ${num}px Newsreader, serif`; ctx.textAlign = 'right'; ctx.strokeStyle = halo; ctx.lineWidth = 7; ctx.lineJoin = 'round';
      ctx.strokeText(v, txX, y); ctx.fillStyle = I.base; ctx.fillText(v, txX, y);
      opartRuns(ctx, [[label, 500, I.ink2]], txX, y + f * 1.25, f, true, halo);
    } else opartRuns(ctx, [[label + '  ', 400, I.ink2], [v, 600, I.base]], txX, y + f * .35, f, true, halo);
  };
  const kL = OPART_SAVE - (two ? 7 : 11);
  say(OPART_SAVE, () => {
    bracket(put(OPART_SAVE), D.start); bracket(0, put(OPART_SAVE));
    // Growth sits low, where the savings line is clear of it; in a short window it stacks, or drops the word, rather than cover the line.
    const lid = Y(put(OPART_SAVE)), more = '+' + P.growth;
    if (two) tag('growth', more, lid - f * 1.95, I.grown);
    else {
      ctx.font = `600 ${f}px Archivo, sans-serif`; const wN = ctx.measureText(more).width; ctx.font = `400 ${f}px Archivo, sans-serif`; const wL = ctx.measureText('growth  ').width;
      const room = w => { const v = at((txX - w - 4) / W * n); return lid - (Y(v) + v / yMax * up * .066); };
      const bold = [more, 600, I.base], word = ['growth', 400, I.ink2];
      if (room(wN + wL) > f * 1.7) opartRuns(ctx, [['growth  ', 400, I.ink2], bold], txX, lid - f * .55, f, true, I.grown);
      else if (room(Math.max(wN, wL)) > f * 2.5) { opartRuns(ctx, [bold], txX, lid - f * 1.55, f, true, I.grown); opartRuns(ctx, [word], txX, lid - f * .5, f, true, I.grown); }
      else opartRuns(ctx, [bold], txX, lid - f * .55, f, true, I.grown);
    }
    tag('saved', P.saved, (Y(put(kL)) + floor) / 2, I.put);
    ctx.textAlign = 'center'; ctx.font = `300 ${big}px Newsreader, serif`; ctx.fillStyle = I.base; ctx.fillText(P.total, px, Y(D.start) - f * .9);
    ctx.font = `500 ${f}px Archivo, sans-serif`; ctx.fillStyle = I.deep; ctx.fillText('Retirement, age ' + D.age, px, Y(D.start) - f * 1.5 - big * .86);
  });
  say(n - 1, () => {
    const last = D.age + OPART_SPEND, runs = D.goneAge ? [['Spent by age ', 400, I.ink2], [String(D.goneAge), 600, I.base]] : [[opartShort(D.end), 600, I.base], [' still there at ' + last, 400, I.ink2]];
    ctx.font = `500 ${f}px Archivo, sans-serif`;
    const span = ctx.measureText(runs.map(r => r[0]).join('')).width;
    opartRuns(ctx, runs, W, Math.min(Y(at(Math.max(0, n * (1 - span / W)))), Y(D.end)) - f * .8, f, true, I.halo);
  });

  // Underneath, year by year: what is set aside, then what it pays, on one scale.
  const rowY = floor + f * 3.9, foot = H - 2, tall = foot - rowY - f * .9, most = Math.max(D.put, D.pay), wide = W / n * .62;
  ctx.fillStyle = I.put;
  for (let k = 0; k < n; k++) {
    const v = k < OPART_SAVE ? D.put : D.paid[k - OPART_SAVE], h = v / most * tall * (still ? 1 : opartEase((reach - k) / 4));
    if (h <= 0) continue;
    ctx.fillStyle = k < OPART_SAVE ? I.put : I.gold; ctx.fillRect(X(k) + (W / n - wide) / 2, foot - h, wide, h);
  }
  ctx.strokeStyle = I.base; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, foot); ctx.lineTo(W, foot); ctx.stroke();
  say(1, () => opartRuns(ctx, [['Saved each year  ', 400, I.ink2], [opartThousands(D.put), 600, I.base]], 0, rowY, f));
  say(OPART_SAVE + 2, () => opartRuns(ctx, [['Paid out each year  ', 400, I.ink2], [opartThousands(D.pay), 600, I.base]], px + (W / n - wide) / 2, rowY, f));
}

function opartCaption(D) {
  const P = opartParts(D), then = D.goneAge ? `${opartShort(D.cameOut)} comes out as paychecks before it is spent at ${D.goneAge}` : `${opartShort(D.cameOut)} comes out as paychecks over ${OPART_SPEND} years`;
  return `<b>${P.saved} saved + ${P.growth} of growth = ${P.total} at retirement.</b> Then <b>${then}.</b> An illustration in today’s dollars, before taxes and fees: equal savings each year for ${OPART_SAVE} years, growing a steady ${Math.round(OPART_REAL * 100)}% annualized above inflation. Real markets are never this steady, and that is where the chapters begin.`;
}

let opartRefresh = null;

/* Starts the chart in <figure class="opart">. Returns nothing; it stops itself once the figure leaves the page. */
function startOpeningArt(fig) {
  const cv = fig.querySelector('canvas'), ctx = cv.getContext('2d');
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let D = null;
  const facts = () => { D = opartLife(getHH()); fig.querySelector('figcaption').innerHTML = opartCaption(D); };
  facts();
  let W = 0, H = 0, raf = 0;
  const t0 = performance.now();
  window.opartFrames = 0;
  const paint = t => {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    const dpr = cv.width / (W || 1); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    opartDraw(ctx, W, H, t, still, D);
  };
  const size = () => {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr));
    if (still) paint(99);
  };
  const ro = new ResizeObserver(size); ro.observe(cv); size();
  // A change in the "Your household" drawer shows at once.
  opartRefresh = () => { if (!cv.isConnected) return; facts(); if (still) paint(99); };
  if (still && document.fonts) document.fonts.ready.then(() => { if (cv.isConnected) paint(99); });
  if (still) return;
  const frame = now => {
    if (!cv.isConnected) { ro.disconnect(); window.opartRunning = false; return; }
    paint((now - t0) / 1000); window.opartFrames++;
    raf = requestAnimationFrame(frame);
  };
  window.opartRunning = true;
  raf = requestAnimationFrame(frame);
}
