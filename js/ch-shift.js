/* Chapter 1, "The shift": the household's mix, year by year after inflation. In either order the same returns grow
   savings to the same amount; once a paycheck comes out, the order can change the ending (chapter 5's two runs; the
   words say how far apart they end, from the runs). */

const SHIFT_INK = { gain: '#a39d90', loss: '#c9c3b6' };

/* Yearly returns after inflation for the household's mix and years, in either order. */
function shiftReal(o, order) {
  const s = series(o.startYear, o.years, order), nominal = blend(s, o.stock);
  return nominal.map((r, i) => (1 + r) / (1 + s.cpi[i]) - 1);
}

CHAPTERS.shift = {
  id: 'shift', title: 'The shift',
  steps: [
    { label: 'In order', caption: 'Each column is one year’s return after inflation: gains above the line, losses below.', state: { k: 1 } },
    { label: 'Opposite order', caption: 'The same returns, last year first.', state: { k: 2 } },
    { label: 'Nothing taken out', caption: 'Saving: with nothing taken out, both orders end at the same amount.', state: { k: 3 } },
    { label: 'With a paycheck', caption: 'Spending: take a paycheck out each year and compare where the two orders end.', state: { k: 4 } }
  ],
  render(ctx, state) {
    const hh = getHH(), k = state.k, R = paycheckRuns(hh), o = R.o;
    const real = shiftReal(o, k === 2 ? 'reverse' : 'forward');
    const realAnn = annualized(shiftReal(o, 'forward'));
    // Nothing taken out: the same household with no paycheck and no Social Security, in start-year dollars.
    const save = Object.assign({}, o, { pay: 0, ss: { perYear: 0, startAge: o.ss.startAge } });
    const keepF = simulate(save).endReal, keepR = simulate(Object.assign({}, save, { order: 'reverse' })).endReal;
    const mix = payMix(hh.stock), span = `${R.first}–${R.last}`;
    const ledes = {
      1: `Each column is one year of a ${mix} mix of stocks and bonds, after inflation, ${span}. Gains sit above the line, losses below.`,
      2: `The same ${R.n} returns in the opposite order: the last year’s return comes first.`,
      3: `With nothing taken out, the order makes no difference. Both orders turn ${escHtml(fmtMoney(hh.start))} into the same amount in ${R.first} dollars.`,
      4: `Now take a paycheck out each year, and the same returns ${payEndings(R).phrase}. The questions change from “what’s my return?” to “how big is my paycheck, how steady, for how long?”`
    };
    const svg = chapterPage(ctx, 'shift', { kicker: 'The shift', head: 'Order didn’t matter while you saved.', lede: ledes[k],
      key: [{ color: SHIFT_INK.gain, label: 'One year’s gain after inflation' }, { color: SHIFT_INK.loss, label: 'One year’s loss after inflation' }],
      wallLabel: `Yearly returns after inflation, ${span}` });

    const annFig = { n: fmtPct(realAnn), label: `annualized after inflation, ${span}, in either order` };
    let figs;
    if (k <= 2) {
      const inOrder = shiftReal(o, 'forward'), worst = inOrder.reduce((w, r, i) => (r < inOrder[w] ? i : w), 0);
      figs = [annFig, { n: fmtPct(inOrder[worst]), label: `the worst year after inflation, ${R.fwd.years[worst]}` }];
    } else if (k === 3) {
      figs = [
        { n: `${fmtMoney(hh.start)} → ${fmtMoney(keepF)}`, gold: true, label: `with the returns in order, nothing taken out, in ${R.first} dollars` },
        { n: `${fmtMoney(hh.start)} → ${fmtMoney(keepR)}`, label: 'in the opposite order: the same, either way' },
        annFig
      ];
    } else {
      figs = [
        { n: fmtMoney(R.fwd.endBalance), gold: true, label: payLeftLabel(R.fwd, R.last, 'with the paycheck from the portfolio, returns in order', 'in actual dollars') },
        { n: fmtMoney(R.rev.endBalance), label: payLeftLabel(R.rev, R.last, 'the same returns in the opposite order', 'in actual dollars') },
        annFig
      ];
    }
    renderPanel(figs, `${mix} stocks and bonds, rebalanced yearly; returns after inflation.`);

    const years = shiftReal(o, 'forward'), scale = Math.max(1e-9, Math.max(0, ...years) * 1.08, Math.max(0, ...years.map(r => -r)) * 0.62 / 0.38);
    return drawWall(svg, {
      years: R.fwd.years,
      above: [{ key: 'gain', label: 'Gain', color: SHIFT_INK.gain, values: real.map(r => Math.max(0, r)) }],
      below: [{ key: 'loss', label: 'Loss', color: SHIFT_INK.loss, values: real.map(r => Math.max(0, -r)) }],
      // One scale for gains and losses: the wall gives the gains 62% of its height and the losses the rest.
      yMax: scale, belowMax: scale * 0.38 / 0.62,
      format: v => '+' + Math.round(v * 100) + '%'
    });
  }
};
