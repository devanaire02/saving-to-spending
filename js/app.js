/* From Saving to Spending: page scripts share globals (no modules), so Node tests can load them with vm. */

/* Text placed into HTML or SVG markup. Shared by the page scripts. */
function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* The seal: three rosette rings (radii 46, 36, 26; 12 lobes; amplitude 5; alternating phase). */
function drawSeal(svg) {
  svg.innerHTML = [[46, 12], [36, 12], [26, 12]].map(([r, n], q) => {
    let d = '';
    for (let k = 0; k <= 720; k++) {
      const a = k / 720 * Math.PI * 2, z = r + 5 * Math.cos(n * a + q * Math.PI);
      d += (k ? 'L' : 'M') + (z * Math.cos(a)).toFixed(1) + ' ' + (z * Math.sin(a)).toFixed(1);
    }
    return `<path d="${d}"/>`;
  }).join('');
}

if (typeof document !== 'undefined') drawSeal(document.getElementById('seal'));

/* ---------- Number formats shared by the chapters ---------- */

const MINUS = '−';

/* $1.50M, $426k, $950. */
function fmtMoney(x) {
  const a = Math.abs(+x || 0), sign = x < 0 ? MINUS : '';
  if (Math.round(a / 1e3) >= 1000) return sign + '$' + (a / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return sign + '$' + Math.round(a / 1e3) + 'k';
  return sign + '$' + Math.round(a);
}
/* A difference: +$426k, −$1.20M. */
function fmtSigned(x) { return (x > 0 ? '+' : '') + fmtMoney(x); }
/* A decimal as a percent: 0.069 → 6.9%, −0.091 → −9.1%. */
function fmtPct(x, digits) {
  const d = digits == null ? 1 : digits, t = (Math.abs(+x || 0) * 100).toFixed(d);
  return (x < 0 && +t !== 0 ? MINUS : '') + t + '%';
}

/* ---------- Chapter page and figures panel ---------- */

/* A headline: a gold kicker (plain text) over one plain statement (markup: <b> may mark a fact to remember, kept
   short; never italics). */
function headline(kicker, statement, tag) {
  const t = tag || 'h1';
  return `<header class="hl"><p class="kicker">${escHtml(kicker)}</p><${t} class="stmt">${statement}</${t}></header>`;
}

/* The chapter's headline (kicker and statement), lede, a quiet note (plain text, optional), key and wall. The page is
   built once per chapter, so the same wall moves between steps; later calls only change the words. head (the statement)
   and lede are markup (callers escape any text they put in); kicker is plain text. Returns the wall. */
function chapterPage(ctx, id, words) {
  const page = ctx.page;
  if (page.dataset.ch !== id || !page.querySelector('svg.wall')) {
    page.dataset.ch = id;
    page.innerHTML = headline('', '') + '<p class="lede"></p><p class="note"></p><div class="key"></div><div class="wallbox"><svg class="wall" role="img"></svg></div>';
  }
  page.querySelector('.hl .kicker').textContent = words.kicker || '';
  page.querySelector('.hl .stmt').innerHTML = words.head;
  page.querySelector('.lede').innerHTML = words.lede;
  page.querySelector('.note').textContent = words.note || '';
  page.querySelector('.key').innerHTML = (words.key || []).map(k =>
    `<span><b style="background:${k.color}"></b>${escHtml(k.label)}</span>`).join('');
  const svg = page.querySelector('svg.wall');
  svg.setAttribute('aria-label', words.wallLabel || '');
  return svg;
}

/* "December 2026" from "2026-12-20". */
function monthYear(iso) {
  const m = /^(\d{4})-(\d{2})/.exec(iso || '');
  return m ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m[2] - 1] + ' ' + m[1] : '';
}

/* The onyx figures panel: 2–4 big figures, each { n, label, gold }, and a source line. note goes before the shared
   history source. */
var printPanel = null;   // while the print pages are built (buildPrint), the panel figures go here instead
function renderPanel(figs, note) {
  const panel = printPanel || (typeof document !== 'undefined' && document.getElementById('panel'));
  if (!panel) return;
  const checked = monthYear(HISTORY.checked);
  panel.innerHTML = figs.map(f =>
    `<div class="fig"><div class="n${f.gold ? ' g' : ''}">${escHtml(f.n)}</div><p>${escHtml(f.label)}</p></div>`).join('') +
    `<p class="src">${note ? escHtml(note) + ' ' : ''}${escHtml(HISTORY.source)}. Returns before taxes and fees.${checked ? ' Checked ' + checked + '.' : ''}</p>`;
  fitFigs(panel);
}

/* A big figure never runs past the panel: one that would is set just small enough to fit, and figures that fit keep
   their full size. Run again when the window or the fonts change. */
function fitFigs(panel) {
  if (!panel || typeof getComputedStyle === 'undefined') return;
  for (const n of panel.querySelectorAll('.fig .n')) {
    n.style.fontSize = '';
    const w = n.clientWidth, s = n.scrollWidth;
    if (w > 0 && s > w + 0.5) n.style.fontSize = (parseFloat(getComputedStyle(n).fontSize) * w / s * 0.98).toFixed(2) + 'px';
  }
}
if (typeof window !== 'undefined') {
  let fitT = 0;
  window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => fitFigs(document.getElementById('panel')), 60); });
  if (document.fonts) document.fonts.ready.then(() => fitFigs(document.getElementById('panel')));
}

/* ---------- Shared by the layered chapters (2, 3, 4 and 8) ---------- */

/* One meaning per color: the more certain the layer, the deeper the gold. State tax is black on the page. */
const LAYER_INK = { ss: '#6b4c17', floor: '#8a6626', reserve: '#9a8f78', portfolio: '#b98f42', gifts: '#ddc89c', tax: '#171717', faded: '#c9c3b6' };

/* Today's dollars per dollar at the start of startYear: the inflation from then to the end of the last year of history,
   so an ending balance in a run that reaches the last year is already in today's dollars. */
function todayFactor(startYear) {
  const H = HISTORY, last = H.years[H.years.length - 1];
  let f = 1;
  for (let y = Math.max(H.years[0], startYear); y <= last; y++) f *= 1 + H.cpi[H.years.indexOf(y)];
  return f;
}

/* A row of controls under a chapter's key (buttons, sliders), built once per chapter page. bind(el) wires it the first time. */
function chapterControls(page, html, bind) {
  let el = page.querySelector('.ctrls');
  if (!el) {
    el = document.createElement('div');
    el.className = 'ctrls';
    el.innerHTML = html;
    page.querySelector('.key').after(el);
    bind(el);
  }
  return el;
}

/* Buttons in a group show which one is picked (aria-pressed); the picked one is onyx. */
function pressOnly(group, value) {
  group.querySelectorAll('button[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === value)));
}

/* Redraws a chapter at the step it is on, after one of its controls changed. */
function redrawChapter(id) {
  const s = typeof Present !== 'undefined' && Present.stepper;
  if (!s || s.chapter.id !== id) return Promise.resolve();
  return Promise.resolve(s.redraw()).catch(e => setTimeout(() => { throw e; }));
}

/* ---------- Chapters and tabs ---------- */

/* Chapter scripts register here: CHAPTERS[id] = { id, title, steps, render } (the shape js/present.js steps through). */
var CHAPTERS = {};
var CHAPTER_ORDER = ['shift', 'postures', 'answers', 'living', 'paycheck', 'cushion', 'shelf', 'mix'];
var currentChapter = null;

/* A drawing that fails still shows up as an error on the page, not as a silent rejected promise. */
function runDrawing(p) { return Promise.resolve(p).catch(e => setTimeout(() => { throw e; })); }

/* The page shows a chapter ('chapter'), the opening ('start') or "Where the numbers come from" ('sources'); the last two
   are light edge to edge, with no figures panel. tab is the tab marked as the one in view. */
function setView(view, tab) {
  document.body.dataset.view = view;
  document.querySelectorAll('#tabs button').forEach(b => {
    const on = b.dataset.ch === tab;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
}

/* A chapter's name, as its tab shows it. */
function chapterName(id) {
  const tab = typeof document !== 'undefined' && document.querySelector(`#tabs button[data-ch="${id}"]`);
  return tab ? tab.textContent.trim() : (CHAPTERS[id] ? CHAPTERS[id].title : id);
}

/* Puts a chapter on the page in its full view. A tab whose chapter is not built yet shows a quiet placeholder. */
function showChapter(id) {
  if (CHAPTER_ORDER.indexOf(id) < 0) id = CHAPTER_ORDER[0];
  currentChapter = id;
  setView('chapter', id);
  const ch = CHAPTERS[id];
  if (ch) return Present.show(ch);
  Present.clear();
  const page = document.getElementById('page');
  page.dataset.ch = id;
  page.innerHTML = `${headline(chapterName(id), 'On its way.')}<p class="lede soon">This chapter is on its way.</p>`;
  document.getElementById('panel').innerHTML = '';
  return Promise.resolve();
}

/* Present, past the end of a chapter: dir +1 opens the next chapter at step 1, -1 the previous one at its last step,
   presenting either way. At the first and last chapters (or beside a chapter not built yet) nothing happens. Called by
   js/present.js with the stepper that hit its end; a stepper that is no longer the page's is ignored. */
function crossChapter(from, dir) {
  const to = CHAPTER_ORDER[CHAPTER_ORDER.indexOf(from.chapter.id) + dir];
  if (from !== Present.stepper || !to || !CHAPTERS[to] || CHAPTER_ORDER.indexOf(from.chapter.id) < 0) return Promise.resolve(false);
  currentChapter = to;
  setView('chapter', to);
  return Present.show(CHAPTERS[to], dir > 0 ? 'first' : 'last').then(() => true);
}

/* ---------- The opening ---------- */

/* The seal, the title, one line, Begin and the eight chapter names. In print the names are a plain list. */
function openingHtml(forPrint) {
  const names = CHAPTER_ORDER.map((id, k) => {
    const inner = `<span class="num">${k + 1}</span>${escHtml(chapterName(id))}`;
    return forPrint ? `<li>${inner}</li>` : `<li><button type="button" data-ch="${id}">${inner}</button></li>`;
  }).join('');
  const toc = `<ol class="toc" aria-label="Chapters">${names}</ol>`;
  return `<div class="opening${forPrint ? '' : ' has-art'}"><div class="optext">${!forPrint ? '' : '<svg class="bigseal" viewBox="-52 -52 104 104" aria-hidden="true"></svg>'}
    ${headline('Eight chapters', 'From Saving to Spending')}
    <p class="lede">The same paycheck, from the same savings, can meet very different markets, depending on the years it is paid in. The paycheck wall comes next: one column for each year, followed through all eight chapters.</p>
    ${forPrint ? '' : '<button type="button" class="begin">Begin</button>'}
    ${toc}</div>${forPrint ? '' : '<figure class="opart"><div class="opcanvas"><canvas aria-hidden="true"></canvas></div><figcaption></figcaption></figure>'}</div>`;
}

function showOpening() {
  currentChapter = 'start';
  Present.clear();
  setView('start', 'start');
  const page = document.getElementById('page');
  page.dataset.ch = 'start';
  page.innerHTML = openingHtml(false);
  startOpeningArt(page.querySelector('.opart'));
  document.getElementById('panel').innerHTML = '';
  page.querySelector('.begin').addEventListener('click', () => runDrawing(showChapter(CHAPTER_ORDER[0])));
  page.querySelectorAll('.toc button').forEach(b => b.addEventListener('click', () => runDrawing(showChapter(b.dataset.ch))));
  return Promise.resolve();
}

/* Any view by name: 'start', 'sources' (js/sources.js) or a chapter id. */
function showView(id) {
  if (id === 'start') return showOpening();
  if (id === 'sources' && typeof showSources === 'function') return showSources();
  return showChapter(id);
}

/* ---------- Print: the opening, every chapter in its full view and the sources, one per page ---------- */

/* Builds the print pages into #print (hidden on screen; css/print.css shows only it in print). Each chapter is drawn
   at its last step into a page of fixed size, from the household and settings in use, so the result is the same every
   time. A first drawing of a wall is immediate, so nothing moves. Called just before printing. */
function buildPrint() {
  let box = document.getElementById('print');
  if (!box) {
    box = document.createElement('div');
    box.id = 'print'; box.inert = true; box.setAttribute('aria-hidden', 'true');
    document.body.appendChild(box);
  }
  const foot = `<p class="sfoot">${escHtml(document.querySelector('.foot').textContent.trim())}</p>`;
  const sheet = (kind, html) => `<section class="sheet" data-sheet="${kind}">${html}${foot}</section>`;
  box.innerHTML = sheet('opening', openingHtml(true)) +
    CHAPTER_ORDER.map(id => sheet(id, '<div class="ppage"></div><aside class="ppanel"></aside>')).join('') +
    sheet('sources', typeof sourcesHtml === 'function' ? sourcesHtml() : '');
  drawSeal(box.querySelector('.bigseal'));
  // Drawing a chapter at its last step resets the settings it keeps for the screen (the Living sliders, the chosen mix);
  // they are put back afterwards, so printing changes nothing on screen.
  const kept = [typeof liv !== 'undefined' ? liv : null, typeof mixPick !== 'undefined' ? mixPick : null]
    .filter(Boolean).map(o => [o, Object.assign({}, o)]);
  CHAPTER_ORDER.forEach(id => {
    const ch = CHAPTERS[id], sec = box.querySelector(`[data-sheet="${id}"]`), page = sec.querySelector('.ppage');
    if (!ch) { page.innerHTML = headline(chapterName(id), 'On its way.'); return; }
    printPanel = sec.querySelector('.ppanel');
    try { runDrawing(ch.render({ page, panel: printPanel }, ch.steps[ch.steps.length - 1].state)); }
    catch (e) { setTimeout(() => { throw e; }); }
    finally { printPanel = null; }
  });
  kept.forEach(([o, copy]) => Object.assign(o, copy));
  // Each wall keeps the drawing made for its page box and scales with it, rather than being redrawn (js/wall.js).
  box.querySelectorAll('svg.wall').forEach(svg => {
    const r = svg.getBoundingClientRect();
    if (r.width && r.height) svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
    if (typeof wallSizes !== 'undefined' && wallSizes) wallSizes.unobserve(svg);
  });
}

// Only on the storybook itself (its tabs name the chapters); a test page that shows its own chapter is left alone.
if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
  if (!document.querySelector(`#tabs button[data-ch="${CHAPTER_ORDER[0]}"]`)) return;
  // The footer's year is today's; the year written in index.html stays if this never runs.
  const foot = document.querySelector('.foot');
  if (foot) foot.textContent = foot.textContent.replace(/\d{4}\s*$/, String(new Date().getFullYear()));
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => runDrawing(showView(b.dataset.ch))));
  // The seal, the wordmark and the tool name return to this tool's opening, as the Start tab does; the household, the
  // sliders and the shelf sort stay as they are. A drawer still open (a keyboard press does not close it) is closed.
  const home = document.getElementById('home');
  if (home) home.addEventListener('click', e => {
    e.preventDefault();
    if (typeof closeDrawer === 'function') closeDrawer();
    const hb = document.getElementById('household');
    if (hb && hb.getAttribute('aria-expanded') === 'true') hb.click();
    runDrawing(showOpening().then(() => { window.scrollTo(0, 0); document.getElementById('page').scrollTop = 0; }));
  });
  const src = document.getElementById('srclink');
  if (src) src.addEventListener('click', () => runDrawing(showView('sources')));
  // A household change redraws the chapter on the page at the step it is on.
  onHH(() => { if (opartRefresh) opartRefresh(); });
  onHH(() => { const s = Present.stepper; if (s && CHAPTERS[currentChapter] === s.chapter) runDrawing(s.go(s.step)); });

  const away = () => currentChapter === 'start' || currentChapter === 'sources';
  const presentFromStart = () => runDrawing(showChapter(CHAPTER_ORDER[0]).then(() => Present.stepper && Present.stepper.enter()));
  // Present from the opening or the sources page starts at chapter 1, step 1. (js/present.js ignores the button there.)
  document.getElementById('present').addEventListener('click', () => { if (away()) presentFromStart(); });
  // On the opening, → / Space / Page Down do what Present does: chapter 1, step 1, presenting. ←, F and Esc do nothing there.
  document.addEventListener('keydown', e => {
    const t = e.target, k = e.key;
    if (currentChapter !== 'start' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || (t.closest && t.closest('[role="dialog"]')))) return;
    if (k === ' ' && t && t.tagName === 'BUTTON') return;     // Space presses the focused button
    if (k !== 'ArrowRight' && k !== ' ' && k !== 'PageDown') return;
    e.preventDefault();
    presentFromStart();
  });

  // Print pages are built just before printing (and when print media is switched on, as a print preview does).
  let printed = false;
  const print = () => { if (!printed) { printed = true; buildPrint(); } };
  window.addEventListener('beforeprint', print);
  window.addEventListener('afterprint', () => { printed = false; });
  const pm = matchMedia('print');
  pm.addEventListener('change', () => { if (pm.matches) print(); else printed = false; });

  runDrawing(showOpening());
  // Newer yearly figures, if the published files can be reached; the built-in copy stays in use otherwise.
  if (typeof pull === 'function') pull().then(r => {
    figStatus = r;
    if (currentChapter === 'sources') showSources();
    // Figures that arrive after a chapter is drawn redraw it at the step it is on.
    const s = Present.stepper;
    if (r && r.used !== 'built-in' && s && CHAPTERS[currentChapter] === s.chapter) runDrawing(s.go(s.step));
  });
});
