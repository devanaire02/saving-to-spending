// Rates for the annuity chapters. Decimals; "checked" is the date of the Treasury figures.
var RATES = {
  checked: "2026-12-18",
  payout: { single65: 0.0780, joint65: 0.0692 },
  tsy10: 0.0498,
  tips10: 0.0284,
  sources: {
    payout: "single65: average male, age 65, single life only, $650 a month per $100,000, ImmediateAnnuities.com \"Annuity Payout Rates: Current Tables by Age\", rates surveyed 2026-12-09, https://www.immediateannuities.com/annuity-rates/by-age.html. joint65: average of 8 A-rated carriers, couple both 65, joint life 100% to survivor, 5-year period certain, $577 a month per $100,000, LifeAnnuities.us SPIA Payout Index, \"Immediate Annuity Rates at 65\", as of 2026-12-15, https://lifeannuities.us/rates/age-65/ (CC BY 4.0)",
    tsy10: "U.S. Treasury daily par yield curve, 10-year, 2026-12-18: https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve",
    tips10: "U.S. Treasury daily real yield curve, 10-year, 2026-12-18: https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_real_yield_curve"
  }
};
