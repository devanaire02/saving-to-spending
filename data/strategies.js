/* Chapter 7, the strategy shelf: one entry per strategy in docs/PROPOSAL.md's sorted list, in that order.
   meters (1 low, 2 middle, 3 high): income = paycheck each dollar buys; growth = room to grow; liquidity = how easily the
   money can be reached; certainty = how sure the paycheck is; legacy = what can be left; complexity = moving parts to
   understand; cost = fees and costs. flags: 'contested' (views differ) or 'costly' (costs run high), each with a reason in
   flagWhy. why is the short reason for the ratings, for the review table (tools/ratings-table.py). drawer.math is plain
   text, paragraphs split by a blank line; {tokens} are filled in by js/drawers.js from RATES and the postures.
   drawer.live 'spia' adds the live annuity figures; drawer.rmd adds the SECURE 2.0 §204 note.
   The array between the JSON markers is strict JSON so the Python tool can read it. Ratings drafted from the sources in each drawer. */

/* Tiny walls: the shape of the paycheck, illustrative patterns, not history. 12 columns each. */
var STRATEGY_SHAPES = {
  steady:   [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  stepped:  [0.45, 0.45, 0.45, 0.45, 0.45, 1, 1, 1, 1, 1, 1, 1],
  swinging: [1, 0.8, 1.1, 1.25, 0.9, 0.7, 1.05, 1.2, 1, 0.85, 1.15, 1.3],
  ending:   [1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0]
};

var STRATEGIES = /*JSON*/[
  {
    "id": "ss-delay", "group": "certainty", "name": "Social Security timing", "shape": "stepped",
    "tradeoff": "Waiting to claim, up to 70, raises a check that is paid for life and adjusted for inflation; the paycheck in the waiting years comes from savings.",
    "meters": { "income": 3, "growth": 1, "liquidity": 1, "certainty": 3, "legacy": 1, "complexity": 1, "cost": 1 },
    "flags": [], "flagWhy": {},
    "why": "Each year of delay past full retirement age adds 8% to a lifetime, inflation-adjusted check (born 1943 or later), up to 70. Nothing to sell or leave to heirs; no fees.",
    "drawer": {
      "math": "For anyone born in 1943 or later, each year of waiting past full retirement age adds 8% to the check, until age 70. Waiting from 67 to 70 makes the check 24% bigger, for life, and it keeps its yearly cost-of-living adjustments.\n\nThe price is the checks given up while waiting: those years are paid from savings instead. Seen that way, waiting buys more inflation-adjusted lifetime income from Social Security, paid for with the checks not taken. The longer the life, the better that purchase looks; a short life makes it look worse.",
      "sources": [
        { "title": "SSA: Early or Late Retirement", "url": "https://www.ssa.gov/oact/quickcalc/early_late.html", "checked": "2026-12-20" },
        { "title": "SSA Annual Statistical Supplement, 2025: Computing a Retired-Worker Benefit", "url": "https://www.ssa.gov/policy/docs/statcomps/supplement/2025/apnc.html", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "tsy-ladder", "group": "certainty", "name": "Treasury or CD ladder", "shape": "ending",
    "tradeoff": "Bonds or CDs that come due one after another pay a known amount each year; when the last rung is spent, the ladder is done.",
    "meters": { "income": 2, "growth": 1, "liquidity": 2, "certainty": 3, "legacy": 2, "complexity": 1, "cost": 1 },
    "flags": [], "flagWhy": {},
    "why": "Amounts known in dollars, not adjusted for inflation. Treasuries can be sold before they come due at market prices; CDs carry early-withdrawal penalties. Rungs not yet spent pass to heirs.",
    "drawer": {
      "math": "Buy a Treasury or a CD that comes due in each year you plan to spend. Each rung pays interest along the way and its face value when it comes due, so the paycheck for those years is set the day the ladder is built. Today's 10-year Treasury yield is {tsy10} ({ratesChecked}).\n\nThe trade: the amounts are fixed in dollars, so inflation shrinks what they buy over a long retirement, and a ladder that spends its rungs ends with the last one.",
      "sources": [
        { "title": "TreasuryDirect: Treasury Notes", "url": "https://www.treasurydirect.gov/marketable-securities/treasury-notes/", "checked": "2026-12-20" },
        { "title": "SEC Investor.gov: Certificates of Deposit (CDs)", "url": "https://www.investor.gov/introduction-investing/investing-basics/investment-products/certificates-deposit-cds", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "tips-ladder", "group": "certainty", "name": "TIPS ladder", "shape": "ending",
    "tradeoff": "Treasury bonds whose principal rises with inflation, laddered to come due year by year: an inflation-linked floor with no insurer.",
    "meters": { "income": 2, "growth": 1, "liquidity": 2, "certainty": 3, "legacy": 2, "complexity": 2, "cost": 1 },
    "flags": [], "flagWhy": {},
    "why": "Principal adjusted with CPI and backed by the U.S. government; can be sold before maturity at market prices; spending the rungs ends the ladder; more steps to build than a plain ladder.",
    "drawer": {
      "math": "A TIPS principal goes up with inflation (CPI) and interest is paid every six months on the adjusted principal. At maturity you get the adjusted principal or the original, whichever is greater. A ladder with a rung coming due each year turns that into a paycheck that keeps its buying power.\n\nToday's 10-year TIPS yield is {tips10} above inflation ({ratesChecked}); the chapter More than one answer builds its floor from it. The trade: when the last rung is spent the paycheck ends, and prices move with real interest rates if a rung is sold early.",
      "sources": [
        { "title": "TreasuryDirect: TIPS", "url": "https://www.treasurydirect.gov/marketable-securities/tips/", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "spia", "group": "certainty", "name": "Income annuity now", "shape": "steady",
    "tradeoff": "A lump sum buys a paycheck for life from an insurer; the money is no longer yours to reach or to leave.",
    "meters": { "income": 3, "growth": 1, "liquidity": 1, "certainty": 3, "legacy": 1, "complexity": 1, "cost": 2 },
    "flags": [], "flagWhy": {},
    "why": "Highest paycheck per dollar because it pays back principal plus mortality credits; guaranteed by the insurer's claims-paying ability, not the FDIC; no access once bought; costs are built into the payout rate.",
    "drawer": {
      "math": "Paid for life, an income annuity pools the risk of living long: money from those who die earlier helps pay those who live longer. Each payment is part interest, part your own money handed back, and part that pooling, the mortality credit. The pooling is what keeps the payments coming however long you live. The guarantee is only as strong as the insurer paying it.",
      "live": "spia", "rmd": true,
      "sources": [
        { "title": "SEC Investor.gov: Annuities", "url": "https://www.investor.gov/introduction-investing/investing-basics/investment-products/insurance-products/annuities", "checked": "2026-12-20" },
        { "title": "FINRA: Annuities", "url": "https://www.finra.org/investors/investing/investment-products/annuities", "checked": "2026-12-20" },
        { "title": "IRS final RMD regulations, T.D. 10001 (Federal Register, July 19, 2024)", "url": "https://www.govinfo.gov/content/pkg/FR-2024-07-19/html/2024-14542.htm", "checked": "2026-12-20" },
        { "title": "IRS Announcement 2026-7: applicability date for future final RMD regulations", "url": "https://www.irs.gov/pub/irs-drop/a-26-07.pdf", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "dia-qlac", "group": "certainty", "name": "Deferred income annuity / QLAC", "shape": "stepped",
    "tradeoff": "Pay now for a paycheck that starts years later, at 80 or 85: insurance against a long life. Inside an IRA (a QLAC), it can put off part of the required withdrawals.",
    "meters": { "income": 3, "growth": 1, "liquidity": 1, "certainty": 3, "legacy": 1, "complexity": 2, "cost": 2 },
    "flags": [], "flagWhy": {},
    "why": "Large paycheck per dollar because payments start late and fewer buyers collect; nothing paid in the early years; QLAC rules add an IRS dollar limit and timing rules.",
    "drawer": {
      "math": "A deferred income annuity is bought today and starts paying at a set later age. Because the insurer holds the money longer and fewer buyers reach the start age, each dollar buys a much bigger paycheck than an annuity that starts at 65.\n\nBought inside an IRA as a qualifying longevity annuity contract (QLAC), the premium, up to an IRS dollar limit that is adjusted for inflation ({qlac} in {qlacYear}), is left out of the balance used for required minimum distributions until payments begin (SECURE 2.0 removed the old 25% cap). The trade: little or nothing comes back if death comes before the start age, unless a return-of-premium feature is added, which lowers the paycheck.",
      "rmd": true,
      "sources": [
        { "title": "FINRA: Annuities", "url": "https://www.finra.org/investors/investing/investment-products/annuities", "checked": "2026-12-20" },
        { "title": "IRS final RMD regulations, T.D. 10001 (Federal Register, July 19, 2024)", "url": "https://www.govinfo.gov/content/pkg/FR-2024-07-19/html/2024-14542.htm", "checked": "2026-12-20" },
        { "title": "IRS Announcement 2026-7: applicability date for future final RMD regulations", "url": "https://www.irs.gov/pub/irs-drop/a-26-07.pdf", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "period-certain", "group": "certainty", "name": "Period-certain annuity", "shape": "ending",
    "tradeoff": "A paycheck for a set number of years, such as a bridge until Social Security starts at 70; it ends on schedule.",
    "meters": { "income": 2, "growth": 1, "liquidity": 1, "certainty": 3, "legacy": 2, "complexity": 1, "cost": 2 },
    "flags": [], "flagWhy": {},
    "why": "Pays principal plus interest over a fixed term with no mortality credit; payments left go to a beneficiary; locked once bought.",
    "drawer": {
      "math": "It pays a fixed amount for a set term, for example five years from 65 to 70, whether or not you live to the end; payments left go to a beneficiary. With no pooling of lifetimes, it works much like a bond ladder held by an insurer.\n\nIts use on this shelf: paying the bridge years while Social Security grows to its age-70 amount. The trade: it is locked in once bought, and it carries the insurer's credit risk rather than the government's.",
      "sources": [
        { "title": "FINRA: Annuities", "url": "https://www.finra.org/investors/investing/investment-products/annuities", "checked": "2026-12-20" },
        { "title": "SSA: Early or Late Retirement", "url": "https://www.ssa.gov/oact/quickcalc/early_late.html", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "myga", "group": "certainty", "name": "Multi-year guaranteed annuity (MYGA)", "shape": "steady",
    "tradeoff": "A fixed rate for a set number of years, much like a CD, with taxes put off until withdrawal; surrender charges apply if it is cashed in early.",
    "meters": { "income": 2, "growth": 1, "liquidity": 1, "certainty": 3, "legacy": 3, "complexity": 2, "cost": 2 },
    "flags": [], "flagWhy": {},
    "why": "Rate guaranteed by the insurer for the term; principal passes to a beneficiary; surrender charges and the 10% tax penalty before 59½ limit access.",
    "drawer": {
      "math": "The insurer guarantees the interest rate for the term. Interest builds tax-deferred until it is withdrawn, and withdrawals before 59½ may also carry a 10% tax penalty. Taking out more than any free amount during the surrender period costs a surrender charge.\n\nThe trade: a set rate and tax deferral, in exchange for money that is hard to reach during the term and a guarantee backed by the insurer, not the FDIC.",
      "sources": [
        { "title": "FINRA: Annuities", "url": "https://www.finra.org/investors/investing/investment-products/annuities", "checked": "2026-12-20" },
        { "title": "SEC Investor.gov: Annuities", "url": "https://www.investor.gov/introduction-investing/investing-basics/investment-products/insurance-products/annuities", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "cash-reserve", "group": "steadiness", "name": "Cash reserve sized on purpose", "shape": "steady",
    "tradeoff": "One to two years of the paycheck in T-bills, spent after a fall and refilled after a rise; it buys calm at the cost of growth.",
    "meters": { "income": 1, "growth": 1, "liquidity": 3, "certainty": 2, "legacy": 2, "complexity": 1, "cost": 1 },
    "flags": [], "flagWhy": {},
    "why": "Protects the next one to two paychecks from selling after a fall; the drag on growth is the price (The cash cushion shows it on history); simple and cheap to hold.",
    "drawer": {
      "math": "The reserve pays the paycheck in the years right after the portfolio falls, so fewer shares are sold low, and it is refilled after a rise. The cash cushion runs this on the same history as the rest of the story.\n\nThe trade: T-bills earn less than stocks and bonds over long stretches, so the bigger the reserve, the less growth. Cash is insurance; the drag is the premium.",
      "sources": [
        { "title": "TreasuryDirect: Treasury Bills", "url": "https://www.treasurydirect.gov/marketable-securities/treasury-bills/", "checked": "2026-12-20" },
        { "title": "SEC Investor.gov: Asset Allocation and Diversification", "url": "https://www.investor.gov/introduction-investing/getting-started/asset-allocation", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "guardrails", "group": "steadiness", "name": "Guardrail withdrawal rules", "shape": "swinging",
    "tradeoff": "The paycheck gets a raise after strong years and a trim after weak ones, within set limits; it can start higher, but it moves.",
    "meters": { "income": 2, "growth": 2, "liquidity": 3, "certainty": 2, "legacy": 2, "complexity": 2, "cost": 1 },
    "flags": [], "flagWhy": {},
    "why": "Accepting trims lets the paycheck start higher than a fixed rule with the same odds; the paycheck moves within bands; rules take some upkeep.",
    "drawer": {
      "math": "One common version: start at a set share of the portfolio and raise the paycheck with inflation; when the share being withdrawn rises past an upper guardrail, trim the paycheck (about {guardCut}), and when it falls past a lower guardrail, give it a raise. Same paycheck, every year shows a simple flex of this kind on real history: {guardCut} less in the year after a fall.\n\nThe trade: a willingness to take a smaller paycheck after a bad stretch buys a bigger starting paycheck and less chance of running short.",
      "sources": [
        { "title": "SEC Investor.gov: Asset Allocation and Diversification", "url": "https://www.investor.gov/introduction-investing/getting-started/asset-allocation", "checked": "2026-12-20" },
        { "title": "SEC Investor.gov: Rebalancing", "url": "https://www.investor.gov/introduction-investing/investing-basics/glossary/rebalancing", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "glidepath", "group": "steadiness", "name": "Rising-equity glidepath / bond tent", "shape": "steady",
    "tradeoff": "More in bonds around the retirement date, then a drift back toward stocks, so a bad market early does less harm.",
    "meters": { "income": 2, "growth": 2, "liquidity": 3, "certainty": 2, "legacy": 2, "complexity": 2, "cost": 1 },
    "flags": [], "flagWhy": {},
    "why": "Aims at the years when the order of returns matters most; gives up some early growth; takes a plan for when and how fast to shift back.",
    "drawer": {
      "math": "The first years of withdrawals matter most: The shift shows how the same returns in a different order can end far apart once a paycheck is taken. A bond tent holds more bonds in the years around the retirement date and spends them first, so fewer stocks are sold early on; the stock share then drifts back up.\n\nThe trade: less growth in the early years if markets do well, in exchange for less damage if they do badly.",
      "sources": [
        { "title": "SEC Investor.gov: Asset Allocation and Diversification", "url": "https://www.investor.gov/introduction-investing/getting-started/asset-allocation", "checked": "2026-12-20" },
        { "title": "SEC Investor.gov: Rebalancing", "url": "https://www.investor.gov/introduction-investing/investing-basics/glossary/rebalancing", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "munis", "group": "steadiness", "name": "Municipal bonds for taxable accounts", "shape": "steady",
    "tradeoff": "Interest free of federal income tax, which can leave more after tax in a high bracket; Illinois taxes the interest on most munis, including many Illinois issues.",
    "meters": { "income": 2, "growth": 1, "liquidity": 2, "certainty": 2, "legacy": 2, "complexity": 2, "cost": 1 },
    "flags": [], "flagWhy": {},
    "why": "Federal tax exemption helps higher brackets; prices move with interest rates and each issuer carries credit risk; state treatment varies (Illinois taxes most).",
    "drawer": {
      "math": "Interest on most municipal bonds is exempt from federal income tax, so in a high bracket the after-tax yield can beat a taxable bond's. Prices still move with interest rates, and each issuer carries its own credit risk.\n\nWhere you live: Illinois taxes municipal interest unless a specific law exempts the bond. The exempt bonds are listed in the Illinois Department of Revenue's Publication 101, and they count only when owned directly, not through a mutual fund.",
      "sources": [
        { "title": "SEC Investor.gov: Municipal Bonds", "url": "https://www.investor.gov/introduction-investing/investing-basics/investment-products/bonds-or-fixed-income-products/municipal-bonds", "checked": "2026-12-20" },
        { "title": "Illinois Department of Revenue: Publication 101, Income Exempt from Tax", "url": "https://tax.illinois.gov/research/publications/pubs/income-exempt-from-tax.html", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "buffered", "group": "steadiness", "name": "Buffered / defined-outcome funds and RILAs", "shape": "swinging",
    "tradeoff": "Losses are cushioned up to a buffer over a set period, and gains are capped; the protection is paid for with upside.",
    "meters": { "income": 1, "growth": 2, "liquidity": 2, "certainty": 2, "legacy": 2, "complexity": 3, "cost": 2 },
    "flags": ["costly"],
    "flagWhy": { "costly": "The cap gives up the market's gains above it, RILAs can carry surrender charges and fees for years, and the stated buffer and cap hold only for someone who holds the whole outcome period." },
    "why": "Protection against moderate losses in exchange for capped gains; buffer funds trade daily, RILAs lock money up; outcomes depend on holding the full period; many terms to understand.",
    "drawer": {
      "math": "A buffer absorbs the first part of a loss over an outcome period, usually one year, and a cap limits the gain over the same period; then both reset. A registered index-linked annuity (RILA) puts the same idea inside an insurance contract, often with surrender charges, and unlike a fixed indexed annuity, a RILA can lose money.\n\nThe trade: protection against moderate falls, paid for by giving up the gains above the cap. Bought partway through a period, the buffer and cap that apply differ from the ones stated.",
      "sources": [
        { "title": "FINRA: Alternative and Emerging Products (buffer ETFs)", "url": "https://www.finra.org/investors/investing/investment-products/alternative-and-emerging-products", "checked": "2026-12-20" },
        { "title": "SEC Investor.gov: Registered Index-Linked Annuity (RILA)", "url": "https://www.investor.gov/introduction-investing/investing-basics/glossary/registered-index-linked-annuity-rila", "checked": "2026-12-20" },
        { "title": "FINRA: Annuities", "url": "https://www.finra.org/investors/investing/investment-products/annuities", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "glwb", "group": "steadiness", "name": "Variable or indexed annuity with a lifetime withdrawal rider", "shape": "steady",
    "tradeoff": "A guaranteed lifetime withdrawal on top of an invested account, paid for with layered fees; the roll-up grows the base for withdrawals, not the money.",
    "meters": { "income": 2, "growth": 2, "liquidity": 1, "certainty": 3, "legacy": 2, "complexity": 3, "cost": 3 },
    "flags": ["costly"],
    "flagWhy": { "costly": "Fees stack: mortality and expense, administrative, investment and rider charges come out of the account, commissions can be high, and the roll-up applies only to the withdrawal base, never to money you can take out." },
    "why": "Lifetime withdrawals guaranteed by the insurer even if the account empties; layered fees drag on growth; surrender charges and excess-withdrawal rules limit access; many moving parts.",
    "drawer": {
      "math": "The rider sets a withdrawal base, often raised by a roll-up percentage each year before withdrawals start, and guarantees a set percentage of that base for life, even if the account itself runs to zero.\n\nThe roll-up is not a return. It raises the number the lifetime percentage is applied to; the account value, which is what can be cashed in or left to heirs, grows only with the investments, after fees. Withdrawals above the guaranteed amount can shrink the guarantee, and surrender charges can last eight years or more.",
      "sources": [
        { "title": "FINRA: Annuities", "url": "https://www.finra.org/investors/investing/investment-products/annuities", "checked": "2026-12-20" },
        { "title": "SEC Investor.gov: Variable Annuities", "url": "https://www.investor.gov/introduction-investing/investing-basics/investment-products/annuities/variable-annuities", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "dividends", "group": "yield", "name": "Dividend-paying stocks", "shape": "swinging",
    "tradeoff": "Spend the dividends and keep the shares; the income can grow over time, but dividends get cut in bad years.",
    "meters": { "income": 2, "growth": 2, "liquidity": 3, "certainty": 1, "legacy": 3, "complexity": 1, "cost": 1 },
    "flags": [], "flagWhy": {},
    "why": "Shares stay invested for growth and heirs; dividends are set by company boards and can be cut, most often when earnings fall; easy to hold and sell.",
    "drawer": {
      "math": "A dividend is a share of a company's earnings paid to its shareholders. Companies decide whether and how much to pay, and dividends can be cut or stopped, most often when earnings fall in a recession, which is when a paycheck matters most.\n\nThe trade: a dividend is not extra return on top of the share price. A company is worth that much less after it pays one, so spending dividends and selling the same dollar amount of shares come out about the same before taxes; the difference is who decides the amount.",
      "sources": [
        { "title": "SEC Investor.gov: Dividend", "url": "https://www.investor.gov/introduction-investing/investing-basics/glossary/dividend", "checked": "2026-12-20" },
        { "title": "FINRA: Stocks", "url": "https://www.finra.org/investors/investing/investment-products/stocks", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "covered-calls", "group": "yield", "name": "Covered calls and option-income funds", "shape": "swinging",
    "tradeoff": "Selling call options on stocks you own adds cash now, in exchange for the gains above the strike price.",
    "meters": { "income": 2, "growth": 1, "liquidity": 3, "certainty": 1, "legacy": 2, "complexity": 2, "cost": 2 },
    "flags": ["contested"],
    "flagWhy": { "contested": "Views differ on whether option premium is income or upside sold in advance: it is paid for gains given up in strong markets, while most of the loss in weak markets is kept, and the tax character of the payouts varies." },
    "why": "Premium adds cash in flat markets; gains are capped in rising ones and most losses kept in falling ones; payouts can include return of capital; fund costs vary.",
    "drawer": {
      "math": "A covered call sells someone the right to buy your shares at a set price. The premium is paid to you now; if the stock rises past that price, the shares can be called away and the gain above it goes to the buyer. Option-income funds do this across a whole portfolio.\n\nThe trade: more cash in flat markets, most of the fall in falling markets, and gains capped in rising ones. Part of a fund's payout can be your own capital handed back.",
      "sources": [
        { "title": "FINRA: Options", "url": "https://www.finra.org/investors/investing/investment-products/options", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "private-credit", "group": "yield", "name": "Private credit, interval funds and BDCs", "shape": "steady",
    "tradeoff": "Loans to private companies pay high income; money comes out only at set times and in limited amounts, and values are appraised rather than traded.",
    "meters": { "income": 3, "growth": 1, "liquidity": 1, "certainty": 1, "legacy": 2, "complexity": 3, "cost": 3 },
    "flags": ["costly"],
    "flagWhy": { "costly": "Fees and expenses tend to run higher than mutual funds, buybacks are limited to part of the shares at set intervals, and appraised values make swings look smaller than the risk underneath." },
    "why": "High yield from lending to smaller private companies, often with borrowed money; interval funds buy back 5% to 25% of shares per offer; non-traded BDCs cannot be sold on an exchange; higher fees.",
    "drawer": {
      "math": "Interval funds buy back shares only at set intervals, typically every three, six or twelve months, and only 5% to 25% of the shares in each offer; non-traded BDCs cannot be sold on an exchange at all. The income comes from lending to smaller private companies, so defaults matter, and BDCs often use more borrowed money than other funds.\n\nPrices are set by appraisal rather than daily trading, so reported swings look smaller than the risk underneath. The trade: a higher yield, in exchange for money that can be hard to reach just when it is wanted most.",
      "sources": [
        { "title": "SEC Investor.gov: Investor Bulletin: Interval Funds", "url": "https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/investor-bulletin-interval-funds", "checked": "2026-12-20" },
        { "title": "SEC Investor.gov: Non-Publicly Traded Business Development Companies (BDCs): Investor Bulletin", "url": "https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/investor-bulletin-non-publicly-traded-business-development-companies-bdcs", "checked": "2026-12-20" },
        { "title": "FINRA: Alternative and Emerging Products", "url": "https://www.finra.org/investors/investing/investment-products/alternative-and-emerging-products", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "nontraded-reit", "group": "yield", "name": "Private real estate funds / non-traded REITs", "shape": "steady",
    "tradeoff": "Rents paid out as income, with values that move slowly on paper; getting money out can take years, and upfront fees are high.",
    "meters": { "income": 2, "growth": 1, "liquidity": 1, "certainty": 1, "legacy": 2, "complexity": 3, "cost": 3 },
    "flags": ["costly"],
    "flagWhy": { "costly": "Upfront commissions and offering fees can be large, distributions may be paid partly from investors' own money or from borrowing, and redemptions are limited and may be at a discount." },
    "why": "Income tied to real estate; no daily market, with money often back only at a listing or sale that may be 10 years or more away; high upfront fees; appraised values.",
    "drawer": {
      "math": "A non-traded REIT is registered with the SEC but not listed on an exchange, so it has no daily price. Money usually comes back through a listing or a sale of the REIT, which may be more than 10 years away; redemption programs are limited and may pay a discount. Distributions can come from the money invested or from borrowing, not only from rent.\n\nThe trade: income and a link to real estate, with values that look steady because they are appraised.",
      "sources": [
        { "title": "SEC Investor.gov: Investor Bulletin: Non-traded REITs", "url": "https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-89", "checked": "2026-12-20" },
        { "title": "FINRA: Alternative and Emerging Products", "url": "https://www.finra.org/investors/investing/investment-products/alternative-and-emerging-products", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "rental", "group": "yield", "name": "A rental property", "shape": "swinging",
    "tradeoff": "Rent that tends to rise with inflation and a building to leave to heirs, with one property's risk, landlord time and Illinois property taxes.",
    "meters": { "income": 2, "growth": 2, "liquidity": 1, "certainty": 1, "legacy": 3, "complexity": 3, "cost": 2 },
    "flags": [], "flagWhy": {},
    "why": "Income and an inflation link plus an asset for heirs; one building is a concentrated bet; vacancies, repairs and management make months uneven; slow and costly to sell.",
    "drawer": {
      "math": "Rent minus expenses is the paycheck: property taxes, insurance, repairs, management and empty months all come out first. Rent is reported as income, and expenses and depreciation are deducted under IRS rules. One property is a bet on one building and one neighborhood, and selling takes time and costs money.\n\nThe trade: income that can keep up with inflation and an asset for heirs, in exchange for time, concentration and uneven months.",
      "sources": [
        { "title": "IRS Publication 527, Residential Rental Property", "url": "https://www.irs.gov/publications/p527", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "total-return", "group": "growth", "name": "Total return, spending a share of the balance", "shape": "swinging",
    "tradeoff": "Spend a set share of each January's balance: the most stays invested and the portfolio never empties, but the paycheck rises and falls with markets.",
    "meters": { "income": 1, "growth": 3, "liquidity": 3, "certainty": 1, "legacy": 3, "complexity": 1, "cost": 1 },
    "flags": [], "flagWhy": {},
    "why": "The most stays invested for growth and heirs, and a share of the balance can never empty it; a fall in markets is a cut in pay the next year.",
    "drawer": {
      "math": "This is the growth-first posture in Three postures: the paycheck is a set share ({growthPct}) of each January's balance. Because it is always a share of what is there, it cannot run the portfolio to zero, and good years raise it.\n\nThe trade: a fall in markets becomes a smaller paycheck the next year. With a floor (Social Security, a ladder or an annuity) under the essentials, the swings land on flexible spending.",
      "sources": [
        { "title": "SEC Investor.gov: Asset Allocation and Diversification", "url": "https://www.investor.gov/introduction-investing/getting-started/asset-allocation", "checked": "2026-12-20" },
        { "title": "SEC Investor.gov: Rebalancing", "url": "https://www.investor.gov/introduction-investing/investing-basics/glossary/rebalancing", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "interest-only", "group": "growth", "name": "Interest-only rolling ladder", "shape": "steady",
    "tradeoff": "Spend only the interest from a ladder of bonds and buy a new rung as each one comes due; the principal is kept for heirs, and the paycheck moves with rates.",
    "meters": { "income": 1, "growth": 1, "liquidity": 2, "certainty": 2, "legacy": 3, "complexity": 2, "cost": 1 },
    "flags": [], "flagWhy": {},
    "why": "Principal kept whole in dollars for heirs; the paycheck is only the interest, smaller per dollar than paying principal back; interest changes as rungs are rolled.",
    "drawer": {
      "math": "Unlike a spending ladder, no principal is used: each rung that comes due is bought again at the far end, so the ladder never ends. The paycheck is only the interest, which is why it is smaller per dollar than a ladder or annuity that also pays principal back. At today's 10-year Treasury yield of {tsy10}, each $100,000 pays about {tsy10k} before tax ({ratesChecked}).\n\nThe trade: the principal stays whole in dollars for heirs, but inflation wears away what it buys, and the interest changes as rungs are rolled at new rates.",
      "sources": [
        { "title": "TreasuryDirect: Treasury Notes", "url": "https://www.treasurydirect.gov/marketable-securities/treasury-notes/", "checked": "2026-12-20" },
        { "title": "TreasuryDirect: Treasury Bills", "url": "https://www.treasurydirect.gov/marketable-securities/treasury-bills/", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "reverse-mortgage", "group": "growth", "name": "Reverse mortgage line of credit as a standby", "shape": "stepped",
    "tradeoff": "A federally insured line of credit against the home, drawn after a market fall instead of selling shares; costs are high up front and the loan grows against the house.",
    "meters": { "income": 2, "growth": 1, "liquidity": 2, "certainty": 2, "legacy": 1, "complexity": 3, "cost": 3 },
    "flags": ["contested", "costly"],
    "flagWhy": {
      "contested": "Views differ: some see a standby line as a way to avoid selling after a fall, others weigh the costs and the smaller estate more heavily.",
      "costly": "An upfront mortgage insurance premium, an ongoing premium on the balance, and origination and closing costs; interest and premiums build on whatever is drawn."
    },
    "why": "Insured line of credit for homeowners 62 and older, usable after a fall; required counseling and many terms; upfront and ongoing costs; the balance grows against the home, leaving less equity for heirs.",
    "drawer": {
      "math": "A Home Equity Conversion Mortgage (HECM), insured by the FHA, lets a homeowner 62 or older borrow against the home with no monthly loan payment; it is repaid when the home is sold or the last borrower leaves. Counseling from an FHA-approved counselor comes first. Most borrowers choose the line of credit, and the amount that can be drawn grows over time with the loan's interest and insurance rates.\n\nAs a standby, it pays the paycheck after a fall so shares are not sold low. The trade: upfront and ongoing costs, a balance that grows against the house, and less home equity for heirs.",
      "sources": [
        { "title": "HUD: FHA reverse mortgage for seniors (HECM), program page and counselor contacts", "url": "https://www.hud.gov/hud-partners/single-family-hecmhome", "checked": "2026-12-20" },
        { "title": "HUD's HECM rules, 24 CFR part 206: age 62 (§206.33), required counseling (§206.41), line-of-credit option (§206.19), mortgage insurance premiums (§206.105)", "url": "https://www.govinfo.gov/content/pkg/CFR-2025-title24-vol2/pdf/CFR-2025-title24-vol2-part206.pdf", "checked": "2026-12-20" },
        { "title": "HUD: 2024 Actuarial Review of the FHA Mutual Mortgage Insurance Fund, HECM Loans", "url": "https://www.hud.gov/sites/default/files/Housing/documents/2024-MMI-HECM-Loans-Final-Report.pdf", "checked": "2026-12-20" }
      ]
    }
  },
  {
    "id": "life-insurance", "group": "growth", "name": "Permanent life insurance as a legacy backstop", "shape": "steady",
    "tradeoff": "A death benefit that makes sure something is left, which can free the rest of the savings to be spent; premiums and policy costs are the price.",
    "meters": { "income": 1, "growth": 1, "liquidity": 2, "certainty": 3, "legacy": 3, "complexity": 3, "cost": 3 },
    "flags": ["costly"],
    "flagWhy": { "costly": "Premiums carry the cost of the insurance plus policy fees and expenses, which reduce the cash value, and variable policies usually cost more." },
    "why": "A set legacy whenever death comes, letting the rest be spent; premiums paid for years and costs inside the policy; cash value can be borrowed against; several policy types to compare.",
    "drawer": {
      "math": "Whole and universal life pay a death benefit whenever death comes and build a cash value that can be borrowed against. For a household that wants to leave a set amount, the policy can carry that wish, so the rest of the portfolio can be spent more freely.\n\nThe trade: premiums paid for years, costs inside the policy that lower the cash value, and a death benefit fixed in dollars.",
      "sources": [
        { "title": "FINRA: Insurance", "url": "https://www.finra.org/investors/investing/investment-products/insurance", "checked": "2026-12-20" },
        { "title": "SEC Investor.gov: Variable Life Insurance", "url": "https://www.investor.gov/introduction-investing/investing-basics/glossary/variable-life-insurance", "checked": "2026-12-20" }
      ]
    }
  }
]/*JSON*/;
