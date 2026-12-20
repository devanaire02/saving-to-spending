/* Chapter 5, "Same paycheck, every year": the household's real-history paycheck (above the line) and the fund shares
   sold to pay it (below), then the same returns in the opposite order, then a little flex. Look: mock-up D.
   paycheckRuns(hh) is shared with chapters 1 and 6, so the three tell the same numbers. In these history chapters the
   whole paycheck comes from the portfolio: Social Security joins it from chapter 3, "More than one answer", on. */

const PAY_INK = { pay: '#b98f42', soldDown: '#80591a', sold: '#c9c3b6' };
const PAY_PORTFOLIO_NOTE = 'Here the whole paycheck comes from the portfolio. Social Security joins it in More than one answer.';

/* The household for the history chapters: the engine options with no Social Security. */
function historyEngine(hh) {
  return Object.assign(toEngine(hh), { ss: { perYear: 0, startAge: hh.ssStartAge } });
}

/* "10%" from the guardrail rule's cut. */
function payGuardPct() { return Math.round(GUARD_CUT * 100) + '%'; }

/* The household's runs: the paycheck every year in order and in the opposite order, and with the guardrail flex. */
function paycheckRuns(hh) {
  const o = historyEngine(hh);
  const fwd = simulate(o), rev = simulate(Object.assign({}, o, { order: 'reverse' })), flex = simulate(Object.assign({}, o, { rule: 'guard' }));
  const retF = blend(series(o.startYear, o.years, 'forward'), o.stock), retR = blend(series(o.startYear, o.years, 'reverse'), o.stock);
  return { o, fwd, rev, flex, retF, retR, ann: annualized(retF), first: fwd.years[0], last: fwd.years[fwd.years.length - 1], n: fwd.years.length };
}

/* In a down year or the year right after one. */
function payDown(ret, i) { return ret[i] < 0 || (i > 0 && ret[i - 1] < 0); }

/* "60/40" from the stock share. */
function payMix(stock) { const s = Math.round(stock * 100); return s + '/' + (100 - s); }

/* What a run left, said with the year it ends or the year it emptied. unit follows "left in 2025" ("in the portfolio and
   reserve"); how ends either form ("with the returns in the order they came"). */
function payLeftLabel(run, last, how, unit) {
  const tail = how ? ', ' + how : '';
  return run.ranOutYear !== null ? `the portfolio emptied in ${run.ranOutYear}${tail}` : `left in ${last}${unit ? ' ' + unit : ''}${tail}`;
}

/* Where the down years fell: how many in the first half of the window and how many in the second (a middle year of an
   odd window counts in neither). */
function payDownHalves(R) {
  const h = Math.floor(R.n / 2), down = a => a.filter(r => r < 0).length;
  return { early: down(R.retF.slice(0, h)), late: down(R.retF.slice(R.n - h)), all: down(R.retF) };
}

/* The sentence about where the down years fell, from the run itself. */
function payDownSentence(R) {
  const d = payDownHalves(R), yrs = k => `${k} ${k === 1 ? 'year' : 'years'}`;
  if (!d.all) return 'This stretch had no down years.';
  if (!d.early && !d.late) return 'In this stretch the one down year fell in the middle.';
  if (d.early > d.late) return `In this stretch more of them came early: ${yrs(d.early)} in the first half, ${d.late} in the second.`;
  if (d.late > d.early) return `In this stretch more of them came late: ${yrs(d.late)} in the second half, ${d.early} in the first.`;
  return `In this stretch they were spread evenly: ${yrs(d.early)} in each half.`;
}

/* How far apart the two orders end: "far apart" only at 15% or more (or when one empties the portfolio and the other
   does not); otherwise how close. Returns the verb phrase, as in "the two orders end far apart". */
function payEndings(R) {
  const a = R.fwd, b = R.rev, ranA = a.ranOutYear !== null, ranB = b.ranOutYear !== null;
  if (ranA && ranB) return { far: false, phrase: `both empty the portfolio, in ${a.ranOutYear} and ${b.ranOutYear}` };
  if (ranA !== ranB) return { far: true, phrase: 'end far apart: one empties the portfolio' };
  const gap = Math.abs(a.endBalance - b.endBalance) / Math.max(a.endBalance, b.endBalance, 1);
  if (gap >= 0.15) return { far: true, phrase: 'end far apart' };
  const pct = Math.round(gap * 100);
  return { far: false, phrase: pct >= 1 ? `end within ${pct}% of each other` : 'end close together' };
}

/* The wall for one run: the paycheck (all from the portfolio) and, when asked, the shares sold, deep gold in or right
   after a down year. */
function payWallSpec(R, run, ret, show) {
  const sold = show.sold, years = run.years;
  const maxSold = Math.max(...[R.fwd, R.rev, R.flex].map(r => Math.max(0, ...r.sharesSold)));
  return {
    years,
    above: [{ key: 'pay', label: 'From the portfolio', color: PAY_INK.pay, values: run.paycheck }],
    below: sold ? [{ key: 'sold', label: 'Shares sold', color: i => payDown(ret, i) ? PAY_INK.soldDown : PAY_INK.sold, values: run.sharesSold }] : [],
    marks: show.marks ? ret.map((r, i) => ({ i, text: fmtPct(r) })).filter((m, i) => ret[i] < 0) : [],
    notes: show.note ? [show.note] : [],
    yMax: Math.max(...R.fwd.paycheck, ...R.rev.paycheck) * 1.06,
    belowMax: maxSold > 0 ? maxSold : 1
  };
}

/* The year after the first that took the most shares, against the first year, when it is at least 5% more. */
function payShareNote(run, ret) {
  const s = run.sharesSold, first = s[0];
  if (!(first > 0)) return null;
  let k = -1;
  s.forEach((v, i) => { if (i > 0 && (k < 0 || v > s[k])) k = i; });
  const more = k > 0 ? s[k] / first - 1 : 0;
  if (more >= 0.05) return { i: k, text: `${run.years[k]}: ${Math.round(more * 100)}% more shares than in ${run.years[0]} for the same real paycheck` };
  // Otherwise the largest jump from one year to the next in a year after a fall.
  let j = -1, jump = 0;
  s.forEach((v, i) => { if (i > 0 && ret[i - 1] < 0 && s[i - 1] > 0 && v / s[i - 1] - 1 > jump) { jump = v / s[i - 1] - 1; j = i; } });
  return j > 0 && jump >= 0.01 ? { i: j, text: `${run.years[j]}: ${Math.round(jump * 100)}% more shares than the year before, after a fall` } : null;
}

/* The four figures, as far as a step has got. */
function payFigures(R, upTo) {
  const { fwd, rev, flex, last } = R, figs = [];
  figs.push({ n: fmtMoney(fwd.endBalance), gold: true, label: payLeftLabel(fwd, last, 'with the returns in the order they came') });
  if (upTo >= 4) figs.push({ n: fmtMoney(rev.endBalance), label: payLeftLabel(rev, last, `with the same ${R.n} returns in the opposite order`) });
  figs.push({ n: fmtPct(R.ann), label: `annualized either way, ${R.first}–${last}.${upTo >= 4 ? ` Same average; the two orders ${payEndings(R).phrase}.` : ''}` });
  if (upTo >= 5) figs.push({ n: fmtSigned(flex.endBalance - fwd.endBalance), gold: true,
    label: `${flex.ranOutYear !== null ? 'the portfolio emptied in ' + flex.ranOutYear + ' even' : 'left by ' + last + ' (' + fmtMoney(flex.endBalance) + ')'} if the paycheck had dipped ${payGuardPct()} in each year after the portfolio fell` });
  return figs;
}

CHAPTERS.paycheck = {
  id: 'paycheck', title: 'Same paycheck, every year',
  steps: [
    { label: 'Start', caption: 'Each column is one year’s paycheck, raised with inflation whatever the market did.', state: { k: 1 } },
    { label: 'Down years', caption: 'The down years are marked with that year’s return.', state: { k: 2 } },
    { label: 'Shares sold', caption: 'Below the line: the fund shares sold to pay it. A fall makes the same paycheck cost more shares.', state: { k: 3 } },
    { label: 'Opposite order', caption: 'The same returns in the opposite order: the same average. Compare what is left.', state: { k: 4 } },
    { label: 'A little flex', caption: `A paycheck ${payGuardPct()} smaller in each year after the portfolio fell, back up after a rise.`, state: { k: 5 } }
  ],
  render(ctx, state) {
    const hh = getHH(), R = paycheckRuns(hh), k = state.k;
    const run = k === 4 ? R.rev : k === 5 ? R.flex : R.fwd, ret = k === 4 ? R.retR : R.retF;
    const ledes = {
      1: `January ${R.first}: ${escHtml(fmtMoney(hh.start))}, ${payMix(hh.stock)} stocks and bonds, and a ${escHtml(fmtMoney(hh.pay))} paycheck raised with inflation every year, whatever the market did. Each column is one year.`,
      2: `The marks are the years the ${payMix(hh.stock)} mix fell, with that year’s return. ${payDownSentence(R)}`,
      3: 'Below the line, the fund shares sold to pay it. A fall makes the same paycheck cost more shares, and those shares aren’t there for the recovery.',
      4: `The same ${R.n} returns in the opposite order. The paycheck is the same; the shares sold are not, and the two orders ${payEndings(R).phrase}.`,
      5: `A little flex: ${payGuardPct()} less in each year after the portfolio fell, back up after a rise, never above the inflation-raised amount.`
    };
    const key = [{ color: PAY_INK.pay, label: 'Paid from the portfolio' }];
    if (k >= 3) key.push({ color: PAY_INK.soldDown, label: 'Shares sold in or right after a down year' }, { color: PAY_INK.sold, label: 'Shares sold in other years' });
    const svg = chapterPage(ctx, 'paycheck', { kicker: 'Same paycheck', head: 'Every year, in good markets and bad.', lede: ledes[k], note: PAY_PORTFOLIO_NOTE, key,
      wallLabel: `Yearly paycheck, ${R.first} to ${R.last}` });
    renderPanel(k === 1 ? [
      { n: fmtMoney(hh.start), gold: true, label: `to start, in January ${R.first}` },
      { n: fmtMoney(hh.pay), label: 'paycheck from the portfolio in the first year, raised with inflation after that' }
    ] : payFigures(R, k), `${payMix(hh.stock)} stocks and bonds, rebalanced yearly; paycheck raised by inflation.`);
    return drawWall(svg, payWallSpec(R, run, ret, { sold: k >= 3, marks: k >= 2, note: k === 3 ? payShareNote(R.fwd, R.retF) : null }));
  }
};
