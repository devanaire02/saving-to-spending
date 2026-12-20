/* Chapter 3, "More than one answer": the paycheck as layers, each as certain as the spending it covers. Social Security,
   then a floor (a TIPS-style ladder or an income annuity, the presenter's pick) sized so the two cover the essential band,
   then a reserve in T-bills, then portfolio sales. Bands mark essential, won't-give-up and flexible spending. A state switch
   adds the state income tax as a black slice on top. The wall is in start-year dollars, so a paycheck that keeps up with
   inflation stays level and the bands stay put. Social Security joins the story here. */

const ANS_BANDS = [
  { label: 'Essential', share: 0.5 },
  { label: 'Won’t give up', share: 0.3 },
  { label: 'Flexible', share: 0.2 }
];
const ANS_RESERVE_YEARS = 1, ANS_FLOOR_YEARS = 30;
const ANS_STATES = { IL: 'Illinois', CA: 'California', NY: 'New York' };
const ANS_B2B = 'https://devanaire02.github.io/bucket-to-bracket/';

/* The presenter's picks; they stay as set while the steps move. */
const ansPick = { floor: 'tips', state: 'IL' };

/* The household's layered run for a floor kind ('tips' or 'annuity'), and the state tax each year in all three states. */
function answersRun(hh, floorKind) {
  const o = toEngine(hh), essential = ANS_BANDS[0].share * hh.pay;
  const floorPer = Math.max(0, essential - o.ss.perYear), rate = payoutRate(hh);
  const opts = floorKind === 'annuity'
    ? { annuityShare: Math.min(1, floorPer / rate / hh.start), annuityRate: rate }
    : { floor: { perYear: floorPer, years: ANS_FLOOR_YEARS } };
  const run = simulate(Object.assign({}, o, opts, { reserveYears: ANS_RESERVE_YEARS }));
  const floorPaid = floorKind === 'annuity' ? run.fromAnnuity : run.fromFloor;
  const floorCost = floorKind === 'annuity' ? opts.annuityShare * hh.start : run.floorCost;
  // What the floor actually pays in its first year (the ladder or annuity bought, which can be less than asked for).
  const floorBought = floorKind === 'annuity' ? opts.annuityShare * hh.start * rate : run.floorPerYear;
  // State tax with today's rules on each year's income in today's dollars, turned back into that year's dollars,
  // so the slice does not grow just because old brackets meet inflated income.
  const tax = {}, today = todayFactor(run.years[0]);
  Object.keys(ANS_STATES).forEach(st => {
    tax[st] = run.years.map((_, i) => {
      const toToday = today / run.infl[i];
      return stateTax({ state: st, iraIncome: (run.fromPortfolio[i] + run.fromReserve[i] + run.fromFloor[i] + run.fromAnnuity[i]) * toToday,
        ssIncome: run.fromSS[i] * toToday, ages: hh.ages.map(a => a + i), fs: hh.couple ? 'MFJ' : 'S' }) / toToday;
    });
  });
  return { o, run, essential, floorPer, floorBought, floorPaid, floorCost, rate, tax, reserve: hh.start - floorCost - run.balanceStart[0] };
}

function answersControls(page) {
  const el = chapterControls(page,
    `<div class="seg" data-g="floor" role="group" aria-label="The floor"><span>The floor</span><button type="button" data-v="tips">TIPS ladder</button><button type="button" data-v="annuity">Income annuity</button></div>` +
    `<div class="seg" data-g="state" role="group" aria-label="Where you live"><span>Where you live</span>${Object.keys(ANS_STATES).map(st =>
      `<button type="button" data-v="${st}" aria-label="${ANS_STATES[st]}">${st}</button>`).join('')}</div>` +
    `<a class="out" href="${ANS_B2B}" target="_blank" rel="noopener">The order to draw from: Bucket-to-Bracket ↗</a>`,
    box => box.querySelectorAll('.seg').forEach(g => g.addEventListener('click', e => {
      const b = e.target.closest('button[data-v]');
      if (!b || ansPick[g.dataset.g] === b.dataset.v) return;
      ansPick[g.dataset.g] = b.dataset.v;
      redrawChapter('answers');
    })));
  el.querySelectorAll('.seg').forEach(g => pressOnly(g, ansPick[g.dataset.g]));
  return el;
}

CHAPTERS.answers = {
  id: 'answers', title: 'More than one answer',
  steps: [
    { label: 'Social Security', caption: 'The first layer: Social Security, raised with inflation, for life.', state: { k: 1 } },
    { label: 'A floor', caption: 'A floor under the essentials: a TIPS ladder or an income annuity.', state: { k: 2 } },
    { label: 'A reserve', caption: `A ${ANS_RESERVE_YEARS}-year reserve in T-bills pays the portfolio’s share after a fall.`, state: { k: 3 } },
    { label: 'The portfolio', caption: 'The portfolio pays the rest. The bands show which layer covers which kind of spending.', state: { k: 4 } },
    { label: 'Where you live', caption: 'State income tax on the paycheck, as a black slice on top.', state: { k: 5 } }
  ],
  render(ctx, state) {
    const hh = getHH(), k = state.k, A = answersRun(hh, ansPick.floor), run = A.run, st = ansPick.state;
    const n = run.years.length, first = run.years[0], last = run.years[n - 1], tips = ansPick.floor === 'tips';
    const pct = s => fmtPct(s, 0), real = vals => vals.map((v, i) => v / run.infl[i]);
    const floorName = tips ? 'TIPS ladder' : 'income annuity';
    const taxYear = stateTaxYear(), taxRules = `${taxYear} state rules`;
    const drawnFrom = 'IRAs, 401(k)s and pensions';
    const ledes = {
      1: `Start with Social Security: ${escHtml(fmtMoney(hh.ssToday))} each year in today’s dollars, from age ${hh.ssStartAge}, raised with inflation. The wall is in ${first} dollars, so a paycheck that keeps up with inflation stays level.`,
      2: tips
        ? `Then a floor under the essentials: a ladder of TIPS that pays a set amount after inflation for ${ANS_FLOOR_YEARS} years, sized so Social Security and the floor together cover the essential ${pct(ANS_BANDS[0].share)} of the paycheck.`
        : `Then a floor under the essentials: an income annuity, a level paycheck for life, sized so Social Security and the floor together cover the essential ${pct(ANS_BANDS[0].share)} of the paycheck. Level means inflation slowly wears it down.`,
      3: `A ${ANS_RESERVE_YEARS}-year reserve in T-bills pays the portfolio’s share in the year after a fall, so nothing is sold then. It refills after a rise.`,
      4: `The portfolio pays the rest. The bands show which layer covers which kind of spending: essential (${pct(ANS_BANDS[0].share)}), won’t give up (${pct(ANS_BANDS[1].share)}) and flexible (${pct(ANS_BANDS[2].share)}).`,
      5: st === 'IL'
        ? `Where you live matters too. Illinois doesn’t tax IRA, pension or Social Security income, so with the paycheck drawn from ${drawnFrom}, there is no state slice.`
        : `Where you live matters too. In ${ANS_STATES[st]}, the black slice on top is the state income tax on this paycheck, assuming it is drawn from ${drawnFrom}: an estimate with ${taxRules}. Social Security is not taxed there.`
    };
    const show = { floor: k >= 2, reserve: k >= 3, portfolio: k >= 4, tax: k >= 5 };
    const key = [{ color: LAYER_INK.ss, label: 'Social Security' }];
    if (show.floor) key.push({ color: LAYER_INK.floor, label: tips ? 'TIPS ladder' : 'Income annuity (level)' });
    if (show.reserve) key.push({ color: LAYER_INK.reserve, label: 'From the reserve' });
    if (show.portfolio) key.push({ color: LAYER_INK.portfolio, label: 'Portfolio sales' });
    if (show.tax) key.push({ color: LAYER_INK.tax, label: `${ANS_STATES[st]} income tax (estimate, ${taxRules})` });
    const svg = chapterPage(ctx, 'answers', { kicker: 'More than one answer', head: 'One paycheck, built more than one way.', lede: ledes[k], note: `In ${first} dollars: each year’s amount divided by the inflation since ${first}.`, key,
      wallLabel: `The paycheck in layers, ${first} to ${last}, in ${first} dollars` });
    const ctl = answersControls(ctx.page);
    ctl.querySelector('[data-g="floor"]').hidden = k < 2;
    ctl.querySelector('[data-g="state"]').hidden = k < 5;

    // Figures
    const ssFirst = run.fromSS.findIndex(v => v > 0), ssReal = ssFirst >= 0 ? run.fromSS[ssFirst] / run.infl[ssFirst] : 0;
    const covered = A.o.ss.perYear + A.floorBought;
    const left = { n: run.ranOutYear !== null ? '$0' : fmtMoney(run.endBalance), label: payLeftLabel(run, last, '', 'in the portfolio and reserve') };
    const taxSum = A.tax[st].reduce((s, v) => s + v, 0);
    const floorFig = tips
      ? { n: fmtMoney(A.floorCost), gold: true, label: `buys a TIPS ladder paying ${fmtMoney(A.floorBought)} in ${first} dollars, raised with inflation, for ${ANS_FLOOR_YEARS} years (${fmtPct(RATES.tips10, 2)} after inflation, the 10-year TIPS yield, ${ratesWhen()})` }
      : { n: fmtMoney(A.floorCost), gold: true, label: `buys an income annuity paying ${fmtMoney(A.floorBought)} each year for life, level (${fmtPct(A.rate)}, the payout rate for a 65-year-old quoted ${ratesWhen()})` };
    const figs = {
      1: [{ n: fmtMoney(hh.ssToday), gold: true, label: `Social Security each year from age ${hh.ssStartAge}, in today’s (${HISTORY.years[HISTORY.years.length - 1]}) dollars` },
        { n: fmtMoney(ssReal), label: `the same Social Security in ${first} dollars, as the wall shows it` },
        { n: pct(ssReal / hh.pay), label: 'of the paycheck, once it starts' }],
      2: [floorFig, { n: pct(Math.min(covered, hh.pay) / hh.pay), label: `of the paycheck covered by Social Security and the floor once both pay; the essential band is ${pct(ANS_BANDS[0].share)}` }],
      3: [floorFig, { n: fmtMoney(A.reserve), label: `set aside in T-bills at the start: ${ANS_RESERVE_YEARS} year of what the portfolio pays` },
        { n: String(run.fromReserve.filter(v => v > 0).length), label: 'years the reserve paid instead of selling shares' }],
      4: [floorFig, { n: fmtMoney(run.fromPortfolio[0]), label: `from portfolio sales in ${first}` }, left],
      5: [{ n: fmtMoney(A.tax[st][0]), gold: true, label: st === 'IL'
          ? 'Illinois income tax: Illinois doesn’t tax IRA, 401(k), pension or Social Security income'
          : `${ANS_STATES[st]} income tax in ${first} (estimate, ${taxRules})` },
        { n: fmtMoney(taxSum), label: `state income tax over ${first}–${last}, in each year’s dollars (estimate)` }, floorFig, left]
    }[k];
    const taxNote = k !== 5 ? '' : ` State tax assumes the paycheck is drawn from ${drawnFrom}.` +
      (st !== 'IL' ? ` State tax: ${stateTaxTable(taxYear)[st].source}` : '');
    renderPanel(figs, `${payMix(hh.stock)} stocks and bonds, rebalanced yearly; paycheck raised by inflation; ${floorName} at rates from ${ratesWhen()}${tips ? '' : ' for a 65-year-old'}, applied to ${first}–${last}.${tips ? '' : annuityAgeNote(hh)}${taxNote}`);

    const zero = run.years.map(() => 0), maxTax = run.years.map((_, i) => Math.max(...Object.keys(ANS_STATES).map(s => A.tax[s][i])));
    const yMax = Math.max(...real(run.paycheck.map((p, i) => p + maxTax[i]))) * 1.06;
    const at = hh.pay;
    let from = 0;
    const bands = show.portfolio ? ANS_BANDS.map(b => { const band = { from, to: from + b.share * at, label: b.label }; from = band.to; return band; }) : [];
    return drawWall(svg, {
      years: run.years,
      above: [
        { key: 'ss', label: 'Social Security', color: LAYER_INK.ss, values: real(run.fromSS) },
        { key: 'floor', label: floorName, color: LAYER_INK.floor, values: show.floor ? real(A.floorPaid) : zero },
        { key: 'reserve', label: 'From the reserve', color: LAYER_INK.reserve, values: show.reserve ? real(run.fromReserve) : zero },
        { key: 'portfolio', label: 'Portfolio sales', color: LAYER_INK.portfolio, values: show.portfolio ? real(run.fromPortfolio) : zero },
        { key: 'tax', label: 'State income tax', color: LAYER_INK.tax, values: show.tax ? real(A.tax[st]) : zero }
      ],
      bands, yMax
    });
  }
};
