// Annuity math: survival, the return a portfolio needs to match a payout, and the payout split.
// Needs MORTALITY (data/mortality.js). Plain globals, no modules.

function mortalityQ(age, sex) {
  if (age > 110) return 1;
  var q = MORTALITY[sex] && MORTALITY[sex][age];
  if (q === undefined) throw new RangeError('No mortality rate for age ' + age + ' (' + sex + ')');
  return q;
}

// Chance a person of `age` is alive at `toAge`.
function survival(age, toAge, sex) {
  var p = 1;
  for (var a = age; a < toAge; a++) p *= 1 - mortalityQ(a, sex);
  return p;
}

// Chance at least one of a couple is alive at `toAge`. ages[0] is the man, ages[1] the woman.
// Both are measured over the same number of years, toAge - ages[0].
function jointSurvival(ages, toAge) {
  var years = toAge - ages[0], pM = survival(ages[0], ages[0] + years, 'male');
  if (ages.length < 2) return pM;
  return 1 - (1 - pM) * (1 - survival(ages[1], ages[1] + years, 'female'));
}

// Yearly return a portfolio needs to pay `payoutRate` (share of the starting amount, paid at the
// start of each year) from `age` to `toAge` and end at $0. toAge - age may be fractional: the
// last payment is weighted by the fractional part.
function hurdle(payoutRate, age, toAge) {
  var n = toAge - age, whole = Math.ceil(n - 1e-12), lastW = n - (whole - 1);
  if (!(n > 0)) return 0;
  function pv(r) {
    var s = 0, d = 1 / (1 + r);
    for (var t = 0; t < whole; t++) s += (t === whole - 1 ? lastW : 1) * Math.pow(d, t);
    return payoutRate * s;
  }
  var lo = -0.5, hi = 1;
  if (pv(lo) < 1) return lo;
  if (pv(hi) > 1) return hi;
  for (var i = 0; i < 200; i++) {
    var mid = (lo + hi) / 2;
    if (pv(mid) > 1) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// Curtate life expectancy: expected whole years lived after `age`.
function lifeExpectancy(age, sex) {
  var e = 0, p = 1;
  for (var a = age; a <= 110; a++) { p *= 1 - mortalityQ(a, sex); e += p; }
  return e;
}

// Curtate joint last-survivor life expectancy: expected whole years until the second death,
// the sum over t >= 1 of the chance at least one is alive t years on. ages[0] is the man,
// ages[1] the woman (one age: a man, the same as lifeExpectancy).
function jointLifeExpectancy(ages) {
  var e = 0, last = 111 - Math.min.apply(null, ages);
  for (var t = 1; t <= last; t++) e += jointSurvival(ages, ages[0] + t);
  return e;
}

// Splits a payout rate by amortization. payment is the level payment that hands $1 back with
// interest at `rate` over `le` years; interest = rate, principal = payment - rate (your own money
// back), credit = payout - payment (the pooling, or mortality credit). credit is not clamped: it
// is negative when the payout is less than that payment. The three add up to payoutRate.
function payoutSplit(payoutRate, rate, le) {
  var payment = rate === 0 ? 1 / le : rate / (1 - Math.pow(1 + rate, -le));
  var principal = payment - rate;
  return { interest: rate, principal: principal, credit: payoutRate - (rate + principal), payment: payment };
}
