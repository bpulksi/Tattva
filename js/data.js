// Loads the exported JSON once and keeps it in D. S maps a symbol to its row.
import { $, setTax } from "./core.js";

export const D = {};
export let S = {};
const BASE = "data/";

// Two stages. The first (~250 KB) is all that Today, My money and Learn need, so they appear quickly on a phone.
// Price history and accounts (~900 KB) follow in the background; Find, the test and company pages wait for them.
let later = null;
export const whenHistory = () => later || Promise.reject(new Error("load() has not run"));
export const hasHistory = () => !!(D.prices && D.fundamentals);
// The public edition carries no licensed market data: meta (rules, costs, methods) and the strategy results only.
export const isPublic = () => !!(D.meta && D.meta.public);
export async function load(onProgress) {
  let got = 0;
  const one = async (n) => {
    const r = await fetch(`${BASE}${n}.json`, { cache: "no-cache" });   // revalidate: a stale copy once hid new fields (lesson 18)
    if (!r.ok && (n === "desk" || n === "deskx")) return null;   // optional: the desk says what it lacks, the rest still works
    if (!r.ok) throw new Error(`${n}.json: ${r.status}`);
    const t = await r.text(); got += t.length; onProgress && onProgress(got);
    return JSON.parse(t);
  };
  [D.meta, D.strategies, D.desk] = await Promise.all(["meta", "strategies", "desk"].map(one));   // both editions need these: one round trip
  // deskx (this PC only): the swing and accumulation desks in full; the public build never carries it.
  const names = D.meta.public ? [] : ["stocks", "market", "index", "deskx"];
  const out = await Promise.all(names.map(one));
  names.forEach((n, i) => (D[n] = out[i]));
  if (D.meta.public) {
    Object.assign(D, { stocks: [], market: null, index: [] }); S = {}; setTax(D.meta.costs);
    later = Promise.reject(new Error("company data is not public yet")); later.catch(() => {});
    return D;
  }
  S = Object.fromEntries(D.stocks.map((s) => [s.sym, s]));
  setTax(D.meta.costs);
  onProgress = null;   // the header already shows the date; the background stage must not overwrite it (lesson 27)
  later = Promise.all(["prices", "fundamentals"].map(one)).then(([p, f]) => { D.prices = p; D.fundamentals = f; return D; });
  later.catch(() => {});   // reported where a page waits for it
  return D;
}
export const daily = (sym) => fetch(`${BASE}d/${encodeURIComponent(sym)}.json`, { cache: "no-cache" }).then((r) => r.json());

// The average-stock index on `day`, or the last session before it.
export function idxOn(day) {
  const I = D.index; let lo = 0, hi = I.length - 1, ans = null;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (I[m][0] <= day) { ans = I[m][1]; lo = m + 1; } else hi = m - 1; }
  return ans;
}
export const sectors = () => [...new Set(D.stocks.map((s) => s.sector))].sort();
export const asOf = () => $("#asof");
