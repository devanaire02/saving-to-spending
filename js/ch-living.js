/* Chapter 4, "Living or leaving": two sliders split the same dollars between the paycheck, gifts to family while living,
   and what is left at the end. The paycheck moves from LIV_PAY.min to LIV_PAY.max of the household's; gifts from LIV_GIFT.min
   to LIV_GIFT.max each year in start-year dollars, raised with inflation. Social Security is included. No setting is marked right. */

const LIV_PAY = { min: -0.30, max: 0.30, step: 0.05 };
const LIV_GIFT = { min: 0, max: 50000, step: 5000 };
const LIV_PRESETS = { 1: { pay: -0.30, gifts: 0 }, 2: { pay: 0, gifts: 0 }, 3: { pay: 0.15, gifts: 20000 } };

/* The sliders' values. A step sets them; moving a slider keeps its values until the step changes. */
const liv = { k: null, pay: 0, gifts: 0, moved: false };

/* The household with the paycheck changed by `pay` (a share) and gifts of `gifts` each year. */
function livingRun(hh, pay, gifts) {
  return simulate(Object.assign({}, toEngine(hh), { pay: hh.pay * (1 + pay), gifts }));
}

/* Today's dollars: each year's amount divided by the inflation since the first year, times the inflation since then. */
function livingToday(run, vals) {
  return vals.reduce((s, v, i) => s + v / run.infl[i], 0) * todayFactor(run.years[0]);
}

function livingControls(page) {
  const pctV = v => Math.round(v * 100), el = chapterControls(page,
    `<label class="sl"><span>Paycheck</span><input type="range" data-s="pay" min="${pctV(LIV_PAY.min)}" max="${pctV(LIV_PAY.max)}" step="${pctV(LIV_PAY.step)}"><output></output></label>` +
    `<label class="sl"><span>Gifts to family each year</span><input type="range" data-s="gifts" min="${LIV_GIFT.min}" max="${LIV_GIFT.max}" step="${LIV_GIFT.step}"><output></output></label>`,
    box => box.querySelectorAll('input').forEach(inp => {
      inp.addEventListener('input', () => {
        if (inp.dataset.s === 'pay') liv.pay = +inp.value / 100; else liv.gifts = +inp.value;
        liv.moved = true;
        redrawChapter('living');
      });
      // After a drag with the mouse, let go of the slider so a clicker's keys reach the steps again.
      inp.addEventListener('pointerup', () => inp.blur());
    }));
  const pay = el.querySelector('[data-s="pay"]'), gifts = el.querySelector('[data-s="gifts"]');
  pay.value = String(Math.round(liv.pay * 100)); gifts.value = String(liv.gifts);
  const sign = liv.pay > 0 ? '+' : liv.pay < 0 ? MINUS : '';
  pay.nextElementSibling.textContent = liv.pay === 0 ? 'the household’s' : `${sign}${fmtPct(Math.abs(liv.pay), 0)}`;
  gifts.nextElementSibling.textContent = liv.gifts ? fmtMoney(liv.gifts) : 'none';
  pay.setAttribute('aria-valuetext', liv.pay === 0 ? 'the household’s paycheck' : `${sign}${fmtPct(Math.abs(liv.pay), 0)} on the paycheck`);
  gifts.setAttribute('aria-valuetext', liv.gifts ? `${fmtMoney(liv.gifts)} each year` : 'no gifts');
  return el;
}

CHAPTERS.living = {
  id: 'living', title: 'Living or leaving',
  steps: [
    { label: 'Leave the most', caption: 'A smaller paycheck and no gifts: more stays invested, and more is left at the end.', state: { k: 1 } },
    { label: 'As set', caption: 'The household as set: its paycheck, raised with inflation, and no gifts.', state: { k: 2 } },
    { label: 'Use more now', caption: 'A bigger paycheck plus gifts to family while you are here to see them.', state: { k: 3 } }
  ],
  render(ctx, state) {
    const hh = getHH(), k = state.k;
    if (!(liv.moved && liv.k === k)) Object.assign(liv, LIV_PRESETS[k], { moved: false });
    liv.k = k;
    const run = livingRun(hh, liv.pay, liv.gifts), n = run.years.length, first = run.years[0], last = run.years[n - 1];
    const payNow = hh.pay * (1 + liv.pay), giftWords = liv.gifts ? `${escHtml(fmtMoney(liv.gifts))} each year to family, raised with inflation` : 'no gifts';
    const lede = liv.moved
      ? `A ${escHtml(fmtMoney(payNow))} paycheck and ${giftWords}. No setting is the right one; each splits the same dollars differently between living, giving and leaving.`
      : {
        1: `Leave the most: a paycheck ${fmtPct(-LIV_PRESETS[1].pay, 0)} smaller than the household’s (${escHtml(fmtMoney(payNow))}), and no gifts. More stays invested, so more is left at the end.`,
        2: `The household as set: a ${escHtml(fmtMoney(payNow))} paycheck raised with inflation, and no gifts.`,
        3: `Use more in my lifetime: a paycheck ${fmtPct(LIV_PRESETS[3].pay, 0)} bigger (${escHtml(fmtMoney(payNow))}), plus ${giftWords}. Less is left at the end.`
      }[k];
    const key = [{ color: LAYER_INK.ss, label: 'Social Security' }, { color: LAYER_INK.portfolio, label: 'From the portfolio' }, { color: LAYER_INK.gifts, label: 'Gifts to family' }];
    const svg = chapterPage(ctx, 'living', { kicker: 'Living or leaving', head: 'Spend it while you’re here, or leave it.', lede, key, wallLabel: `Yearly paycheck and gifts, ${first} to ${last}` });
    livingControls(ctx.page);

    const today = todayFactor(first), lastYear = HISTORY.years[HISTORY.years.length - 1];
    renderPanel([
      { n: run.ranOutYear !== null ? '$0' : fmtMoney(run.endReal * today), gold: true,
        label: run.ranOutYear !== null ? `left at the end: the portfolio emptied in ${run.ranOutYear}` : `left at the end, ${last}, in today’s (${lastYear}) dollars` },
      { n: fmtMoney(livingToday(run, run.gifts)), label: `given to family over ${first}–${last}, in today’s dollars` },
      { n: fmtMoney(livingToday(run, run.paycheck)), label: `paid as the paycheck over ${first}–${last}, Social Security included, in today’s dollars` },
      { n: fmtMoney(run.paycheck[0]), label: `the first-year paycheck, ${first}, raised with inflation after that` }
    ], `${payMix(hh.stock)} stocks and bonds, rebalanced yearly; paycheck and gifts raised by inflation; today’s dollars use inflation through ${lastYear}.`);

    // One scale for every slider setting, so the columns grow and shrink against the same lines.
    const most = livingRun(hh, LIV_PAY.max, LIV_GIFT.max);
    return drawWall(svg, {
      years: run.years,
      above: [
        { key: 'ss', label: 'Social Security', color: LAYER_INK.ss, values: run.fromSS },
        { key: 'portfolio', label: 'From the portfolio', color: LAYER_INK.portfolio, values: run.fromPortfolio.map((v, i) => v + run.fromReserve[i]) },
        { key: 'gifts', label: 'Gifts to family', color: LAYER_INK.gifts, values: run.gifts }
      ],
      yMax: Math.max(...most.paycheck.map((p, i) => p + most.gifts[i])) * 1.06
    });
  }
};
