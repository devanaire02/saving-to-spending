/* Drawers: an onyx drawer that slides over the figures panel, like the household drawer (js/household.js).
   openDrawer(html) puts markup in it and opens it; closeDrawer() closes it. A click outside closes it (decided on mouse
   down, in the capture phase, as the household drawer does), unless a field in it holds typed text. Esc closes only the
   drawer, so it never also leaves Present.
   strategyDrawer(s) is the drawer for one card of the strategy shelf (data/strategies.js): the math, the trade-off in plain
   words, the flags with their reasons and the sources. The annuity drawers add figures computed from the household. */

const drawerBox = { wrap: null, dlg: null, body: null, opener: null };

function drawerBuild() {
  if (drawerBox.wrap) return drawerBox;
  const main = document.querySelector('main');
  const wrap = document.createElement('div');
  wrap.id = 'sdwrap';
  wrap.innerHTML = '<div id="sd" role="dialog" aria-modal="false" aria-label="Details" tabindex="-1" inert>' +
    '<button type="button" class="sdx" aria-label="Close">Close</button><div class="sdbody"></div></div>';
  main.appendChild(wrap);
  const dlg = wrap.firstElementChild;
  Object.assign(drawerBox, { wrap, dlg, body: dlg.querySelector('.sdbody') });
  dlg.querySelector('.sdx').addEventListener('click', closeDrawer);

  // Typed text in a field keeps the drawer open on an outside click.
  const typed = () => [...dlg.querySelectorAll('input, textarea')].some(i => i.value !== i.defaultValue);
  document.addEventListener('mousedown', e => {
    if (!drawerOpen() || dlg.contains(e.target) || typed()) return;
    closeDrawer();
  }, true);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !drawerOpen()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    closeDrawer();
  }, true);
  return drawerBox;
}

function drawerOpen() { return !!(drawerBox.dlg && drawerBox.dlg.classList.contains('open')); }

/* html is markup the caller has escaped. label names the drawer for screen readers. */
function openDrawer(html, label) {
  const { dlg, body } = drawerBuild();
  drawerBox.opener = document.activeElement;
  body.innerHTML = html;
  dlg.setAttribute('aria-label', label || 'Details');
  dlg.scrollTop = 0;
  dlg.classList.add('open'); dlg.inert = false;
  dlg.focus({ preventScroll: true });
}

function closeDrawer() {
  const { dlg, opener } = drawerBox;
  if (!drawerOpen()) return;
  const hadFocus = dlg.contains(document.activeElement);
  dlg.classList.remove('open'); dlg.inert = true;
  if (hadFocus && opener && opener.isConnected) opener.focus({ preventScroll: true });
}

/* ---------- The strategy drawers ---------- */

const METER_WORDS = ['low', 'middle', 'high'];

/* The {tokens} drawer.math may use, from the dated rates and the postures. */
function drawerTokens() {
  return {
    tsy10: fmtPct(RATES.tsy10, 2), tips10: fmtPct(RATES.tips10, 2), tsy10k: fmtMoney(100000 * RATES.tsy10),
    ratesChecked: 'Treasury, ' + monthYear(RATES.checked),
    growthPct: fmtPct(POSTURES.growth.pct),
    // The QLAC limit for the year in use (js/figures.js) and the guardrail cut the chapters use (js/engine.js).
    qlac: drawerDollars(FIG[figYear()].qlac), qlacYear: String(figYear()),
    guardCut: Math.round(GUARD_CUT * 100) + '%'
  };
}
function drawerFill(text) {
  const t = drawerTokens();
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in t ? t[k] : m));
}
const drawerParas = text => drawerFill(text).split(/\n\s*\n/).map(p => `<p>${escHtml(p.trim())}</p>`).join('');

/* "December 2026" → "Dec 2026". */
function drawerChecked(iso) { const m = monthYear(iso); return m ? m.slice(0, 3) + m.slice(m.indexOf(' ')) : ''; }

/* The income annuity's figures, from the household: what $100,000 pays, the hurdle to each age with the chance of being
   alive then, and where the payout comes from. The payout rate is today's for a 65-year-old, so the hurdle and the split
   are for a buyer of 65 (the split's life expectancy too, so it matches the rate); the chances start from the household's
   ages (never under 65, where the table starts). */
/* Whole dollars with thousands separators, so the three parts of the split visibly add up. */
const drawerDollars = x => (x < 0 && Math.round(x) !== 0 ? MINUS : '') + '$' + Math.abs(Math.round(x)).toLocaleString('en-US');
function annuityLive(hh) {
  const couple = hh.couple, rate = payoutRate(hh), per = 100000 * rate;
  const ages = hh.ages.map(a => Math.max(65, a)), oldest = Math.max(...ages);
  let toAges = [85, 90, 95].filter(t => t > oldest);
  if (!toAges.length) toAges = [oldest + 5];
  const pct0 = x => Math.round(x * 100) + '%';
  const alive = t => couple ? pct0(jointSurvival(ages, t)) :
    `${pct0(survival(ages[0], t, 'male'))} for a man, ${pct0(survival(ages[0], t, 'female'))} for a woman`;
  // Life expectancy at 65: joint last-survivor for a couple (one man and one woman), a man's for one person, matching the
  // single-life rate (an average male's). Curtate, from the SOA 2012 annuity table.
  const le = couple ? jointLifeExpectancy([65, 65]) : lifeExpectancy(65, 'male'), leN = Math.round(le);
  const split = payoutSplit(rate, RATES.tsy10, le), creditD = 100000 * split.credit;
  const half = hh.start * POSTURES.income.annuityShare;
  const rows = toAges.map(t => `<tr><th scope="row">to ${t}</th><td>${escHtml(fmtPct(hurdle(rate, 65, t)))}</td><td>${escHtml(alive(t))}</td></tr>`).join('');
  const part = (text, what) => `<li><b>${escHtml(text)}</b> ${escHtml(what)}</li>`;
  return `<div class="sdlive">
    <h3>With your household</h3>
    <p class="big"><b>${escHtml(fmtMoney(per))}</b> each year for life from each $100,000, at today’s ${couple ? 'joint-life rate for a couple' : 'single-life rate'} at 65 (${escHtml(fmtPct(rate))}).
      Half your starting amount, ${escHtml(fmtMoney(half))}, would pay ${escHtml(fmtMoney(half * rate))} each year, as in Three postures.</p>
    <h3>The hurdle, measured from a purchase at 65</h3>
    <p>The return a portfolio would have to earn, every year, to pay the same from a purchase at 65 to each age and end at $0, beside the chance ${couple ? 'at least one of you is' : 'you are'} still alive then.</p>
    <table class="sdt"><thead><tr><th scope="col">Paying</th><th scope="col">Return it takes</th><th scope="col">Chance ${couple ? 'at least one of you is alive' : 'of being alive'}</th></tr></thead><tbody>${rows}</tbody></table>
    <h3>Where each $100,000’s paycheck comes from</h3>
    <ul class="sdsplit">${part(drawerDollars(100000 * split.interest), `bond-like interest, at today’s 10-year Treasury yield (${fmtPct(RATES.tsy10, 2)})`)}${part(drawerDollars(100000 * split.principal), `your own money handed back over a life expectancy of ${leN} years${couple ? ' (until the second of you dies)' : ''}`)}${part(drawerDollars(creditD), 'pooling (mortality credit): paid from the money of buyers who die earlier')}</ul>
    ${creditD <= 100 ? `<p>At today’s rates, this payout is about what bonds plus your own money back over a life expectancy would pay; the pooling shows up as protection if you live well past ${leN} years, not as extra income.</p>` : ''}
    <p class="sdsmall">Chances from ${couple ? 'your ages today, as one man and one woman' : 'your age today'}, using the Society of Actuaries 2012 annuity mortality table. Life expectancy: whole years from 65, ${couple ? 'until the second death of one man and one woman' : 'for a man, matching the single-life rate'}, same table. Payout rates are a dated example quote (${escHtml(monthYear(RATES.checked))}), not an offer.${escHtml(annuityAgeNote(hh))}</p>
  </div>`;
}

/* SECURE 2.0 §204 and the IRS rules, as checked in December 2026. */
function annuityRmdNote() {
  return `<div class="sdnote"><h3>Inside an IRA: the required withdrawals</h3>
    <p>SECURE 2.0 (§204) lets annuity payments above the annuity’s own share of the required minimum distribution count toward the rest of the IRA’s. The IRS final regulations (T.D. 10001, July 2024) put this in place: an IRA annuity can be combined with the owner’s other IRAs, so the payments count toward the required withdrawal for the whole.</p>
    <p>The detailed rule for valuing the annuity in that calculation was still a proposed regulation when IRS Announcement 2026-7 (February 2026) said the final rules would apply to the first distribution calendar year that begins at least six months after they are published, with a reasonable, good-faith reading of the law until then. Your advisor team and CPA can check current IRS guidance.</p></div>`;
}

function strategyDrawer(s) {
  const grp = SHELF_GROUPS.find(g => g.id === s.group);
  const flags = s.flags.map(f => `<p class="sdflag"><b>${escHtml(SHELF_FLAGS[f])}.</b> ${escHtml(s.flagWhy[f])}</p>`).join('');
  const meters = SHELF_METERS.map(m => `<li><span>${escHtml(m.label)}</span> ${escHtml(METER_WORDS[s.meters[m.k] - 1])}</li>`).join('');
  const sources = s.drawer.sources.map(src => `<li><a href="${escHtml(src.url)}" target="_blank" rel="noopener">${escHtml(src.title)}</a> · checked ${escHtml(drawerChecked(src.checked))}</li>`).join('');
  const live = s.drawer.live === 'spia' ? annuityLive(getHH()) : '';
  return `${headline(`${grp.name}: ${grp.sub}`, escHtml(s.name), 'h2')}
    <p class="sdplain">${escHtml(s.tradeoff)}</p>
    ${flags}
    <h3>The math</h3>${drawerParas(s.drawer.math)}
    ${live}${s.drawer.rmd ? annuityRmdNote() : ''}
    <h3>How it rates</h3><ul class="sdmeters">${meters}</ul>
    <h3>Sources</h3><ul class="sdsrc">${sources}</ul>`;
}
