/* Chapter 8, "Your mix": the three postures (js/ch-postures.js), each with what matters most. "leave" runs the posture as
   set; "use" raises the paycheck by settings.payScale and adds settings.gifts each year (start-year dollars, raised with
   inflation) to family. trade is the one sentence the page shows about what the mix gives up for what it gets. It makes no comparison with
   the other mixes: js/ch-mix.js adds those, computed from the six runs, only when they hold. */
var MIXES = [
  { id: 'income-leave', posture: 'income', priority: 'leave', settings: { payScale: 1, gifts: 0 },
    trade: 'A paycheck for life from half the money, with the invested half left to grow; the annuity half ends with the paycheck, so only the invested half can be left to heirs.' },
  { id: 'income-use', posture: 'income', priority: 'use', settings: { payScale: 1.15, gifts: 20000 },
    trade: 'More to spend and give while you are here, with all of the extra paid from the invested half.' },
  { id: 'between-leave', posture: 'between', priority: 'leave', settings: { payScale: 1, gifts: 0 },
    trade: 'A steady paycheck from a balanced mix, with what is left depending on the markets along the way.' },
  { id: 'between-use', posture: 'between', priority: 'use', settings: { payScale: 1.15, gifts: 20000 },
    trade: 'More to spend and give now from the same balanced mix, so less stays invested to grow.' },
  { id: 'growth-leave', posture: 'growth', priority: 'leave', settings: { payScale: 1, gifts: 0 },
    trade: 'A paycheck that rises and falls with markets, because it is always a share of what is there.' },
  { id: 'growth-use', posture: 'growth', priority: 'use', settings: { payScale: 1.15, gifts: 20000 },
    trade: 'A bigger share of each year’s balance plus gifts now; the paycheck still swings, and less stays invested.' }
];
