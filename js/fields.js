// Every measure a reader can screen on, in plain words: what it is, and what it cannot tell you.
// tm: 1 means it can be rebuilt for past dates, so "Test on past years" can use it.
import { TAX, taxPct } from "./core.js";

export const FIELDS = [
  // What you pay
  { k: "pe", g: "What you pay", l: "P/E", d: 1, tm: 1, def: "Price ÷ yearly profit per share. Rs 20 means you pay Rs 20 for each Rs 1 the company earned last year.", cannot: "Last year's profit may not repeat. A low P/E can mean the market expects profits to fall." },
  { k: "pb", g: "What you pay", l: "P/B", d: 2, tm: 1, def: "Price ÷ book value per share (what the accounts say the company owns, less what it owes).", cannot: "Book value of loans can hide bad debts; for non-lenders it ignores brands and know-how." },
  { k: "ey", g: "What you pay", l: "Earnings yield %", d: 1, def: "Profit per share ÷ price, as a percent: P/E the other way round, so you can compare it with an FD rate.", cannot: "Profit is not cash in your hand; most is kept by the company." },
  { k: "pe_pct", g: "What you pay", l: "P/E vs own history (percentile)", d: 0, def: "Where today's P/E sits among this company's own P/Es at past year-ends: 0 is its lowest, 100 its highest.", cannot: "Needs at least four past years; the company may have changed since." },
  { k: "dy", g: "What you pay", l: "Cash dividend yield %", d: 2, tm: 1, get def() { return `Last cash dividend ÷ price. Before the ${taxPct(TAX.div)} dividend tax.`; }, cannot: "Last year's dividend is not promised for next year." },
  // How it earns
  { k: "roe", g: "How it earns", l: "ROE %", d: 1, tm: 1, def: "Yearly profit ÷ shareholders' money in the business. 15% means Rs 15 profit for every Rs 100 the owners have in it.", cannot: "Borrowing can lift it; one good year can lift it." },
  { k: "roe3", g: "How it earns", l: "ROE, 3-year average %", d: 1, tm: 1, def: "ROE averaged over the last three fiscal years: steadier than one year.", cannot: "Three years is still short; NEPSE companies change through mergers." },
  { k: "eps", g: "How it earns", l: "EPS (Rs)", d: 2, tm: 1, def: "Profit per share in the last fiscal year.", cannot: "Bonus shares split it across more shares; compare growth, not levels, across years." },
  { k: "lossyrs", g: "How it earns", l: "Loss years in last 10", d: 0, def: "How many of the last ten fiscal years ended in a loss.", cannot: "Young companies have fewer years; see the year-by-year table." },
  // Growth
  { k: "epsg3", g: "Growth", l: "EPS growth, 3 yrs a year %", d: 1, tm: 1, def: "How fast profit per share grew a year over three years.", cannot: "Skipped when either end is a loss. Past growth is no promise." },
  { k: "epsg1", g: "Growth", l: "EPS growth, last year %", d: 1, def: "Change in profit per share from the year before.", cannot: "One year is noisy." },
  // Pays out
  { k: "divyrs", g: "Pays out", l: "Years with cash dividend (of 5)", d: 0, def: "Of the last five fiscal years, how many paid real cash (not only the tax on a bonus).", cannot: "The record says nothing about the next decision." },
  { k: "taxonly", g: "Pays out", l: "Tax-only cash years", d: 0, get def() { return `Years where the 'cash dividend' only covered the ${taxPct(TAX.div)} tax on bonus shares: no money reached you.`; }, cannot: "" },
  // The ride
  { k: "vol1y", g: "The ride", l: "Volatility, 1 year %", d: 1, def: "How much the price swings in a typical year. 30% means a ±30% year is ordinary.", cannot: "Calm years can end suddenly. Blank when it trades too rarely to measure." },
  { k: "beta1y", g: "The ride", l: "Beta vs average stock", d: 2, def: "How much it tends to move when the average stock moves 1%. 1.3 means about 1.3%.", cannot: "Shifts over time; blank when too thinly traded." },
  { k: "mdd1y", g: "The ride", l: "Worst fall, 1 year %", d: 1, def: "The biggest drop from a high to a later low in the past year.", cannot: "The next fall can be deeper." },
  { k: "dd21", g: "The ride", l: "Fall 2021→22 %", d: 1, def: "How far it fell in the 2021–22 crash, bonus-adjusted.", cannot: "One crash; the next one can hit different companies." },
  { k: "off_hi", g: "The ride", l: "From 1-year high %", d: 1, tm: 1, def: "How far today's price sits below its highest close of the past year.", cannot: "Far below the high can mean bad news about the company." },
  { k: "rec21", g: "The ride", l: "vs 2021 peak %", d: 1, def: "Today's price against its 2021 peak, bonus-adjusted.", cannot: "" },
  { k: "r1y", g: "The ride", l: "1-year return %", d: 1, tm: 1, def: "Price change over a year, bonus-adjusted, dividends left out.", cannot: "Tests on NEPSE found no reliable follow-through from past price moves." },
  { k: "cagr3", g: "The ride", l: "3-year return a year %", d: 1, def: "Average yearly price change over three years, bonus-adjusted.", cannot: "" },
  // Trading it
  { k: "turnover", g: "Trading it", l: "Median day traded (Rs)", d: 0, def: "Rupees traded on a typical day over the past three months.", cannot: "A thin stock can be hard to sell in a falling market." },
  { k: "traded1y", g: "Trading it", l: "Days traded, 1 year %", d: 0, def: "Share of market days on which it traded at all.", cannot: "" },
  { k: "limdn1y", g: "Trading it", l: "Days stuck at lower limit, 1 yr", d: 0, def: "Sessions where the price fell the full daily limit: sellers often could not sell.", cannot: "" },
  // Lenders
  { k: "npl", g: "Lenders only", l: "NPL %", d: 2, tm: 1, def: "Loans not being repaid, as a share of all loans. Banks and finance companies only.", cannot: "Reported figures can lag real trouble." },
  { k: "car", g: "Lenders only", l: "Capital adequacy %", d: 1, tm: 1, def: "The lender's own capital as a share of its risky loans: its cushion. The regulator sets a minimum.", cannot: "" },
  // Price
  { k: "price", g: "Price", l: "Price (Rs)", d: 0, tm: 1, def: "Last closing price.", cannot: "" },
];
export const FK = Object.fromEntries(FIELDS.map((f) => [f.k, f]));
// SIGNED: shown with a sign and an arrow. MOVES: the subset that are price moves, the only numbers drawn red or green.
export const SIGNED = new Set(["chg", "off_hi", "r1y", "dd21", "rec21", "cagr3", "mdd1y", "epsg1", "epsg3", "vs_mkt1y"]);
export const MOVES = new Set([...SIGNED].filter((k) => !k.startsWith("epsg")));
export const GROUPS = [...new Set(FIELDS.map((f) => f.g))];

// Starting points, named by their rules: a template to edit, not advice.
export const STARTS = [
  { n: "Steady earners", rule: "3-yr ROE ≥ 12%, EPS growth ≥ 0, P/E ≤ 25", s: [], f: [{ k: "roe3", min: 12 }, { k: "epsg3", min: 0 }, { k: "pe", max: 25 }] },
  { n: "Low price for profit and book", rule: "P/E ≤ 15 and P/B ≤ 1.5", s: [], f: [{ k: "pe", max: 15 }, { k: "pb", max: 1.5 }] },
  { n: "Regular cash payers", rule: "Cash paid in ≥ 4 of 5 years, yield ≥ 3%", s: [], f: [{ k: "divyrs", min: 4 }, { k: "dy", min: 3 }] },
  { n: "Lenders with low bad loans", rule: "NPL ≤ 3%, CAR ≥ 11%", s: ["Banking", "Dev Banks", "Finance"], f: [{ k: "npl", max: 3 }, { k: "car", min: 11 }] },
  { n: "Calmer rides", rule: "Volatility ≤ 20%, beta ≤ 0.8", s: [], f: [{ k: "vol1y", max: 20 }, { k: "beta1y", max: 0.8 }] },
];

// Other ways readers say the glossary's words. Used by its search only, never shown (lesson 67).
export const SAID = {
  "P/E": "price to earnings ratio multiple", "P/B": "price to book value ratio", "Earnings yield %": "profit",
  "ROE %": "return on equity", "ROE, 3-year average %": "return on equity", "EPS (Rs)": "earnings per share profit",
  "Cash dividend yield %": "labhansha लाभांश", "Volatility, 1 year %": "risk swing", "Worst fall, 1 year %": "maximum max drawdown risk crash",
  "Fall 2021→22 %": "crash", "Median day traded (Rs)": "liquidity volume", "Days stuck at lower limit, 1 yr": "circuit",
  "NPL %": "non performing bad loan npa", "Capital adequacy %": "car ratio", "WACC": "weighted average cost buying price",
  "Book close": "bookclose record date", "Bonus shares": "stock dividend बोनस सेयर शेयर", "Gains tax (CGT)": "capital profit labhkar लाभकर",
  "Broker commission": "brokerage fee", "SEBON fee and DP charge": "depository", "Price band": "circuit limit daily",
  "Turnover": "liquidity volume", "Random portfolios": "luck test chance",
};
// Which words answer a search: a name (or another way to say it) first, whole words before beginnings, the full text last.
export function findWords(q, list) {
  const toks = (s) => (s.toLowerCase().replace(/\//g, "").match(/[\p{L}\p{M}\p{N}+]+/gu) || [])
    .map((w) => w.replace(/(ss|x|us)es$/, "$1").replace(/([^su])s$/, "$1"));
  const all = toks(q), some = all.filter((w) => !/^(what|i|is|are|the|a|an|of|doe|mean|meaning)$/.test(w)), want = some.length ? some : all;
  const names = list.map((e) => toks(`${e.name} ${SAID[e.name] || ""}`)), at = (ok) => list.map((_, i) => i).filter(ok);
  for (const same of [(t, w) => t === w, (t, w) => t.startsWith(w)]) {
    const r = at((i) => want.every((w) => names[i].some((t) => same(t, w)))); if (r.length) return r;
  }
  return at((i) => `${list[i].name} ${list[i].text}`.toLowerCase().includes(q.trim().toLowerCase()));
}
