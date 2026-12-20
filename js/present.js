/* Present mode: the presenter steps through a chapter at his own pace. No timers.
   → / Space / Page Down forward, ← / Page Up back, F the full view (last step), Esc leaves Present.
   Outside Present, on a chapter, → / Space / Page Down enter Present at step 1 (so a clicker alone never gets stuck);
   ← / Page Up do nothing. Inside Present the clicker moves on: at a chapter's last step forward opens the next chapter
   (js/app.js crossChapter) at step 1, and at step 1 back opens the previous one at its last step. The first chapter's
   step 1 and the last chapter's last step are the ends: nothing happens there.
   The footer's Back / Next buttons and the header's Present / Full view buttons do the same.

   Stepper(chapter, ctx), chapter = { id, title, steps: [{ label?, caption, state }], render(ctx, state) → Promise }.
   A step is busy from its start until render's promise resolves (the wall has settled). Input while busy is dropped,
   not queued, and steps never go below 1 or past the last. Outside Present a chapter shows its full view.

   Present.show(chapter) puts a chapter on the page in its full view and makes it the one Present steps through. */

function Stepper(chapter, ctx) {
  const count = chapter.steps.length, dropped = () => Promise.resolve(false);
  // Past either end of the chapter: the page moves to the neighbouring chapter, if there is one.
  const edge = (s, dir) => typeof crossChapter === 'function' ? crossChapter(s, dir) : dropped();
  let token = 0, queued = false;
  const s = {
    chapter, count, step: count, presenting: false, busy: false,
    go(n) {
      const mine = ++token;
      s.busy = true; s.step = Math.min(count, Math.max(1, n)); presentUi(s);
      const settle = () => {
        if (mine !== token) return;
        s.busy = false; presentUi(s);
        // A redraw asked for while the step was moving runs once it has settled, unless another chapter has taken
        // the page since (a fast tab switch).
        if (queued) { queued = false; if (s === Present.stepper) Promise.resolve().then(() => s.go(s.step)).catch(e => setTimeout(() => { throw e; })); }
      };
      let drawn;
      try { drawn = Promise.resolve(chapter.render(ctx, chapter.steps[s.step - 1].state)); } catch (e) { settle(); throw e; }
      return drawn.then(() => { settle(); return true; }, e => { settle(); throw e; });
    },
    enter() { if (s.busy) return dropped(); s.presenting = true; return s.go(1); },
    next() {
      if (!s.presenting) return s.enter();
      if (s.busy) return dropped();
      return s.step >= count ? edge(s, 1) : s.go(s.step + 1);
    },
    back() {
      if (!s.presenting || s.busy) return dropped();
      return s.step <= 1 ? edge(s, -1) : s.go(s.step - 1);
    },
    // Draws the current step again (a control changed). While a step is moving, it waits for it to settle.
    redraw() { if (s.busy) { queued = true; return dropped(); } return s.go(s.step); },
    full() { return !s.presenting || s.busy || s.step === count ? dropped() : s.go(count); },
    // Leaving always works, even mid-step: the wall moves on to the full view from wherever it is.
    exit() { if (!s.presenting) return dropped(); s.presenting = false; return s.go(count); }
  };
  return s;
}

/* The rail (one segment per step: past ones done, the current one on), the caption, and the page's Present state. */
function presentUi(s) {
  if (typeof document === 'undefined' || s !== Present.stepper) return;
  const bar = document.getElementById('bar'), rail = bar && bar.querySelector('.rail');
  document.body.classList.toggle('presenting', s.presenting);
  const btn = document.getElementById('present');
  if (btn) btn.setAttribute('aria-pressed', String(s.presenting));
  if (!rail) return;
  let cap = document.getElementById('caption');
  if (!cap) { cap = document.createElement('p'); cap.id = 'caption'; cap.className = 'cap'; cap.setAttribute('aria-live', 'polite'); bar.prepend(cap); }
  if (!s.presenting) { rail.textContent = ''; cap.textContent = ''; return; }
  if (rail.childElementCount !== s.count || rail.dataset.ch !== s.chapter.id) {
    rail.dataset.ch = s.chapter.id;
    rail.innerHTML = s.chapter.steps.map((st, k) => `<span>${escHtml(st.label || k + 1)}</span>`).join('');   // escHtml: js/app.js
  }
  [...rail.children].forEach((e, k) => { e.classList.toggle('done', k < s.step - 1); e.classList.toggle('on', k === s.step - 1); });
  cap.textContent = s.chapter.steps[s.step - 1].caption || '';
}

const Present = {
  stepper: null,
  // at: omitted = the full view; 'first' / 'last' = presenting, at step 1 / the last step (moving between chapters).
  show(chapter, at) {
    const ctx = { page: document.getElementById('page'), panel: document.getElementById('panel') };
    const s = this.stepper = Stepper(chapter, ctx);
    if (!at) return s.go(s.count);
    s.presenting = true;
    return s.go(at === 'last' ? s.count : 1);
  },
  // No chapter to step through (a tab whose chapter is not built yet): leave Present and clear the rail and caption.
  clear() {
    const s = this.stepper;
    if (s) { s.presenting = false; presentUi(s); }
    this.stepper = null;
  }
};

if (typeof document !== 'undefined') {
  // A drawing that fails still shows up as an error on the page, not as a silent rejected promise.
  const run = p => Promise.resolve(p).catch(e => setTimeout(() => { throw e; }));
  const on = (id, f) => { const e = document.getElementById(id); if (e) e.addEventListener('click', () => Present.stepper && run(f(Present.stepper))); };
  on('present', s => s.presenting ? null : s.enter());   // already presenting: nothing
  on('full', s => s.full());
  on('back', s => s.back());
  on('next', s => s.next());
  document.addEventListener('keydown', e => {
    const s = Present.stepper, t = e.target;
    if (!s || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    // Inside a drawer (the household, a strategy) the keys belong to the drawer; its own Esc closes it.
    if (t && t.closest && t.closest('[role="dialog"]')) return;
    // A slider keeps its arrow and Home/End keys; a clicker's Page Down / Page Up, Space and Esc still work.
    const slider = t && t.tagName === 'INPUT' && t.type === 'range' && (k === 'PageDown' || k === 'PageUp' || k === ' ' || k === 'Escape');
    if (!slider && t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (!s.presenting) {
      if (k !== 'ArrowRight' && k !== ' ' && k !== 'PageDown') return;
      if (k === ' ' && t && t.tagName === 'BUTTON') return;   // Space presses the focused button
      e.preventDefault();
      run(s.enter());
      return;
    }
    const act =
      k === 'ArrowRight' || k === ' ' || k === 'PageDown' ? s.next :
      k === 'ArrowLeft' || k === 'PageUp' ? s.back :
      (k === 'f' || k === 'F') && !e.shiftKey ? s.full :
      k === 'Escape' ? s.exit : null;
    if (!act) return;
    e.preventDefault();          // also keeps Space from pressing a focused button a second time
    run(act());
  });
}
