/* From Saving to Spending: the money math. Pure functions, no page access.
   Reads the global HISTORY when called (never at load), so tests can swap it. */

/* The guardrail rule: the paycheck is this much smaller in a year after the portfolio fell. */
var GUARD_CUT = 0.10;

/* The years from startYear on, up to n of them (fewer if history ends first).
   A start before the first year begins at the first year.
   'reverse' runs the same window's returns and inflation backwards together;
   `years` stays the window's calendar years, in order. */
function series(startYear, n, order) {
  const H = HISTORY, len = H.years.length;   // years are consecutive
  const i0 = Math.min(len, Math.max(0, (Math.round(startYear) - H.years[0]) || 0));
  const count = Math.max(0, Math.min(Math.floor(n) || 0, len - i0));
  const cut = k => H[k].slice(i0, i0 + count);
  const s = { years: cut('years'), stocks: cut('stocks'), bonds: cut('bonds'), bills: cut('bills'), cpi: cut('cpi') };
  if (order === 'reverse') for (const k of ['stocks', 'bonds', 'bills', 'cpi']) s[k].reverse();
  return s;
}

/* Geometric mean of yearly returns, as a decimal. */
function annualized(returns) {
  if (!returns.length) return 0;
  return Math.pow(returns.reduce((g, r) => g * (1 + r), 1), 1 / returns.length) - 1;
}

/* Yearly portfolio returns with stockShare in stocks and the rest in bonds, rebalanced each year. */
function blend(s, stockShare) {
  const w = Math.min(1, Math.max(0, stockShare));
  return s.stocks.map((r, i) => w * r + (1 - w) * s.bonds[i]);
}

/* What a level real payment of 1 at the start of each of `years` years costs today at a real yield of `rate`
   (an annuity-certain, paid in advance). */
function floorFactor(rate, years) {
  let f = 0;
  for (let t = 0; t < years; t++) f += Math.pow(1 + rate, -t);
  return f;
}

/* One household through history. See the Run fields at the end. */
function simulate(o) {
  const order = o.order || 'forward', rule = o.rule || 'fixed';
  const s = series(o.startYear, o.years == null ? 26 : o.years, order);
  const n = s.years.length, ret = blend(s, o.stock);
  const reserveYears = o.reserveYears || 0, ss = o.ss || { perYear: 0, startAge: 67 };
  const ages = o.ages && o.ages.length ? o.ages : [65], oldest = Math.max(...ages);
  const premium = (o.annuityShare || 0) * o.start, annuity = (o.annuityRate || 0) * premium;
  const giftBase = o.gifts || 0;
  // The floor: a TIPS-style ladder bought at the start, paying perYear in start-year dollars, raised by CPI, for its years.
  const fl = o.floor && o.floor.perYear > 0 ? o.floor : null;
  const flYears = fl ? Math.max(0, Math.round(fl.years == null ? 30 : fl.years)) : 0;
  const flFactor = fl ? floorFactor(fl.rate != null ? fl.rate : RATES.tips10, flYears) : 0;
  const flRoom = Math.max(0, o.start - premium);
  const flCost = fl ? Math.min(flRoom, fl.perYear * flFactor) : 0, flPer = flFactor > 0 ? flCost / flFactor : 0;

  const run = { years: s.years.slice(), balanceStart: [], balanceEnd: [], paycheck: [], fromPortfolio: [], fromReserve: [],
    fromAnnuity: [], fromFloor: [], fromSS: [], gifts: [], reserveRefill: [], sharesSold: [], reserveEnd: [], ranOutYear: null, endBalance: 0, endReal: 0,
    floorCost: flCost, floorPerYear: flPer, infl: [] };

  // Inflation index for year i: the product of (1 + cpi) over the years before it.
  const infl = [1];
  for (let i = 1; i <= n; i++) infl[i] = infl[i - 1] * (1 + s.cpi[i - 1]);
  const ssIn = i => (oldest + i >= ss.startAge ? (ss.perYear || 0) * infl[i] : 0);
  const floorIn = i => (i < flYears ? flPer * infl[i] : 0);
  // What the guaranteed layers take off the portfolio's share: all of it by default; nothing when o.ssOnTop, where Social
  // Security, the annuity and the floor are paid on top of the portfolio's paycheck rule.
  const netted = (ssAmt, floorAmt) => (o.ssOnTop ? 0 : ssAmt + annuity + floorAmt);

  let balance = o.start - premium - flCost, reserve = 0, unit = 1;
  const target = (i, bal) => {
    if (rule === 'pct') return (o.pct || 0) * bal;
    const base = o.pay * infl[i];
    return rule === 'guard' && i > 0 && ret[i - 1] < 0 ? (1 - GUARD_CUT) * base : base;
  };
  if (reserveYears > 0 && n > 0) {
    reserve = Math.min(balance, reserveYears * Math.max(0, target(0, balance) - netted(ssIn(0), floorIn(0))));
    balance -= reserve;
  }
  // Takes up to `want` from the portfolio; marks the year it first runs short.
  const take = (want, i) => {
    if (want > balance + 1e-9 && run.ranOutYear === null) run.ranOutYear = s.years[i];
    const got = Math.min(want, balance);
    balance = Math.max(0, balance - got);
    return got;
  };

  for (let i = 0; i < n; i++) {
    const fell = i > 0 && ret[i - 1] < 0, rose = i > 0 && !fell;
    run.balanceStart[i] = balance;
    const fromSS = ssIn(i), fromFloor = floorIn(i), share = Math.max(0, target(i, balance) - netted(fromSS, fromFloor));

    // The reserve pays the portfolio's share after a fall, and anything the portfolio can no longer pay.
    let fromReserve = 0;
    if (reserve > 0 && (fell || run.ranOutYear !== null)) { fromReserve = Math.min(reserve, share); reserve -= fromReserve; }
    let fromPortfolio = take(share - fromReserve, i);
    if (fromPortfolio < share - fromReserve && reserve > 0) {
      const more = Math.min(reserve, share - fromReserve - fromPortfolio); reserve -= more; fromReserve += more;
    }
    const gift = take(giftBase * infl[i], i);

    let refill = 0;   // shares sold to top the reserve back up after a rise
    if (rose && reserveYears > 0) {
      const top = Math.max(0, reserveYears * share - reserve);
      refill = Math.min(top, balance);
      reserve += refill; balance -= refill;
    }

    run.fromSS[i] = fromSS; run.fromAnnuity[i] = annuity; run.fromFloor[i] = fromFloor; run.infl[i] = infl[i]; run.fromReserve[i] = fromReserve;
    run.fromPortfolio[i] = fromPortfolio; run.gifts[i] = gift; run.reserveRefill[i] = refill;
    run.paycheck[i] = fromSS + annuity + fromFloor + fromReserve + fromPortfolio;
    run.sharesSold[i] = (fromPortfolio + gift + refill) / unit;

    balance *= 1 + ret[i]; reserve *= 1 + s.bills[i]; unit *= 1 + ret[i];
    run.balanceEnd[i] = balance; run.reserveEnd[i] = reserve;
  }

  run.endBalance = balance + reserve;
  run.endReal = run.endBalance / infl[n];
  return run;
}
