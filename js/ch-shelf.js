/* Chapter 7, "The strategy shelf": every strategy (data/strategies.js) as a card with its trade-off, a tiny wall that shows
   the shape of its paycheck (illustrative, not history) and seven three-step meters. A "what matters most" picker re-sorts
   the shelf; each card opens a drawer with the math and sources (js/drawers.js). Steps: one group at a time, then all. */

const SHELF_GROUPS = [
  { id: 'certainty', name: 'Lean certainty', sub: 'build a floor' },
  { id: 'steadiness', name: 'Lean steadiness', sub: 'smooth the ride' },
  { id: 'yield', name: 'Lean yield', sub: 'income with market risk' },
  { id: 'growth', name: 'Lean growth and legacy', sub: 'keep the most invested' }
];
/* low: for this meter, "matters most" means the fewest marks first. */
const SHELF_METERS = [
  { k: 'income', label: 'Income', pick: 'Income' },
  { k: 'growth', label: 'Growth', pick: 'Growth' },
  { k: 'liquidity', label: 'Liquidity', pick: 'Liquidity' },
  { k: 'certainty', label: 'Certainty', pick: 'Certainty' },
  { k: 'legacy', label: 'Legacy', pick: 'Legacy' },
  { k: 'complexity', label: 'Complexity', pick: 'Lower complexity', low: true },
  { k: 'cost', label: 'Cost', pick: 'Lower cost', low: true }
];
const SHELF_FLAGS = { contested: 'Views differ', costly: 'Costs run high' };
const SHELF_INK = { on: '#b98f42', faded: '#c9c3b6' };
const SHELF_MS = 750, SHELF_EASE = 'cubic-bezier(.4,0,.2,1)';

/* The sort the picker chose ('' = trade-off order). It stays when the steps change. */
const shelfPick = { sort: '' };

/* The shelf in order for a meter: highest first (lowest first for complexity and cost). Stable: ties keep PROPOSAL's order.
   byGroup keeps the four groups in their order and sorts inside each (the steps that show one group at a time). */
function shelfOrder(sort, byGroup) {
  const m = SHELF_METERS.find(x => x.k === sort), gi = s => SHELF_GROUPS.findIndex(g => g.id === s.group);
  const list = STRATEGIES.map((s, i) => ({ s, i }));
  if (m) list.sort((a, b) => (byGroup ? gi(a.s) - gi(b.s) : 0) ||
    (m.low ? a.s.meters[m.k] - b.s.meters[m.k] : b.s.meters[m.k] - a.s.meters[m.k]) || a.i - b.i);
  return list.map(x => x.s);
}

function shelfCard(s) {
  const grp = SHELF_GROUPS.find(g => g.id === s.group);
  const flags = s.flags.map(f => `<span class="flag">${escHtml(SHELF_FLAGS[f].toLowerCase())}</span>`).join('');
  const meters = SHELF_METERS.map(m => {
    const v = s.meters[m.k];
    return `<span class="mt"><span class="ml">${escHtml(m.label)}</span><span class="dots" role="img" aria-label="${escHtml(m.label)}: ${METER_WORDS[v - 1]}">` +
      [1, 2, 3].map(j => `<i${j <= v ? ' class="on"' : ''}></i>`).join('') + '</span></span>';
  }).join('');
  return `<button type="button" class="card" data-id="${escHtml(s.id)}" data-group="${escHtml(s.group)}" aria-haspopup="dialog">
    <span class="eye">${escHtml(grp.name)}</span>
    <span class="nm">${escHtml(s.name)}</span>
    ${flags ? `<span class="flags">${flags}</span>` : ''}
    <span class="tr">${escHtml(s.tradeoff)}</span>
    <span class="mini"><svg class="wall mini" role="img" aria-label="Shape of the paycheck, illustrative: ${escHtml(s.shape)}"></svg></span>
    <span class="meters">${meters}</span>
  </button>`;
}

/* The shelf grid, built once per chapter page in place of the big wall. */
function shelfPage(page) {
  let grid = page.querySelector('.shelf');
  if (grid) return grid;
  grid = document.createElement('div');
  grid.className = 'shelf';
  grid.innerHTML = STRATEGIES.map(shelfCard).join('');
  page.querySelector('.wallbox').replaceWith(grid);
  grid.addEventListener('click', e => {
    const card = e.target.closest('.card');
    if (!card || card.classList.contains('later')) return;
    const s = STRATEGIES.find(x => x.id === card.dataset.id);
    openDrawer(strategyDrawer(s), s.name);
  });
  return grid;
}

function shelfControls(page) {
  const el = chapterControls(page,
    `<div class="seg" data-g="sort" role="group" aria-label="What matters most"><span>What matters most</span>` +
    `<button type="button" data-v="">Trade-off order</button>` +
    SHELF_METERS.map(m => `<button type="button" data-v="${m.k}">${escHtml(m.pick)}</button>`).join('') + '</div>',
    box => box.querySelector('.seg').addEventListener('click', e => {
      const b = e.target.closest('button[data-v]');
      if (!b || b.dataset.v === shelfPick.sort) return;
      shelfPick.sort = b.dataset.v;
      redrawChapter('shelf');
    }));
  pressOnly(el.querySelector('.seg'), shelfPick.sort);
  return el;
}

/* The newest date any card's sources were checked. */
function shelfSourcesChecked() { return STRATEGIES.flatMap(s => s.drawer.sources.map(x => x.checked)).sort().pop() || ''; }

const shelfReduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/* The shelf being drawn for print (buildPrint, js/app.js): cards are placed at once, so nothing prints mid-glide. */
const shelfPrinting = grid => printPanel !== null || !!grid.closest('#print');

/* Puts the cards in order; each card glides from where it was to its new place (FLIP). Resolves when they have settled.
   Hidden cards, and cards in `rising` (just come into view, with their own entrance), do not glide; nor does anything
   when motion is reduced or the shelf is drawn for print. */
function shelfArrange(grid, order, rising) {
  const cards = new Map([...grid.children].map(c => [c.dataset.id, c]));
  const same = order.every((s, i) => grid.children[i] === cards.get(s.id));
  if (same) return [];
  const before = new Map([...cards].map(([id, c]) => [id, c.getBoundingClientRect()]));
  order.forEach(s => grid.appendChild(cards.get(s.id)));
  if (shelfReduced() || shelfPrinting(grid) || typeof Element.prototype.animate !== 'function') return [];
  return [...cards].map(([id, c]) => {
    const a = before.get(id), b = c.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (rising.has(id) || !a.width || !b.width) return null;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return null;
    return c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: SHELF_MS, easing: SHELF_EASE });
  }).filter(Boolean);
}

CHAPTERS.shelf = {
  id: 'shelf', title: 'The strategy shelf',
  steps: SHELF_GROUPS.map((g, k) => ({ label: g.name, caption: `${g.name}: ${g.sub}. ${[
    'A floor of income that does not depend on markets, paid for with growth, access or what is left.',
    'Ways to soften the ride without giving up the market entirely.',
    'More income today, with market risk, harder exits or higher costs.',
    'The most stays invested or is set aside for heirs; the paycheck moves more.'][k]}`, state: { k: k + 1 } }))
    .concat([{ label: 'The whole shelf', caption: 'Every strategy on one shelf. Pick what matters most and the shelf re-sorts; open any card for the math and sources.', state: { k: 5 } }]),
  render(ctx, state) {
    const k = state.k, hh = getHH(), focus = k <= 4 ? SHELF_GROUPS[k - 1] : null;
    const shownGroups = SHELF_GROUPS.slice(0, focus ? k : 4).map(g => g.id);
    const ledes = {
      1: 'Lean certainty: build a floor. These turn savings into a paycheck that does not depend on markets, from the government, an insurer or bonds held to the end. Wanting that floor is reasonable; each card shows what it costs in growth, access or what is left.',
      2: 'Lean steadiness: smooth the ride. These keep the money invested and soften what a bad stretch does to the paycheck.',
      3: 'Lean yield: income with market risk. These pay more cash today, and each one carries something for it: price swings, harder exits or higher costs.',
      4: 'Lean growth and legacy: keep the most invested, or set something aside for heirs, and let the paycheck move more.',
      5: 'Every strategy on one shelf, rated on seven trade-offs. Pick what matters most and the shelf re-sorts. No card is the answer on its own. Many plans combine a few.'
    };
    chapterPage(ctx, 'shelf', { kicker: 'The strategy shelf', head: 'Every trade-off in view.', lede: ledes[k],
      note: 'Tiny walls: the shape of the paycheck, illustrative, not history. Meters have three steps; for complexity and cost, more marks mean more complex or costlier. Ratings are drawn from the sources in each card.',
      key: [{ color: SHELF_INK.on, label: 'Shape of the paycheck, illustrative' }, { color: SHELF_INK.faded, label: 'A group shown before' }],
      wallLabel: 'Strategy shelf' });
    const grid = shelfPage(ctx.page);
    shelfControls(ctx.page);

    const anims = [], rising = new Set(), still = shelfReduced() || shelfPrinting(grid);
    // Cards that come into view rise in; the rest change ink at once (grey for a group shown before).
    const cards = [...grid.children];
    cards.forEach(c => {
      const later = shownGroups.indexOf(c.dataset.group) < 0, faded = !!focus && !later && c.dataset.group !== focus.id;
      const wasLater = c.classList.contains('later');
      c.classList.toggle('later', later); c.classList.toggle('faded', faded);
      c.tabIndex = later ? -1 : 0;
      if (wasLater && !later) rising.add(c.dataset.id);
      if (wasLater && !later && !still && typeof c.animate === 'function')
        anims.push(c.animate([{ opacity: 0, transform: 'translateY(.6rem)' }, { opacity: 1, transform: 'none' }], { duration: SHELF_MS, easing: SHELF_EASE }));
    });
    anims.push(...shelfArrange(grid, shelfOrder(shelfPick.sort, !!focus), rising));

    const yMax = Math.max(...Object.values(STRATEGY_SHAPES).flat()) * 1.05;
    const walls = cards.filter(c => !c.classList.contains('later')).map(c => {
      const s = STRATEGIES.find(x => x.id === c.dataset.id), vals = STRATEGY_SHAPES[s.shape];
      return drawWall(c.querySelector('svg.wall'), { years: vals.map((_, i) => i), bare: true, yMax,
        above: [{ key: 'pay', label: 'Paycheck shape', color: c.classList.contains('faded') ? SHELF_INK.faded : SHELF_INK.on, values: vals }] });
    });
    // Bring the group in focus into view.
    if (focus && Present.stepper && Present.stepper.presenting) {
      const first = grid.querySelector(`.card[data-group="${focus.id}"]`);
      if (first) first.scrollIntoView({ block: 'nearest', behavior: shelfReduced() ? 'auto' : 'smooth' });
    }

    const inView = STRATEGIES.filter(s => (focus ? s.group === focus.id : true));
    const rate = payoutRate(hh), flagged = inView.filter(s => s.flags.length).length;
    renderPanel([
      { n: String(inView.length), label: focus ? `strategies that ${focus.name.toLowerCase()}: ${focus.sub}` : 'strategies on the shelf, in four groups' },
      { n: fmtMoney(100000 * rate), gold: true, label: `paid each year for life per $100,000 in an income annuity, at today’s ${hh.couple ? 'joint-life' : 'single-life'} rate at 65` },
      { n: fmtPct(hurdle(rate, 65, 90)), label: 'the return a portfolio would have to earn every year to pay the same from 65 to 90 and end at $0' },
      { n: String(flagged), label: `${focus ? 'in this group ' : ''}carry a flag: views differ, or costs run high` }
    ], `Annuity rate: a dated example quote (${ratesWhen()}), not an offer.${annuityAgeNote(hh)} Card sources checked ${monthYear(shelfSourcesChecked())}.`);

    return Promise.all([...walls, ...anims.map(a => a.finished.catch(() => {}))]);
  }
};
