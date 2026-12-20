/* ===================== YEARLY FIGURES =====================
   One block, keyed by tax year, with the same nesting as limits.json in devanaire02/figures (qlac, ss.cola, ss.maxFRA).
   Each year carries its source and the date it was last checked. maxFRA is the monthly benefit at full retirement age;
   SSA has not published it for 2027 yet (null in limits.json too), so it stays null here until it is.
   STATES holds the plain-words state income tax notes, copied from states.json (income.retirement, detail, source, checked).
   pull() reads newer copies of both files and keeps the last good one; nothing else in the story may type these numbers. */
var FIG = {
  2026: {
    source: 'IRS Rev. Proc. 2025-32, Notice 2025-67, Rev. Proc. 2025-19; CMS 2026 Medicare Parts A & B fact sheet; SSA 2026 COLA fact sheet; P.L. 119-21',
    lastVerified: '2026-12-17',
    qlac: 210000,
    ss: { cola: 0.028, maxFRA: 4152 }
  },
  2027: {
    source: 'IRS Rev. Proc. 2026-35, Notice 2026-66, Rev. Proc. 2026-24; CMS 2027 Medicare fact sheet; SSA 2027 COLA fact sheet; P.L. 119-21',
    lastVerified: '2026-12-17',
    qlac: 220000,
    ss: { cola: 0.036, maxFRA: null }
  }
};
var STATES = {
  IL: { retirement: 'Not taxed', detail: 'Social Security, qualified plans including 401(k), IRAs and government pensions are subtracted in full.', source: 'https://tax.illinois.gov/research/taxrates/income.html', checked: '2026-12-15' },
  CA: { retirement: 'Mostly taxed', detail: 'IRA, 401(k) and pension income is taxed like wages. The top rate includes the 1% mental health tax on income over $1 million. Social Security is not taxed.', source: 'https://www.ftb.ca.gov/forms/2025/2025-540-booklet.html', checked: '2026-12-15' },
  NY: { retirement: 'Partly taxed', detail: 'Each person 59½ or older can exclude $20,000 of pension, IRA and 401(k) income. New York and federal government pensions are exempt. Social Security is not taxed.', source: 'https://www.tax.ny.gov/pit/file/information_for_seniors.htm', checked: '2026-12-15' }
};
/* =========================================================== */

var FIG_KEY = 's2s-figures';
var FIG_URLS = { limits: 'https://devanaire02.github.io/figures/limits.json', states: 'https://devanaire02.github.io/figures/states.json', stateIncome: 'https://devanaire02.github.io/figures/state-income.json' };

function figPos(v) { return typeof v === 'number' && isFinite(v) && v > 0 && v < 1e9; }
function figText(v, max) { return typeof v === 'string' && v.trim().length > 0 && v.length <= max && !/[<>]/.test(v); }
function figDate(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); }

/* A published year replaces the built-in one only if it was checked later and every figure is a real, positive number.
   maxFRA may be null: SSA publishes it later than the other figures. */
function figMerge(doc) {
  var changed = false;
  if (!doc || typeof doc !== 'object' || !doc.years || typeof doc.years !== 'object') return false;
  Object.keys(doc.years).forEach(function (k) {
    var y = +k, v = doc.years[k], cur = FIG[y];
    if (!/^\d{4}$/.test(k) || y < 2020 || y > 2100 || !v || typeof v !== 'object') return;
    if (!figText(v.source, 600) || !figDate(v.lastVerified) || !v.ss || typeof v.ss !== 'object') return;
    if (!figPos(v.qlac) || !figPos(v.ss.cola) || !(v.ss.maxFRA === null || figPos(v.ss.maxFRA))) return;
    if (cur && v.lastVerified <= cur.lastVerified) return;
    FIG[y] = { source: v.source, lastVerified: v.lastVerified, qlac: v.qlac, ss: { cola: v.ss.cola, maxFRA: v.ss.maxFRA } };
    changed = true;
  });
  return changed;
}
/* A published state replaces the built-in note only if it was checked later and its words are present. */
function statesMerge(doc) {
  var changed = false;
  if (!doc || typeof doc !== 'object' || !doc.states || typeof doc.states !== 'object') return false;
  Object.keys(STATES).forEach(function (code) {
    var v = doc.states[code], inc = v && v.income;
    if (!inc || typeof inc !== 'object' || !figDate(v.checked) || v.checked <= STATES[code].checked) return;
    if (!figText(inc.retirement, 80) || !figText(inc.detail, 600) || !figText(inc.source, 300)) return;
    STATES[code] = { retirement: inc.retirement, detail: inc.detail, source: inc.source, checked: v.checked };
    changed = true;
  });
  return changed;
}
/* State income tax brackets (STATE_TAX in data/state-tax.js, state-income.json in the figures repo). A published year is
   checked field by field; the last bracket's top is null in the file and Infinity in the page. Any slip drops the year. */
function figInt(v) { return typeof v === 'number' && isFinite(v) && v > 0 && v < 1e9 && Math.floor(v) === v; }
function figRate(v) { return typeof v === 'number' && isFinite(v) && v >= 0 && v <= 0.2; }
function figKeys(o, keys) { return !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).sort().join() === keys.slice().sort().join(); }
function figRows(rows) {
  if (!Array.isArray(rows) || rows.length < 2 || rows.length > 20) return null;
  var out = [], prev = 0;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i], last = i === rows.length - 1;
    if (!Array.isArray(r) || r.length !== 2 || !figRate(r[1])) return null;
    if (last) { if (r[0] !== null) return null; out.push([Infinity, r[1]]); }
    else { if (!figInt(r[0]) || r[0] <= prev) return null; prev = r[0]; out.push([r[0], r[1]]); }
  }
  return out;
}
function figStd(o) { return figKeys(o, ['mfj', 'single']) && figInt(o.mfj) && figInt(o.single) ? { mfj: o.mfj, single: o.single } : null; }
function stateYearOk(v) {
  if (!figKeys(v, ['source', 'lastVerified', 'CA', 'NY']) || !figText(v.source, 600) || !figDate(v.lastVerified)) return null;
  var ca = v.CA, ny = v.NY;
  if (!figKeys(ca, ['stdYear', 'source', 'mfj', 'single', 'std', 'surcharge']) || !figKeys(ny, ['source', 'mfj', 'single', 'std', 'pensionExclusion', 'exclusionAge'])) return null;
  if (!figText(ca.source, 800) || !figText(ny.source, 800)) return null;
  if (!figInt(ca.stdYear) || ca.stdYear < 2000 || ca.stdYear > 2100) return null;
  if (!figKeys(ca.surcharge, ['over', 'rate']) || !figInt(ca.surcharge.over) || !figRate(ca.surcharge.rate)) return null;
  if (!figInt(ny.pensionExclusion) || typeof ny.exclusionAge !== 'number' || !(ny.exclusionAge >= 50 && ny.exclusionAge <= 80)) return null;
  var cm = figRows(ca.mfj), cs = figRows(ca.single), cd = figStd(ca.std), nm = figRows(ny.mfj), ns = figRows(ny.single), nd = figStd(ny.std);
  if (!cm || !cs || !cd || !nm || !ns || !nd) return null;
  return {
    source: v.source, lastVerified: v.lastVerified,
    CA: { stdYear: ca.stdYear, source: ca.source, mfj: cm, single: cs, std: cd, surcharge: { over: ca.surcharge.over, rate: ca.surcharge.rate } },
    NY: { source: ny.source, mfj: nm, single: ns, std: nd, pensionExclusion: ny.pensionExclusion, exclusionAge: ny.exclusionAge }
  };
}
/* A published year replaces (or adds to) STATE_TAX only if it was checked later than the built-in year. */
function stateIncomeMerge(doc) {
  var changed = false;
  if (typeof STATE_TAX === 'undefined' || !doc || typeof doc !== 'object' || !doc.years || typeof doc.years !== 'object') return false;
  Object.keys(doc.years).forEach(function (k) {
    var y = +k, cur = STATE_TAX[y];
    if (!/^\d{4}$/.test(k) || y < 2020 || y > 2100) return;
    var ok = stateYearOk(doc.years[k]);
    if (!ok || (cur && ok.lastVerified <= cur.lastVerified)) return;
    STATE_TAX[y] = ok; changed = true;
  });
  return changed;
}
/* The newest year in FIG that has started. */
function figYear(now) {
  var ys = Object.keys(FIG).map(Number).sort(function (a, b) { return a - b; }), y = (now || new Date()).getFullYear();
  return ys.filter(function (x) { return x <= y; }).pop() || ys[0];
}
function figStore() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } }
function figSave(saved) { var s = figStore(); if (s) try { s.setItem(FIG_KEY, JSON.stringify(saved)); } catch (e) {} }

var figUsedSaved = false;
var stateFigUsed = 'built-in'; // which copy of the state brackets is in use: built-in, saved or published
(function () { // the last good copy, before any request
  var s = figStore(), saved = null;
  if (!s) return;
  try { saved = JSON.parse(s.getItem(FIG_KEY) || 'null'); } catch (e) { return; }
  if (!saved || typeof saved !== 'object') return;
  try { figUsedSaved = figMerge(saved.limits) || figUsedSaved; } catch (e) {}
  try { figUsedSaved = statesMerge(saved.states) || figUsedSaved; } catch (e) {}
  try { if (stateIncomeMerge(saved.stateIncome)) { figUsedSaved = true; stateFigUsed = 'saved'; } } catch (e) {}
})();

/* Reads the three published files, giving each request about 4 seconds. Never throws: any failure leaves what is already loaded. */
async function pull(fetchFn, timeoutMs) {
  var wait = timeoutMs || 4000, get = fetchFn || (typeof fetch !== 'undefined' ? fetch : null), published = false, saved = {};
  try {
    var s = figStore(), old = s ? JSON.parse(s.getItem(FIG_KEY) || 'null') : null;
    if (old && typeof old === 'object') saved = old;
  } catch (e) {}
  if (get) {
    var jobs = [['limits', figMerge], ['states', statesMerge], ['stateIncome', stateIncomeMerge]];
    for (var i = 0; i < jobs.length; i++) {
      try {
        var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, timer, stop = new Promise(function (_, no) { timer = setTimeout(function () { if (ctl) ctl.abort(); no(new Error('timed out')); }, wait); });
        try {
          var r = await Promise.race([get(FIG_URLS[jobs[i][0]], { cache: 'no-cache', signal: ctl && ctl.signal }), stop]);
          if (!r || !r.ok) continue;
          var doc = await Promise.race([r.json(), stop]);
        } finally { clearTimeout(timer); }
        if (jobs[i][1](doc)) { published = true; saved[jobs[i][0]] = doc; if (jobs[i][0] === 'stateIncome') stateFigUsed = 'published'; }
      } catch (e) {}
    }
    if (published) figSave(saved);
  }
  return { used: published ? 'published' : figUsedSaved ? 'saved' : 'built-in', year: figYear() };
}
