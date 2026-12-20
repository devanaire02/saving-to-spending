/* "Where the numbers come from": every source the story uses and the date it was checked, built from the data files
   (data/*.js), the yearly figures (js/figures.js) and the strategy shelf's card sources. Nothing here types a figure:
   every number and date on this page is read from those files. Reached from the footer link, and printed last. */

/* What pull() reported on load: { used: 'published' | 'saved' | 'built-in', year }. Until it answers, the copy loaded
   before any request is the one in use. */
var figStatus = null;

const SRC_STATE_NAMES = { IL: 'Illinois', CA: 'California', NY: 'New York' };

/* "December 20, 2026" from "2026-12-20". */
function fmtDay(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${monthYear(iso).split(' ')[0]} ${+m[3]}, ${m[1]}` : '';
}

/* Plain text with its web addresses made into links. */
function srcText(text) {
  return escHtml(text).replace(/https?:\/\/[^\s<]+/g, u => {
    const tail = /[.,;:)]+$/.exec(u), url = tail ? u.slice(0, -tail[0].length) : u;
    return `<a href="${url}" target="_blank" rel="noopener">${url}</a>${tail ? tail[0] : ''}`;
  });
}
const srcWhen = (iso, word) => iso ? ` <span class="when">${word || 'Checked'} ${escHtml(fmtDay(iso))}.</span>` : '';
const srcItem = (head, body, iso, word) => `<li><b>${escHtml(head)}.</b> ${body}${srcWhen(iso, word)}</li>`;

function sourcesHtml() {
  const H = HISTORY, first = H.years[0], last = H.years[H.years.length - 1];
  const year = figYear(), F = FIG[year];
  const used = (figStatus && figStatus.used) || (figUsedSaved ? 'saved' : 'built-in');
  const copy = { published: 'figures published at devanaire02.github.io/figures', saved: 'figures saved from the last update', 'built-in': `figures built into this page, checked ${fmtDay(F.lastVerified)}` }[used];
  const usd = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

  const history = srcItem(`Yearly returns and inflation, ${first}–${last}`, srcText(H.source) + '.', H.checked);

  const R = RATES, rates = [
    srcItem('Income annuity payout rates', `${escHtml(fmtPct(R.payout.single65, 2))} of the premium paid yearly for one person at 65; ${escHtml(fmtPct(R.payout.joint65, 2))} for a couple at 65. ${srcText(R.sources.payout)}`),
    srcItem('10-year Treasury yield', `${escHtml(fmtPct(R.tsy10, 2))}. ${srcText(R.sources.tsy10)}`, R.checked),
    srcItem('10-year TIPS real yield', `${escHtml(fmtPct(R.tips10, 2))}. ${srcText(R.sources.tips10)}`, R.checked)
  ].join('');

  const figParts = [`Longevity annuity (QLAC) limit ${escHtml(usd(F.qlac))}`, `Social Security cost-of-living adjustment ${escHtml(fmtPct(F.ss.cola))}`];
  if (F.ss.maxFRA) figParts.push(`largest monthly benefit at full retirement age ${escHtml(usd(F.ss.maxFRA))}`);
  const figures = srcItem(`${year} figures, last verified ${fmtDay(F.lastVerified)}`, `In use: ${escHtml(copy)}. ${figParts.join('; ')}. ${srcText(F.source)}.`) +
    Object.keys(STATES).map(c => srcItem(`${SRC_STATE_NAMES[c] || c} retirement income`,
      `${escHtml(STATES[c].retirement)}. ${escHtml(STATES[c].detail)} ${srcText(STATES[c].source)}`, STATES[c].checked)).join('');

  // The brackets in use: the year in use, or the latest year published (js/statetax.js), with its last-verified date.
  const taxYear = stateTaxYear(), Y = stateTaxTable(taxYear);
  const stateCopy = { published: 'brackets published at devanaire02.github.io/figures', saved: 'brackets saved from the last update', 'built-in': `brackets built into this page, checked ${fmtDay(Y.lastVerified)}` }[stateFigUsed] || 'brackets built into this page';
  const st = c => {
    // The source line says why when the standard deduction is from an earlier year (California); the heading says which.
    const T = Y[c], std = T.stdYear && T.stdYear !== taxYear ? `, ${T.stdYear} standard deduction` : '';
    return srcItem(`${SRC_STATE_NAMES[c]}, ${taxYear} brackets${std}`, `In use: ${escHtml(stateCopy)}. ${srcText(T.source)}`, Y.lastVerified, 'Last verified');
  };
  // Illinois's flat rate and retirement rule are listed once, with the yearly figures (STATES); here only the brackets.
  const stateTax = st('CA') + st('NY');

  const shelf = SHELF_GROUPS.map(g => `<h3>${escHtml(g.name)}</h3><ul>` + STRATEGIES.filter(s => s.group === g.id).map(s =>
    `<li><b>${escHtml(s.name)}.</b>` + s.drawer.sources.map(x =>
      `<span class="sub"><a href="${escHtml(x.url)}" target="_blank" rel="noopener">${escHtml(x.title)}</a>${srcWhen(x.checked)}</span>`).join('') + '</li>').join('') + '</ul>').join('');

  const sec = (title, inner) => `<section class="srcsec${inner.startsWith('<h3') ? ' long' : ''}"><h2>${escHtml(title)}</h2>${inner.startsWith('<h3') ? inner : `<ul>${inner}</ul>`}</section>`;
  return `<div class="sources">${headline('Sources', 'Where the numbers come from.')}
    <p class="lede">Every figure in the story comes from one of these sources, with the date it was last checked. Returns are before taxes and fees.</p>
    <div class="srcgrid">
      ${sec('Market history (every chapter)', history)}
      ${sec('Yearly figures', figures)}
      ${sec('Rates for the annuity and ladder figures', rates)}
      ${sec('State income tax (More than one answer)', stateTax)}
      ${sec('Life expectancy (the annuity drawers)', srcItem('Mortality table', srcText(MORTALITY.source)))}
      ${sec('The strategy shelf, card by card', shelf)}
    </div></div>`;
}

function showSources() {
  currentChapter = 'sources';
  Present.clear();
  setView('sources', null);
  const page = document.getElementById('page');
  page.dataset.ch = 'sources';
  page.innerHTML = sourcesHtml();
  document.getElementById('panel').innerHTML = '';
  window.scrollTo(0, 0);
  return Promise.resolve();
}
