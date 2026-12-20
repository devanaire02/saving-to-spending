/* State income tax on retirement income (needs data/state-tax.js).
   stateTax({state, iraIncome, ssIncome, ages, fs, year}) returns whole dollars owed to the state for the year.
   Social Security is exempt in all three states, so ssIncome never changes the answer. Illinois taxes none of it.
   fs is 'MFJ' (default) or 'S'. ages lists the people on the return; it only matters in New York. year picks the
   brackets (stateTaxYear); by default the year in use. */
function stateMoney(v) { var n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) && n > 0 ? n : 0; }
function bracketTax(rows, income) {
  var tax = 0, lo = 0;
  for (var i = 0; i < rows.length && income > lo; i++) { tax += (Math.min(income, rows[i][0]) - lo) * rows[i][1]; lo = rows[i][0]; }
  return tax;
}
/* The tax year whose brackets apply: the year asked for (by default the year in use, figYear() from js/figures.js, or
   the calendar year), else the latest year in STATE_TAX before it, else the earliest. */
function stateTaxYear(year) {
  var want = year != null ? +year : typeof figYear === 'function' ? figYear() : new Date().getFullYear();
  var ys = Object.keys(STATE_TAX).map(Number).sort(function (a, b) { return a - b; });
  return ys.filter(function (y) { return y <= want; }).pop() || ys[0];
}
function stateTaxTable(year) { return STATE_TAX[stateTaxYear(year)]; }
function stateTax(o) {
  o = o || {};
  var Y = stateTaxTable(o.year), ira = stateMoney(o.iraIncome), single = o.fs === 'S', key = single ? 'single' : 'mfj';
  var t = (o.state === 'CA' || o.state === 'NY') && Y ? Y[o.state] : null;
  if (!t || !ira) return 0; // Illinois (and any state not listed) owes nothing on retirement income
  var tax;
  if (o.state === 'CA') {
    var taxable = Math.max(0, ira - t.std[key]);
    tax = bracketTax(single ? t.single : t.mfj, taxable) + Math.max(0, taxable - t.surcharge.over) * t.surcharge.rate;
  } else { // NY: each person 59.5 or older excludes up to $20,000 of their own share
    var n = single ? 1 : 2, ages = Array.isArray(o.ages) && o.ages.length ? o.ages : [65], share = ira / n, excl = 0;
    for (var i = 0; i < n; i++) { var a = +(ages[i] != null ? ages[i] : ages[0]); if (isFinite(a) && a >= t.exclusionAge) excl += Math.min(share, t.pensionExclusion); }
    tax = bracketTax(single ? t.single : t.mfj, Math.max(0, ira - excl - t.std[key]));
  }
  return Math.round(tax); // the state forms work in whole dollars
}
