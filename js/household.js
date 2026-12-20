/* The household: the one set of facts every chapter reads, the "Your household" drawer that edits it, and the
   conversion to what the engine takes. Plain script (shares globals; Node tests load it with vm).

   HH is the default household. getHH() / setHH(patch) / resetHH() / onHH(fn) hold the current one, saved
   under the key "s2s-household". Every value is kept inside its range; a patch value that is not a finite number is ignored.
   The paycheck stays at $10,000 or more (payMin), so a share of it is never a division by zero.
   stock is a 0–1 decimal (the drawer shows it as a percent). ssToday is the Social Security paycheck in today's dollars
   (today = the last year of HISTORY); ssStartDollars() turns it back into start-year dollars for the engine. */

var HH = Object.freeze({ couple: true, ages: Object.freeze([65, 65]), start: 3000000, pay: 135000, stock: 0.6, startYear: 2000, ssToday: 60000, ssStartAge: 67 });

var HH_KEY = 's2s-household';
var HH_LAST = HISTORY.years[HISTORY.years.length - 1];
var HH_FIRST = HISTORY.years[0];
var HH_LIMITS = { age: [50, 90], start: [100000, 50000000], payMin: 10000, payShare: 0.25, startYear: [HH_FIRST, HH_LAST - 1], ss: [0, 150000], ssAge: [62, 70] };

function hhClamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
function hhNum(v, fallback) { return typeof v === 'number' && isFinite(v) ? v : fallback; }

/* A complete, in-range household from a patch laid over a base. */
function hhNormalize(patch, base) {
  const p = patch && typeof patch === 'object' ? patch : {}, L = HH_LIMITS;
  const couple = typeof p.couple === 'boolean' ? p.couple : base.couple;
  const src = Array.isArray(p.ages) ? p.ages : base.ages;
  const first = hhClamp(Math.round(hhNum(src[0], base.ages[0])), L.age[0], L.age[1]);
  const ages = couple ? [first, hhClamp(Math.round(hhNum(src[1], hhNum(base.ages[1], first))), L.age[0], L.age[1])] : [first];
  const start = hhClamp(Math.round(hhNum(p.start, base.start)), L.start[0], L.start[1]);
  return {
    couple, ages, start,
    pay: hhClamp(Math.round(hhNum(p.pay, base.pay)), L.payMin, Math.floor(start * L.payShare)),
    stock: hhClamp(hhNum(p.stock, base.stock), 0, 1),
    startYear: hhClamp(Math.round(hhNum(p.startYear, base.startYear)), L.startYear[0], L.startYear[1]),
    ssToday: hhClamp(Math.round(hhNum(p.ssToday, base.ssToday)), L.ss[0], L.ss[1]),
    ssStartAge: hhClamp(Math.round(hhNum(p.ssStartAge, base.ssStartAge)), L.ssAge[0], L.ssAge[1])
  };
}

function hhCopy(h) { return Object.assign({}, h, { ages: h.ages.slice() }); }

const hhListeners = [];
let hhCurrent = hhLoad();

function hhLoad() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(HH_KEY) : null;
    const saved = raw == null ? null : JSON.parse(raw);
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) return hhNormalize(saved, HH);
  } catch (e) { /* unreadable saved value: use the defaults */ }
  return hhNormalize({}, HH);
}
function hhSave(h) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (h === null) localStorage.removeItem(HH_KEY); else localStorage.setItem(HH_KEY, JSON.stringify(h));
  } catch (e) { /* saving is a convenience; the page works without it */ }
}
function hhChanged(save) {
  hhSave(save);
  const h = getHH();
  hhListeners.slice().forEach(f => f(h));
  return h;
}

function getHH() { return hhCopy(hhCurrent); }
function setHH(patch) { hhCurrent = hhNormalize(patch, hhCurrent); return hhChanged(hhCurrent); }
function resetHH() { hhCurrent = hhNormalize({}, HH); return hhChanged(null); }
function onHH(fn) {
  hhListeners.push(fn);
  return () => { const k = hhListeners.indexOf(fn); if (k >= 0) hhListeners.splice(k, 1); };
}

/* Social Security in start-year dollars: today's figure divided by the inflation from the start year up to the last year,
   so the engine, raising it by CPI from the start year, lands on today's figure in the last year. */
function ssStartDollars(hh) {
  let f = 1;
  for (let y = hh.startYear; y < HH_LAST; y++) f *= 1 + HISTORY.cpi[HISTORY.years.indexOf(y)];
  return hh.ssToday / f;
}

/* The options object simulate() takes. */
function toEngine(hh) {
  return { start: hh.start, pay: hh.pay, stock: hh.stock, startYear: hh.startYear, years: 26, ages: hh.ages.slice(),
    ss: { perYear: ssStartDollars(hh), startAge: hh.ssStartAge } };
}

/* ---------- The drawer ---------- */

function hhDrawer() {
  const main = document.querySelector('main'), btn = document.getElementById('household');
  if (!main || !btn) return;
  const wrap = document.createElement('div');
  wrap.id = 'hhwrap';
  wrap.innerHTML = `<div id="hh" role="dialog" aria-labelledby="hh-title" tabindex="-1" inert>
    <div class="hhhead"><header class="hl"><p class="kicker">Your household</p><h2 class="stmt" id="hh-title">The facts every chapter uses.</h2></header><button type="button" id="hh-kind"></button></div>
    <div class="hhrows">
      <label class="hhf" id="hh-age1-row"><span>Age</span><input id="hh-age1" data-f="age1" inputmode="numeric" autocomplete="off"></label>
      <label class="hhf" id="hh-age2-row"><span>Partner’s age</span><input id="hh-age2" data-f="age2" inputmode="numeric" autocomplete="off"></label>
      <label class="hhf"><span>Starting amount</span><input id="hh-start" data-f="start" inputmode="numeric" autocomplete="off"></label>
      <label class="hhf"><span>Yearly paycheck</span><input id="hh-pay" data-f="pay" inputmode="numeric" autocomplete="off"></label>
      <label class="hhf"><span>Stock share, in percent</span><input id="hh-stock" data-f="stock" inputmode="decimal" autocomplete="off"></label>
      <label class="hhf"><span>Start year</span><input id="hh-year" data-f="startYear" inputmode="numeric" autocomplete="off"></label>
      <label class="hhf"><span>Yearly Social Security, in today’s dollars</span><input id="hh-ss" data-f="ssToday" inputmode="numeric" autocomplete="off"></label>
      <label class="hhf"><span>Social Security starts at age</span><input id="hh-ssage" data-f="ssStartAge" inputmode="numeric" autocomplete="off"></label>
    </div>
    <button type="button" id="hh-reset">Reset</button>
  </div>`;
  main.appendChild(wrap);
  const dlg = wrap.firstElementChild, kind = dlg.querySelector('#hh-kind'), inputs = [...dlg.querySelectorAll('input')];
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const plain = n => String(n);
  const dirty = new Set();

  /* What each field shows, and what a typed value means. A typed value that is not a number comes back as null. */
  const FIELD = {
    age1: { show: h => plain(h.ages[0]), patch: (v, h) => ({ ages: [v, h.ages[1]] }) },
    age2: { show: h => plain(h.ages[1] == null ? h.ages[0] : h.ages[1]), patch: (v, h) => ({ ages: [h.ages[0], v] }) },
    start: { show: h => money.format(h.start), patch: v => ({ start: v }) },
    pay: { show: h => money.format(h.pay), patch: v => ({ pay: v }) },
    stock: { show: h => plain(Math.round(h.stock * 1000) / 10), patch: v => ({ stock: v / 100 }) },
    startYear: { show: h => plain(h.startYear), patch: v => ({ startYear: v }) },
    ssToday: { show: h => money.format(h.ssToday), patch: v => ({ ssToday: v }) },
    ssStartAge: { show: h => plain(h.ssStartAge), patch: v => ({ ssStartAge: v }) }
  };
  function parse(text) {
    const t = String(text).replace(/[\s$,%]/g, '');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
  }

  function refresh() {
    const h = getHH();
    inputs.forEach(i => { i.value = FIELD[i.dataset.f].show(h); });
    dirty.clear();
    kind.textContent = h.couple ? 'Couple' : 'Single';
    kind.setAttribute('aria-pressed', String(h.couple));
    kind.setAttribute('aria-label', h.couple ? 'Household: couple. Switch to single' : 'Household: single. Switch to couple');
    dlg.querySelector('#hh-age2-row').hidden = !h.couple;
    dlg.querySelector('#hh-age1-row span').textContent = h.couple ? 'Your age' : 'Age';
  }
  onHH(refresh);

  inputs.forEach(i => {
    i.addEventListener('input', () => dirty.add(i));
    i.addEventListener('change', () => {
      dirty.delete(i);
      const v = parse(i.value), f = FIELD[i.dataset.f];
      if (v === null) { i.value = f.show(getHH()); return; }      // blank or letters: back to the last good value
      setHH(f.patch(v, getHH()));                                  // out of range: clamped, and the field shows the clamp
      i.value = f.show(getHH());
    });
  });
  kind.addEventListener('click', () => setHH({ couple: !getHH().couple }));
  dlg.querySelector('#hh-reset').addEventListener('click', resetHH);

  const isOpen = () => dlg.classList.contains('open');
  function open() {
    refresh();
    dlg.classList.add('open'); dlg.inert = false;
    btn.setAttribute('aria-expanded', 'true');
    dlg.focus({ preventScroll: true });
  }
  function close() {
    const hadFocus = dlg.contains(document.activeElement);
    dlg.classList.remove('open'); dlg.inert = true;
    btn.setAttribute('aria-expanded', 'false');
    refresh();                                   // an edit that was never committed is dropped
    if (hadFocus) btn.focus({ preventScroll: true });
  }
  btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'hh');
  btn.addEventListener('click', () => (isOpen() ? close() : open()));

  // A click outside closes it, unless a field is being typed in or holds an edit that has not been committed.
  // Decided on mouse down, before the click moves focus out of the field and commits it.
  document.addEventListener('mousedown', e => {
    if (!isOpen() || dlg.contains(e.target) || btn.contains(e.target)) return;
    const a = document.activeElement;
    if (dirty.size || (a && dlg.contains(a) && a.tagName === 'INPUT')) return;
    close();
  }, true);
  // Esc closes the drawer and goes no further, so it never also leaves Present.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !isOpen()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    close();
  }, true);
}

if (typeof document !== 'undefined') hhDrawer();
