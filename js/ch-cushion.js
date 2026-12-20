/* Chapter 6, "The cash cushion": wanting cash on hand is reasonable. A reserve of RESERVE_YEARS of the paycheck in T-bills
   pays it after a fall, so fewer shares are sold then; CASH_YEARS held in cash for the whole period costs growth; and cash
   after inflation since the first year of history. The whole paycheck comes from the portfolio (see js/ch-paycheck.js). */

const RESERVE_YEARS = 2, CASH_YEARS = 3;

const CUSHION_INK = { reserve: '#9a8f78' };

/* "CASH_YEARS in cash for the whole period": that many first-year paychecks held in T-bills the whole time, never spent; the rest
   runs as the household with that much less to start. Returns what each part and the two together end with. */
function cushionCashAside(hh, years) {
  const o = historyEngine(hh), cash = Math.min(hh.start, years * hh.pay), s = series(o.startYear, o.years, 'forward');
  const cashEnd = s.bills.reduce((c, b) => c * (1 + b), cash);
  const rest = simulate(Object.assign({}, o, { start: hh.start - cash }));
  return { cash, cashEnd, rest, total: rest.endBalance + cashEnd };
}

/* T-bills after inflation, annualized over every year of history. */
function cushionBillsReal() {
  const H = HISTORY;
  return annualized(H.bills.map((b, i) => (1 + b) / (1 + H.cpi[i]) - 1));
}

CHAPTERS.cushion = {
  id: 'cushion', title: 'The cash cushion',
  steps: [
    { label: 'No reserve', caption: 'With no cash set aside, shares are sold in the years right after a fall.', state: { k: 1 } },
    { label: `A ${RESERVE_YEARS}-year reserve`, caption: `${RESERVE_YEARS} years of the paycheck in T-bills pay it after a fall; the reserve refills after a rise.`, state: { k: 2 } },
    { label: 'What’s left', caption: `What is left with no reserve, a ${RESERVE_YEARS}-year reserve, and ${CASH_YEARS} years held in cash the whole time.`, state: { k: 3 } },
    { label: `Cash since ${HISTORY.years[0]}`, caption: 'Cash is insurance; the drag is the premium.', state: { k: 4 } }
  ],
  render(ctx, state) {
    const hh = getHH(), k = state.k, R = paycheckRuns(hh), o = R.o;
    const res = simulate(Object.assign({}, o, { reserveYears: RESERVE_YEARS })), none = R.fwd;
    const run = k === 1 ? none : res, ret = R.retF;
    const aside = cushionCashAside(hh, CASH_YEARS), billsReal = cushionBillsReal();
    const H = HISTORY, hist = `${H.years[0]}–${H.years[H.years.length - 1]}`;
    const afterFall = none.years.filter((_, i) => i > 0 && ret[i - 1] < 0 && none.sharesSold[i] > 0).length;
    const paid = res.fromReserve.filter(v => v > 0).length;

    const ledes = {
      1: 'Wanting cash on hand is reasonable: it means not having to sell after a fall. With no reserve, the deep gold columns are the shares sold in or right after a down year.',
      2: `A reserve of ${RESERVE_YEARS} years of the paycheck, held in T-bills, pays it after the portfolio fell and refills after a rise. Below the line, the columns shrink in the years after a fall and grow in the years after a rise, when shares are sold to refill it.`,
      3: `Held for the whole period, cash costs growth: ${CASH_YEARS} years of the paycheck (${escHtml(fmtMoney(aside.cash))}) kept in T-bills from ${R.first} grew to ${escHtml(fmtMoney(aside.cashEnd))}.`,
      4: `Since ${H.years[0]}, T-bills after inflation have returned ${escHtml(fmtPct(billsReal))}, annualized. Cash is insurance; the drag is the premium.`
    };
    const key = [{ color: PAY_INK.pay, label: 'Paid from the portfolio' }];
    if (k >= 2) key.push({ color: CUSHION_INK.reserve, label: 'Paid from the reserve' });
    key.push({ color: PAY_INK.soldDown, label: 'Shares sold in or right after a down year' }, { color: PAY_INK.sold, label: 'Shares sold in other years' });
    const svg = chapterPage(ctx, 'cushion', { kicker: 'The cash cushion', head: 'The comfort of cash, and its price.', lede: ledes[k], note: PAY_PORTFOLIO_NOTE, key,
      wallLabel: `Yearly paycheck and shares sold, ${R.first} to ${R.last}` });

    const left = (r, rest) => payLeftLabel(r, R.last, rest);
    const figNone = { n: fmtMoney(none.endBalance), label: left(none, 'with no reserve') };
    const figRes = { n: fmtMoney(res.endBalance), gold: true, label: left(res, `with a ${RESERVE_YEARS}-year reserve, refilled after a rise`) };
    const asideWhat = `with ${CASH_YEARS} years of the paycheck in cash for the whole period`;
    const figAside = { n: fmtMoney(aside.total), label: aside.rest.ranOutYear !== null
      ? `${asideWhat}: the portfolio emptied in ${aside.rest.ranOutYear} while the cash sat unspent (${fmtMoney(aside.cashEnd)} of what is left is the cash)`
      : `left in ${R.last} ${asideWhat} (${fmtMoney(aside.cashEnd)} of it the cash)` };
    const figs = {
      1: [figNone, { n: String(afterFall), label: 'years when shares were sold right after a fall' }],
      2: [{ n: fmtMoney(hh.start - res.balanceStart[0]), gold: true, label: `set aside in T-bills at the start: ${RESERVE_YEARS} years of the paycheck` },
        { n: String(paid), label: 'years the reserve paid instead of selling shares' }],
      3: [figNone, figRes, figAside],
      4: [figNone, figRes, figAside, { n: fmtPct(billsReal), gold: true, label: `T-bills after inflation, annualized, ${hist}` }]
    }[k];
    renderPanel(figs, `${payMix(hh.stock)} stocks and bonds, rebalanced yearly; reserve and cash in T-bills.`);

    const maxSold = Math.max(...[none, res, R.rev, R.flex].map(r => Math.max(0, ...r.sharesSold)));
    return drawWall(svg, {
      years: run.years,
      above: [
        { key: 'pay', label: 'From the portfolio', color: PAY_INK.pay, values: run.fromPortfolio },
        { key: 'reserve', label: 'From the reserve', color: CUSHION_INK.reserve, values: run.fromReserve }
      ],
      below: [{ key: 'sold', label: 'Shares sold', color: i => payDown(ret, i) ? PAY_INK.soldDown : PAY_INK.sold, values: run.sharesSold }],
      marks: ret.map((r, i) => ({ i, text: fmtPct(r) })).filter((m, i) => ret[i] < 0),
      yMax: Math.max(...none.paycheck, ...res.paycheck) * 1.06,
      belowMax: maxSold > 0 ? maxSold : 1
    });
  }
};
