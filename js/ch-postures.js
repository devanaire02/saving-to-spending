/* Chapter 2, "Three postures": one household three ways over the same years, as three narrow walls side by side.
   Income first: half buys an income annuity (level, life only, at today's payout rate for a 65-year-old); the other half,
   60/40, pays its own share of the household's paycheck rate, raised with inflation. Growth first: 80/20, a set share of
   each year's balance. In between: the household as set (60/40 and its paycheck, raised with inflation).
   postureRun() is shared with chapter 8, "Your mix". Here Social Security is left out (it joins in chapter 3). */

const POSTURES = {
  income: { name: 'Income first', annuityShare: 0.5, stock: 0.6 },
  between: { name: 'In between' },
  growth: { name: 'Growth first', stock: 0.8, pct: 0.035 }
};
const POSTURE_SIDE = ['income', 'between', 'growth'];   // left to right on the page
const POSTURE_STEPS = ['income', 'growth', 'between'];  // the order the steps show them

/* Today's payout rate for a 65-year-old: joint life for a couple, single life for one person. */
function payoutRate(hh) { return hh.couple ? RATES.payout.joint65 : RATES.payout.single65; }

/* "December 2026": the month today's rates (annuity quotes, Treasury and TIPS yields) were checked. */
function ratesWhen() { return monthYear(RATES.checked); }

/* The annuity quotes are for a buyer of 65; said (with a leading space) when anyone in the household is another age. */
function annuityAgeNote(hh) { return hh.ages.some(a => a !== 65) ? ' Quotes are for a 65-year-old; rates at other ages differ.' : ''; }

/* One posture through history. opts: { ss: include Social Security, payScale: paycheck multiplier, gifts: start-year dollars }.
   With Social Security it is paid on top of the posture's portfolio rule (ssOnTop), as the annuity is. Returns the yearly layers (ss, annuity, portfolio, gifts), the paycheck, and what is left. */
function postureRun(hh, id, opts) {
  const op = Object.assign({ ss: false, payScale: 1, gifts: 0 }, opts);
  const o = toEngine(hh);
  if (!op.ss) o.ss = { perYear: 0, startAge: hh.ssStartAge };
  o.ssOnTop = true;
  o.gifts = op.gifts;
  let run, annuity = 0;
  if (id === 'income') {
    const P = POSTURES.income;
    // The annuity half pays a level amount; the invested half pays its share of the household's paycheck, raised with inflation.
    annuity = P.annuityShare * o.start * payoutRate(hh);
    run = simulate(Object.assign({}, o, { stock: P.stock, start: o.start * (1 - P.annuityShare), pay: o.pay * (1 - P.annuityShare) * op.payScale }));
  } else if (id === 'growth') {
    const P = POSTURES.growth;
    run = simulate(Object.assign({}, o, { stock: P.stock, rule: 'pct', pct: P.pct * op.payScale }));
  } else {
    run = simulate(Object.assign({}, o, { pay: o.pay * op.payScale }));
  }
  const paycheck = run.paycheck.map(p => p + annuity), real = paycheck.map((p, i) => p / run.infl[i]);
  let low = 0;
  real.forEach((v, i) => { if (v < real[low]) low = i; });
  return {
    id, name: POSTURES[id].name, years: run.years, infl: run.infl, paycheck,
    ss: run.fromSS, annuity: run.years.map(() => annuity), portfolio: run.fromPortfolio.map((v, i) => v + run.fromReserve[i]), gifts: run.gifts,
    smallestReal: real[low], smallestYear: run.years[low],
    endBalance: run.endBalance, endReal: run.endReal, ranOutYear: run.ranOutYear,
    giftsToday: run.gifts.reduce((s, g, i) => s + g / run.infl[i], 0) * todayFactor(run.years[0]),
    endToday: run.endReal * todayFactor(run.years[0])
  };
}

/* The settings, in words, exactly as postureRun runs them (opts as postureRun's: ss, payScale). */
function postureSettings(hh, id, opts) {
  const op = Object.assign({ ss: false, payScale: 1 }, opts), k = op.payScale;
  const ss = op.ss ? ` Social Security (${fmtMoney(hh.ssToday)} each year in today’s dollars, from age ${hh.ssStartAge}) is paid on top.` : '';
  if (id === 'income') {
    const P = POSTURES.income, rate = payoutRate(hh), bought = hh.start * P.annuityShare;
    return `${fmtPct(P.annuityShare, 0)} (${fmtMoney(bought)}) buys an income annuity paying ${fmtPct(rate)} of its price (${fmtMoney(bought * rate)}), level, for life. ` +
      `The rest, ${payMix(P.stock)}, pays ${fmtPct(hh.pay / hh.start * k)} of itself (${fmtMoney(hh.pay * (1 - P.annuityShare) * k)}), raised with inflation.` + ss;
  }
  if (id === 'growth') {
    const P = POSTURES.growth;
    return `${payMix(P.stock)} stocks and bonds. The portfolio pays ${fmtPct(P.pct * k)} of each January’s balance, so the paycheck rises and falls with markets.` + ss;
  }
  return (k === 1 ? `The household as set: ${payMix(hh.stock)} stocks and bonds` : `The household’s ${payMix(hh.stock)} stocks and bonds`) +
    ` paying ${fmtMoney(hh.pay * k)} from the portfolio, raised with inflation.` + ss;
}

/* "left in 2025" or "emptied in 1984", with the amount. */
function postureLeft(P) { return P.ranOutYear !== null ? ['$0', `the portfolio emptied in ${P.ranOutYear}`] : [fmtMoney(P.endBalance), `left in ${P.years[P.years.length - 1]}`]; }

/* The postures page: three columns, each with a name, its settings, a wall and three figures. Built once per page. */
function posturePage(page) {
  if (page.querySelector('.trio')) return;
  const box = page.querySelector('.wallbox'), trio = document.createElement('div');
  trio.className = 'trio';
  trio.innerHTML = POSTURE_SIDE.map(id => `<div class="post" data-p="${id}"><h2>${escHtml(POSTURES[id].name)}</h2><p class="set"></p>` +
    `<div class="wallbox"><svg class="wall" role="img"></svg></div><dl class="pst"></dl></div>`).join('');
  box.replaceWith(trio);
}

CHAPTERS.postures = {
  id: 'postures', title: 'Three postures',
  steps: [
    { label: 'Income first', caption: 'Half buys a paycheck for life; the other half stays invested.', state: { k: 1 } },
    { label: 'Growth first', caption: 'More in stocks, and a paycheck that is a set share of each year’s balance.', state: { k: 2 } },
    { label: 'In between', caption: 'The household as set: a balanced mix and a paycheck raised with inflation.', state: { k: 3 } },
    { label: 'All three', caption: 'The same years, three postures. Each one gives something up to get something.', state: { k: 4 } }
  ],
  render(ctx, state) {
    const hh = getHH(), k = state.k, R = {};
    POSTURE_SIDE.forEach(id => { R[id] = postureRun(hh, id); });
    const shown = k === 4 ? POSTURE_STEPS : POSTURE_STEPS.slice(0, k), focus = k === 4 ? null : POSTURE_STEPS[k - 1];
    const first = R.between.years[0], last = R.between.years[R.between.years.length - 1];

    // What's left: does the middle land in the middle?
    const ends = POSTURE_SIDE.map(id => R[id].endBalance), mid = R.between.endBalance;
    const most = POSTURE_SIDE.reduce((a, b) => (R[b].endBalance > R[a].endBalance ? b : a));
    const least = POSTURE_SIDE.reduce((a, b) => (R[b].endBalance < R[a].endBalance ? b : a));
    const middle = mid < Math.max(...ends) && mid > Math.min(...ends);
    const ledes = {
      1: `Income first: ${fmtPct(POSTURES.income.annuityShare, 0)} of the money buys an income annuity, a paycheck for life that stays level. The rest stays invested and pays its share, raised with inflation.`,
      2: 'Growth first: more in stocks, and the paycheck is a set share of each January’s balance. It rises and falls with markets, and because it is always a share of what is there, it never empties the portfolio.',
      3: `In between: the household as set, a ${escHtml(fmtMoney(hh.pay))} paycheck raised with inflation every year from a ${payMix(hh.stock)} mix.`,
      4: 'Side by side over the same years, each posture gives something up to get something. ' + (middle
        ? 'What’s left lands in the middle too: more than income first, less than growth first.'
        : `Here what’s left does not land in the middle: ${escHtml(R[most].name.toLowerCase())} ends with the most, ${escHtml(R[least].name.toLowerCase())} with the least.`)
    };
    const key = [{ color: LAYER_INK.floor, label: 'Income annuity (level)' }, { color: LAYER_INK.portfolio, label: 'From the portfolio' }];
    if (k < 4 && k > 1) key.push({ color: LAYER_INK.faded, label: 'A posture shown before' });
    chapterPage(ctx, 'postures', { kicker: 'Three postures', head: 'Three trade-offs, side by side.', lede: ledes[k],
      note: 'Social Security is left out here so the three compare like for like. It joins in More than one answer.', key,
      wallLabel: `Yearly paycheck, ${first} to ${last}` });
    posturePage(ctx.page);

    const yMax = Math.max(...POSTURE_SIDE.map(id => Math.max(...R[id].paycheck))) * 1.06;
    const draws = POSTURE_SIDE.map(id => {
      const col = ctx.page.querySelector(`.post[data-p="${id}"]`), P = R[id], on = shown.indexOf(id) >= 0;
      const faded = focus !== null && id !== focus;
      col.classList.toggle('later', !on);
      col.querySelector('.set').textContent = postureSettings(hh, id);
      const [leftN, leftL] = postureLeft(P);
      col.querySelector('.pst').innerHTML = [[fmtMoney(P.paycheck[0]), `first-year paycheck, ${first}`],
        [fmtMoney(P.smallestReal), `smallest paycheck after inflation, in ${first} dollars (${P.smallestYear})`], [leftN, leftL]]
        .map(([n, l]) => `<div><dt>${escHtml(l)}</dt><dd>${escHtml(n)}</dd></div>`).join('');
      const svg = col.querySelector('svg.wall');
      svg.setAttribute('aria-label', `${P.name}: yearly paycheck, ${first} to ${last}`);
      const zero = P.years.map(() => 0), ink = c => (faded ? LAYER_INK.faded : c);
      return drawWall(svg, {
        years: P.years,
        above: [
          { key: 'annuity', label: 'Income annuity', color: ink(LAYER_INK.floor), values: on ? P.annuity : zero },
          { key: 'portfolio', label: 'From the portfolio', color: ink(LAYER_INK.portfolio), values: on ? P.portfolio : zero }
        ],
        yMax
      });
    });

    let figs;
    if (focus) {
      const P = R[focus], [leftN, leftL] = postureLeft(P);
      figs = [
        { n: fmtMoney(P.paycheck[0]), gold: true, label: `${P.name}: the first-year paycheck, ${first}` },
        { n: fmtMoney(P.smallestReal), label: `the smallest paycheck after inflation, in ${first} dollars (${P.smallestYear})` },
        { n: leftN, label: leftL }
      ];
    } else {
      const best = f => POSTURE_SIDE.reduce((a, b) => (f(R[b]) > f(R[a]) ? b : a));
      const big = R[best(P => P.paycheck[0])], steady = R[best(P => P.smallestReal)];
      figs = [
        { n: fmtMoney(big.paycheck[0]), gold: true, label: `the biggest first-year paycheck: ${big.name.toLowerCase()}` },
        { n: fmtMoney(steady.smallestReal), label: `the highest low point after inflation, in ${first} dollars: ${steady.name.toLowerCase()}` },
        { n: fmtMoney(R[most].endBalance), label: `the most left in ${last}: ${R[most].name.toLowerCase()}` }
      ];
    }
    renderPanel(figs, `Annuity at the ${hh.couple ? 'joint-life' : 'single-life'} payout rate for a 65-year-old quoted ${ratesWhen()} (${fmtPct(payoutRate(hh))}), applied to ${first}–${last}; level, life only.${annuityAgeNote(hh)} Portfolios rebalanced yearly.`);
    return Promise.all(draws);
  }
};
