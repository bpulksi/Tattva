// A screen is the reader's own rules. This module matches companies today and replays the rules on past years.
import { fin, median, avg, store, periodNet } from "./core.js";
import { D, S } from "./data.js";
import { FIELDS, FK } from "./fields.js";

export const LIQUID = 1500000;          // a Rs 75,000 order is under 5% of the median day
const KEY = "tattva.v1.screen";
export let cfg = store.get(KEY, { sectors: [], filters: [], liquid: true, sort: { k: "turnover", dir: -1 } });
export const saveCfg = () => store.set(KEY, cfg);
export const setCfg = (c) => { cfg = c; saveCfg(); };
export const active = (c = cfg) => c.filters.filter((f) => fin(f.min) || fin(f.max));

export function passes(get, sector, c, ignore = new Set()) {
  if (c.sectors.length && !c.sectors.includes(sector)) return false;
  for (const f of c.filters) {
    if (ignore.has(f.k) || !(fin(f.min) || fin(f.max))) continue;
    const v = get(f.k);
    if (!fin(v)) return false;
    if (fin(f.min) && v < f.min) return false;
    if (fin(f.max) && v > f.max) return false;
  }
  return true;
}
export const matches = (c = cfg) => D.stocks.filter((s) => passes((k) => s[k], s.sector, c) && (!c.liquid || (s.turnover || 0) >= LIQUID));
// For each filter, how many companies the screen would match without it: shows which rule is the tight one.
export function without(c = cfg) {
  return active(c).map((f) => ({ k: f.k, n: matches({ ...c, filters: c.filters.filter((x) => x !== f) }).length }));
}
export const describe = (c = cfg) => [c.sectors.length ? c.sectors.join(", ") : "All sectors",
  ...active(c).map((f) => `${FK[f.k].l}${fin(f.min) ? " ≥ " + f.min : ""}${fin(f.max) ? " ≤ " + f.max : ""}`)].join(" · ");
export const cfgKey = (c) => JSON.stringify({ s: [...c.sectors].sort(), f: active(c).map((f) => [f.k, f.min ?? null, f.max ?? null]).sort() });

// ---------------------------------------------------------------- test on past years
export const TM_IGNORED = FIELDS.filter((f) => !f.tm).map((f) => f.k);
const ELIG_TV = 500000, MIN_UNI = 40, MIN_PICKS = 5, DRAWS = 1000;

function metricsAt(sym, t) {
  const adj = D.prices.adj[sym], raw = D.prices.raw[sym], a = adj[t], p = raw[t];
  const rows = (D.fundamentals[sym] || []).filter((r) => r.avail <= D.prices.months[t] + "-31");
  const last = rows[rows.length - 1] || {};
  const roes = rows.slice(-3).map((r) => r.roe).filter(fin), eps = rows.map((r) => r.eps);
  const e1 = eps[eps.length - 1], e4 = eps[eps.length - 4];
  const cash = [...rows].reverse().find((r) => fin(r.cash));
  const win = adj.slice(Math.max(0, t - 11), t + 1).filter(fin);
  return {
    price: p, eps: last.eps, roe: last.roe, npl: last.npl, car: last.car,
    roe3: roes.length ? avg(roes) : null,
    epsg3: fin(e1) && fin(e4) && e1 > 0 && e4 > 0 ? 100 * ((e1 / e4) ** (1 / 3) - 1) : null,
    pe: fin(p) && last.eps > 0 ? p / last.eps : null, pb: fin(p) && last.bvps > 0 ? p / last.bvps : null,
    dy: fin(p) && cash ? 100 * cash.cash / p : null,
    r1y: t >= 12 && fin(adj[t - 12]) ? 100 * (a / adj[t - 12] - 1) : null,
    off_hi: win.length ? 100 * (a / Math.max(...win) - 1) : null,
  };
}
// Eligible on date t, using only what was known then: a price, three months' median turnover of Rs 5 lakh or more,
// and a fiscal-year report already public. Screen, basket and random draws share this universe.
const eligible = (s, t) => fin(D.prices.adj[s][t]) && S[s] && (median([t, t - 1, t - 2].map((i) => (D.prices.tv[s] || [])[i])) || 0) >= ELIG_TV
  && (D.fundamentals[s] || []).some((r) => r.avail <= D.prices.months[t] + "-31");
function endPrice(adj, t, u) { for (let i = u; i > t; i--) if (fin(adj[i])) return adj[i]; return adj[t]; }
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// n distinct members of arr (a partial Fisher-Yates shuffle): a random portfolio never holds a company twice.
function sample(arr, n, rand) {
  const a = arr.slice(), k = Math.min(n, a.length);
  for (let i = 0; i < k; i++) { const j = i + Math.floor(rand() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, k);
}

export function runTM(c = cfg) {
  const M = D.prices.months, starts = [];
  M.forEach((m, i) => { if (m.endsWith("-10") && m >= "2017-10") starts.push(i); });
  const last = M.length - 1, periods = starts.map((t, j) => [t, j + 1 < starts.length ? starts[j + 1] : last]).filter(([t, u]) => u > t);
  const ignore = new Set(TM_IGNORED), rand = rng(20261208), draws = Array.from({ length: DRAWS }, () => 1);
  const out = periods.map(([t, u]) => {
    const uni = Object.keys(D.prices.adj).filter((s) => eligible(s, t));
    const ret = Object.fromEntries(uni.map((s) => [s, periodNet(endPrice(D.prices.adj[s], t, u) / D.prices.adj[s][t] - 1)]));
    const picks = uni.filter((s) => { const m = metricsAt(s, t); return passes((k) => m[k], S[s].sector, c, ignore); });
    const n = picks.length, rd = [];
    for (let i = 0; i < DRAWS; i++) {
      const r = n ? avg(sample(uni, n, rand).map((s) => ret[s])) : 0;
      rd.push(r); draws[i] *= 1 + r;
    }
    return { start: M[t], end: M[u], months: u - t, n, uni: uni.length, valid: uni.length >= MIN_UNI && n >= MIN_PICKS,
      screen: 100 * avg(picks.map((s) => ret[s])), basket: 100 * avg(uni.map((s) => ret[s])), rmed: 100 * median(rd), picks };
  });
  const yrs = out.reduce((x, p) => x + p.months, 0) / 12, cagr = (g) => 100 * (g ** (1 / yrs) - 1);
  const grow = (k, skip) => { let g = 1; const path = [100]; for (const p of out) { if (p.start !== skip) g *= 1 + p[k] / 100; path.push(100 * g); } return path; };
  const gs = grow("screen"), gb = grow("basket"), cs = cagr(gs.at(-1) / 100), cb = cagr(gb.at(-1) / 100);
  const dd = (g) => { let pk = g[0], m = 0; for (const v of g) { pk = Math.max(pk, v); m = Math.min(m, v / pk - 1); } return 100 * m; };
  const yrsEx = yrs - (out.find((p) => p.start === "2020-10")?.months || 0) / 12;
  const exS = 100 * ((grow("screen", "2020-10").pop() / 100) ** (1 / yrsEx) - 1), exB = 100 * ((grow("basket", "2020-10").pop() / 100) ** (1 / yrsEx) - 1);
  const randC = draws.map(cagr), pctile = 100 * randC.filter((x) => x < cs).length / DRAWS;
  const valid = out.filter((p) => p.valid).length;
  // One plain verdict on the evidence, never on a company.
  const verdict = valid < 8 ? "thin" : pctile >= 90 && exS > exB ? "held" : pctile >= 90 ? "bubble" : "luck";
  return { periods: out, gs, gb, cs, cb, exS, exB, pctile, valid, verdict, dds: dd(gs), ddb: dd(gb),
    lost: out.filter((p) => p.screen < p.basket).length, worst: Math.min(...out.map((p) => p.screen)), labels: ["start", ...out.map((p) => p.end)] };
}
export const VERDICT = {
  thin: ["Not enough history", "Too few past years had enough companies passing these rules to judge them. Loosen a rule or test a broader idea."],
  luck: ["Looks like luck", "Random portfolios of the same size often did as well. These rules have not shown an edge on past years."],
  bubble: ["Only thanks to 2020–21", "The rules beat random picks, but not once the 2020–21 bubble year is left out. Treat it as unproven."],
  held: ["Held up on past years", "The rules beat at least 90% of random portfolios and still led without the 2020–21 bubble. Not a forecast: one market, about nine years."],
};
export function trials(c = cfg) {
  const t = store.get("tattva.v1.trials", []), k = cfgKey(c);
  if (active(c).length && !t.includes(k)) { t.push(k); store.set("tattva.v1.trials", t); }
  return t.length;
}
