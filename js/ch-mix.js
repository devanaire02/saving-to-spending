/* Chapter 8, "Your mix": pick a posture and what matters most; the six combinations (data/mixes.js) are each drawn as a
   stacked wall over the same years (Social Security, the income annuity, the portfolio, gifts) with what the mix trades
   away in one sentence. The steps walk the six in order. Social Security is paid on top of each posture’s portfolio rule. No single answer. */

const MIX_PRIORITY = { leave: 'Leave the most', use: 'Use more in my lifetime' };

/* The mix on the page. A step picks it; a click on the picker keeps the click's mix until the step changes. */
const mixPick = { k: null, id: MIXES[0].id, moved: false };

function mixRun(hh, m) { return postureRun(hh, m.posture, { ss: true, payScale: m.settings.payScale, gifts: m.settings.gifts }); }

/* The settings, in words, exactly as mixRun runs them. */
function mixSettings(hh, m) {
  const s = m.settings;
  return (s.payScale !== 1 ? `The posture’s paycheck ${fmtPct(s.payScale - 1, 0)} bigger. ` : '') +
    postureSettings(hh, m.posture, { ss: true, payScale: s.payScale }) +
    (s.gifts ? ` Plus ${fmtMoney(s.gifts)} each year to family, raised with inflation, from the portfolio.` : '');
}

/* How this mix compares with the other five, said only where it is the most or the least. */
function mixCompare(m, runs) {
  const left = R => (R.ranOutYear !== null ? 0 : R.endToday), ids = MIXES.map(x => x.id), me = runs[m.id];
  const top = f => ids.every(id => id === m.id || f(runs[id]) < f(me)), bottom = f => ids.every(id => id === m.id || f(runs[id]) > f(me));
  const said = [];
  if (top(R => R.paycheck[0])) said.push('pays the most in the first year');
  if (bottom(R => R.paycheck[0])) said.push('pays the least in the first year');
  if (top(left)) said.push('leaves the most at the end');
  if (bottom(left)) said.push('leaves the least at the end');
  return said.length ? ` Of the six, it ${said.join(' and ')}.` : '';
}

function mixControls(page) {
  const btns = obj => Object.keys(obj).map(v => `<button type="button" data-v="${v}">${escHtml(obj[v].name || obj[v])}</button>`).join('');
  const el = chapterControls(page,
    `<div class="seg" data-g="posture" role="group" aria-label="Posture"><span>Posture</span>${btns({ income: POSTURES.income, between: POSTURES.between, growth: POSTURES.growth })}</div>` +
    `<div class="seg" data-g="priority" role="group" aria-label="What matters most"><span>What matters most</span>${btns(MIX_PRIORITY)}</div>`,
    box => box.querySelectorAll('.seg').forEach(g => g.addEventListener('click', e => {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      const cur = MIXES.find(m => m.id === mixPick.id), want = Object.assign({ posture: cur.posture, priority: cur.priority }, { [g.dataset.g]: b.dataset.v });
      const next = MIXES.find(m => m.posture === want.posture && m.priority === want.priority);
      if (!next || next.id === mixPick.id) return;
      Object.assign(mixPick, { id: next.id, moved: true });
      redrawChapter('mix');
    })));
  const m = MIXES.find(x => x.id === mixPick.id);
  pressOnly(el.querySelector('[data-g="posture"]'), m.posture);
  pressOnly(el.querySelector('[data-g="priority"]'), m.priority);
  return el;
}

CHAPTERS.mix = {
  id: 'mix', title: 'Your mix',
  steps: MIXES.map((m, k) => ({ label: `${POSTURES[m.posture].name}, ${m.priority === 'use' ? 'use' : 'leave'}`,
    caption: `${POSTURES[m.posture].name}, ${MIX_PRIORITY[m.priority].toLowerCase()}: ${m.trade}`, state: { k: k + 1 } })),
  render(ctx, state) {
    const hh = getHH(), k = state.k;
    if (!(mixPick.moved && mixPick.k === k)) Object.assign(mixPick, { id: MIXES[k - 1].id, moved: false });
    mixPick.k = k;
    const runs = Object.fromEntries(MIXES.map(x => [x.id, mixRun(hh, x)]));
    const m = MIXES.find(x => x.id === mixPick.id), P = runs[m.id];
    const n = P.years.length, first = P.years[0], last = P.years[n - 1];
    const key = [{ color: LAYER_INK.ss, label: 'Social Security' }];
    if (m.posture === 'income') key.push({ color: LAYER_INK.floor, label: 'Income annuity (level)' });
    key.push({ color: LAYER_INK.portfolio, label: 'From the portfolio' });
    if (m.settings.gifts) key.push({ color: LAYER_INK.gifts, label: 'Gifts to family' });
    const svg = chapterPage(ctx, 'mix', { kicker: 'Your mix', head: 'Six mixes, side by side.',
      lede: `${escHtml(POSTURES[m.posture].name)}, ${escHtml(MIX_PRIORITY[m.priority].toLowerCase())}: ${escHtml(m.trade.charAt(0).toLowerCase() + m.trade.slice(1))}${escHtml(mixCompare(m, runs))}`,
      note: mixSettings(hh, m), key, wallLabel: `${POSTURES[m.posture].name}, ${MIX_PRIORITY[m.priority].toLowerCase()}: yearly paycheck, ${first} to ${last}` });
    mixControls(ctx.page);

    const lastYear = HISTORY.years[HISTORY.years.length - 1];
    const figs = [
      { n: fmtMoney(P.paycheck[0]), gold: true, label: `the first-year paycheck, ${first}, with Social Security added once it starts` },
      { n: fmtMoney(P.smallestReal), label: `the smallest paycheck after inflation, in ${first} dollars (${P.smallestYear})` },
      { n: P.ranOutYear !== null ? '$0' : fmtMoney(P.endToday), label: P.ranOutYear !== null ? `left at the end: the portfolio emptied in ${P.ranOutYear}` : `left at the end, ${last}, in today’s (${lastYear}) dollars` }
    ];
    if (m.settings.gifts) figs.push({ n: fmtMoney(P.giftsToday), label: `given to family over ${first}–${last}, in today’s dollars` });
    renderPanel(figs, (m.posture === 'income' ? `Annuity at the ${hh.couple ? 'joint-life' : 'single-life'} payout rate for a 65-year-old quoted ${ratesWhen()} (${fmtPct(payoutRate(hh))}), applied to ${first}–${last}; level, life only.${annuityAgeNote(hh)} ` : '') +
      'Social Security paid on top of the portfolio’s paycheck; portfolios rebalanced yearly.');

    // One scale for all six mixes, so stepping between them compares like with like.
    const yMax = Math.max(...MIXES.map(x => { const R = runs[x.id]; return Math.max(...R.paycheck.map((p, i) => p + R.gifts[i])); })) * 1.06;
    const zero = P.years.map(() => 0);
    return drawWall(svg, {
      years: P.years,
      above: [
        { key: 'ss', label: 'Social Security', color: LAYER_INK.ss, values: P.ss },
        { key: 'annuity', label: 'Income annuity', color: LAYER_INK.floor, values: m.posture === 'income' ? P.annuity : zero },
        { key: 'portfolio', label: 'From the portfolio', color: LAYER_INK.portfolio, values: P.portfolio },
        { key: 'gifts', label: 'Gifts to family', color: LAYER_INK.gifts, values: P.gifts }
      ],
      yMax
    });
  }
};
