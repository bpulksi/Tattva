// Tables pasted from MeroShare, a broker or Excel, read as holdings and trades. No page, no storage: smoke 3c runs it in Node.
import { latin, uid } from "./core.js";

// One line into its cells: tabs if it has any (so "1,200" stays one number), otherwise commas. A blank cell keeps its place.
const cells = (l) => {
  const sep = l.includes("\t") ? "\t" : ",", out = [""]; let quoted = false;
  for (let i = 0; i < l.length; i++) {
    const c = l[i], k = out.length - 1;
    if (quoted && c === '"' && l[i + 1] === '"') { out[k] += c; i++; }   // "" inside quotes is one quote mark
    else if (c === '"' && (quoted || !out[k].trim())) quoted = !quoted;
    else if (c === sep && !quoted) out.push("");
    else out[k] += c;
  }
  return out.map((c) => c.trim());
};
const num = (c) => parseFloat(latin(c || "").replace(/^\s*rs\.?\s*/i, "").replace(/,/g, "")) || 0;
const linesOf = (text) => text.split(/\r?\n/).filter((l) => l.trim());
// The column whose heading is one of these names, or failing that contains one. Exact names come first:
// "WACC Calculated Quantity" contains "wacc".
const finder = (h) => (...names) => {
  for (const n of names) { const i = h.indexOf(n); if (i >= 0) return i; }
  for (const n of names) { const i = h.findIndex((c) => c.includes(n)); if (i >= 0) return i; }
  return -1;
};
const heading = (lines, test) => { const at = lines.findIndex(test); return at < 0 ? null : { col: finder(cells(lines[at]).map((c) => c.toLowerCase())), body: lines.slice(at + 1) }; };

export function normDate(v) {
  const s = latin(String(v || "")).trim(); let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);       // day first, as Nepali brokers print it
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
}

// Both give what was read and the lines that were not, so nothing goes missing without a word.
export function parseHoldings(text) {
  const lines = linesOf(text), h = heading(lines, (l) => /scrip|symbol/i.test(l)), rows = [], bad = [];
  let C = { s: 0, q: 1, w: 2, d: 3 };
  if (h) {
    C = { s: h.col("scrip", "symbol"), q: h.col("wacc calculated quantity", "current balance", "quantity", "balance"), w: h.col("wacc rate", "rate", "wacc"), d: h.col("date") };
    if (C.w === C.q) C.w = -1;
  }
  for (const l of h ? h.body : lines) {
    const c = cells(l), qty = num(c[C.q]), date = normDate(c[C.d]);
    // Without headings "AAA,1,200,505.50" could be 1 share or 1,200: a fourth cell that is not a date says so.
    if (c[C.s] && !/^total/i.test(c[C.s]) && qty > 0 && (h || !c[C.d] || date)) rows.push({ sym: c[C.s].toUpperCase(), qty, wacc: num(c[C.w]), date });
    else if (!/total/i.test(l)) bad.push(l);
  }
  return { rows, bad };
}
export function parseTrades(text) {
  const lines = linesOf(text), h = heading(lines, (l) => /date/i.test(l) && /symbol|scrip|stock/i.test(l)), trades = [], bad = [];
  const C = h ? { d: h.col("trade date", "transaction date", "date"), s: h.col("symbol", "scrip", "stock"), t: h.col("buy/sell", "transaction type", "type", "side"), q: h.col("quantity", "qty", "kitta", "units"), p: h.col("rate", "price") } : { d: 0, s: 1, t: 2, q: 3, p: 4 };
  for (const l of h ? h.body : lines) {
    const c = cells(l), date = normDate(c[C.d]), sym = (c[C.s] || "").toUpperCase(), qty = num(c[C.q]), p = num(c[C.p]);
    const side = /sell|^s$/i.test(c[C.t] || "") ? "sell" : /bonus/i.test(c[C.t] || "") ? "bonus" : "buy";
    if (date && sym && qty > 0 && (side === "bonus" || p > 0)) trades.push({ id: uid(), date, sym, side, qty, price: side === "bonus" ? 100 : p }); else bad.push(l);
  }
  return { trades, bad };
}
