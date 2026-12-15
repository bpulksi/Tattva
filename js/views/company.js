// One company, as the questions an owner asks. Each answer starts with one plain sentence, then the numbers.
import { $, esc, fin, fmt, pct, cls, rs, lakh, store, tradeCost, breakeven, sellNow, addTradingDays, taxPct, TAX, today, iso, sensibleTicket, day } from "../core.js";
import { D, S, daily, idxOn } from "../data.js";
import { FK, SIGNED, MOVES } from "../fields.js";
import { lineChart, strip, bars } from "../charts.js";

const peers = (s, k) => D.stocks.filter((p) => p.sector === s.sector && fin(p[k])).map((p) => p[k]);
function pos(s, k) {          // "higher than 7 of 12 Banking companies", neutral wording
  const v = peers(s, k); if (!fin(s[k]) || v.length < 8) return "";
  return `higher than ${v.filter((x) => x < s[k]).length} of ${v.length - 1} other ${esc(s.sector)} companies`;
}
const val = (s, k) => SIGNED.has(k) ? pct(s[k], FK[k].d) : k === "turnover" ? `Rs ${lakh(s[k])} lakh` : fmt(s[k], FK[k].d);
function rows(s, ks) {
  return `<table class="kv"><tbody>${ks.filter((k) => FK[k]).map((k) => `<tr><th scope="row"><span title="${esc(FK[k].def)}">${esc(FK[k].l)}</span></th><td class="n ${MOVES.has(k) ? cls(s[k]) : ""}">${val(s, k)}</td><td>${strip(peers(s, k), s[k], FK[k].d)}</td><td class="small mute">${pos(s, k)}</td></tr>`).join("")}</tbody></table>`;
}
// Questions to take to the annual report: where accounts usually hide trouble. Lenders and hydropower get their own.
const READ = {
  all: [["Auditor's opinion", "Is it \"qualified\", or is there an \"emphasis of matter\"? Either means the auditor flagged something."],
    ["Related parties", "Loans, purchases or fees paid to directors, promoters or companies they own."],
    ["Cash against profit", "Cash from operations next to profit. Profit without cash, year after year, needs an explanation."],
    ["One-off gains", "Sale of assets, investment gains or write-backs inside this year's profit; they will not repeat."],
    ["Promises not in the totals", "Guarantees given, tax disputes and lawsuits (contingent liabilities)."],
    ["Where the dividend came from", "This year's profit, or reserves built up before? A dividend above profit cannot last."]],
  lender: [["Restructured loans", "Loans rescheduled or restructured can hide bad loans that the NPL figure does not yet show."],
    ["Provisions against bad loans", "Did provisions fall while bad loans rose? That lifts profit for a year."],
    ["Concentration", "Large loans to one group, or a heavy share in one sector (real estate, margin lending)."],
    ["Regulator's notes", "Any penalty or directive from Nepal Rastra Bank mentioned in the report."]],
  hydro: [["Energy sold against contracted", "Generation against the power-purchase agreement, and dry-season shortfalls."],
    ["Project delays and cost overruns", "New projects late or over budget, and how they are being paid for."]],
};
function checklist(sym, s, lender) {
  const done = new Set((store.get("tattva.v2.read", {})[sym]) || []);
  const items = [...READ.all, ...(lender ? READ.lender : []), ...(/hydro/i.test(s.sector) ? READ.hydro : [])];
  return `<ul class="readlist">${items.map(([t, d]) => `<li><label class="check"><input type="checkbox" data-read="${esc(t)}" ${done.has(t) ? "checked" : ""}> <span><b>${esc(t)}.</b> ${esc(d)}</span></label></li>`).join("")}</ul>
  <p class="small mute">Annual reports are on each company's website and in its filings with the regulator.</p>`;
}
// A mistyped or delisted symbol: offer the nearest listed symbols and any company whose name contains the text.
function near(a, b) {   // edit distance, small strings only
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function notFound(sym) {
  const q = sym.toLowerCase(), hits = D.stocks.map((x) => ({ x, d: x.name.toLowerCase().includes(q) && q.length > 2 ? 0 : near(sym, x.sym) - (x.sym.startsWith(sym.slice(0, 2)) ? .5 : 0) }))
    .filter((h) => h.d <= 2).sort((a, b) => a.d - b.d).slice(0, 6);
  return `<h1>No listed company "${esc(sym)}"</h1>
  <p>It may be mistyped, or the company may have merged or delisted; Tattva's data covers companies listed today.</p>
  ${hits.length ? `<p>Did you mean: ${hits.map((h) => `<a href="#c-${esc(h.x.sym)}"><b>${esc(h.x.sym)}</b> ${esc(h.x.name)}</a>`).join(" · ")}</p>` : ""}
  <p><a href="#find">Find a company by its numbers</a>, or type a name in the box at the top.</p>`;
}
const q = (title, answer, body, cannot) => `<section class="q"><h2>${title}</h2><p class="answer">${answer}</p>${body}${cannot ? `<p class="cannot"><b>What this cannot tell you:</b> ${cannot}</p>` : ""}</section>`;

export function renderCompany(v, sym) {
  const s = S[sym];
  if (!s) { v.innerHTML = notFound(sym); return; }
  const fy = (D.fundamentals[sym] || []).slice(-8), lender = fin(s.npl) || fin(s.car), watch = store.get("tattva.v1.watch", []);
  const note = store.get("tattva.v2.notes", {})[sym];

  const earn = !fin(s.eps) ? "No recent profit figure is on file."
    : s.eps < 0 ? `It made a loss of Rs ${fmt(-s.eps, 2)} a share in fiscal year ${esc(s.fy)}.`
    : `It earned Rs ${fmt(s.eps, 2)} a share in fiscal year ${esc(s.fy)}${fin(s.roe) ? `, a return of ${fmt(s.roe, 1)}% on its owners' money` : ""}${fin(s.lossyrs) ? `; ${s.lossyrs} of the last ${s.fyrs || 10} years were losses` : ""}.`;
  const grow = !fin(s.epsg3) ? "Three-year growth cannot be measured (a loss at one end, or too few years)."
    : `Profit per share grew ${pct(s.epsg3, 1)} a year over three years${fin(s.epsg1) ? ` and ${pct(s.epsg1, 1)} last year` : ""}${s.bonus3 ? ". Bonus shares in that time spread profit over more shares, which lowers this figure" : ""}.`;
  const pay = !fin(s.pe) ? "With no profit, there is no P/E to show what you pay for it."
    : `At ${rs(s.price, 1)} you pay Rs ${fmt(s.pe, 1)} for each Rs 1 of last year's profit${fin(s.pe_pct) ? `, ${s.pe_pct <= 33 ? "low" : s.pe_pct >= 67 ? "high" : "middling"} against its own past year-ends (${fmt(s.pe_pct, 0)} of 100, from ${s.pe_n} years)` : ""}.`;
  const out = !fin(s.divyrs) ? "No dividend record is on file."
    : `It paid real cash in ${s.divyrs} of the last ${s.divn || 5} years${s.taxonly ? `; in ${s.taxonly} more, the "cash" only covered the tax on bonus shares` : ""}${fin(s.dy) && s.dy > 0 ? `. Last year's cash dividend is ${fmt(s.dy, 2)}% of today's price, before the 5% tax` : ""}.`;
  const ride = !fin(s.vol1y) ? `It traded on ${fmt(s.traded1y, 0)}% of market days, too rarely for its swings to be measured fairly.`
    : `A typical year swings about ±${fmt(s.vol1y, 0)}%; its worst fall in the past year was ${pct(s.mdd1y, 1)}${fin(s.dd21) ? `, and ${pct(s.dd21, 1)} in the 2021–22 crash` : ""}. When the average stock moves 1%, it has tended to move ${fmt(s.beta1y, 2)}%.`;
  const t0 = sensibleTicket(), q0 = Math.max(10, Math.round(t0 / (s.price || 1)));

  v.innerHTML = `<p class="small"><a href="#find">← Find</a> · ${esc(s.sector)}</p>
  <div class="chead"><div><h1>${esc(s.sym)} <span class="mute">${esc(s.name)}</span></h1>
  <p class="row"><span class="big">${fmt(s.price, 1)}</span><span class="${cls(s.chg)}">${pct(s.chg, 2)} on the day</span></p>
  <p class="small mute">Price of ${day(s.last || D.meta.session)}.${s.fy ? ` Accounts for fiscal year ${esc(s.fy)}` : " No accounts on record"}${D.meta.figures_checked ? `, figures last checked ${day(D.meta.figures_checked)}` : ""}.</p></div>
  <div class="row"><a class="btn" href="#c-${esc(sym)}" id="c-cost">Order cost</a><a class="btn" href="#compare-${esc(sym)}">Compare with…</a><button type="button" id="c-watch" aria-pressed="${watch.includes(sym)}">${watch.includes(sym) ? "★ Watching" : "☆ Watch"}</button>
  <a class="btn" href="#money-sheet?sym=${esc(sym)}">${note ? "Open my sheet" : "Write a before-I-buy sheet"}</a></div></div>
  ${note ? `<p class="note"><b>Your sheet (${note.bucket === "trade" ? "Trade" : "Accumulate"}, ${esc(note.date)}):</b> ${esc(note.why)} <b>Wrong if:</b> ${esc(note.wrong)}</p>` : ""}

  <nav class="jump">${["Earns", "Growing", "You pay", "Pays out", "The ride", "Cost to trade"].concat(lender ? ["Loans"] : [], ["Report"]).map((x, i) => `<a href="#c-${esc(sym)}" data-jump="${i}">${x}</a>`).join("")}</nav>

  ${q("Does it make money?", earn, rows(s, ["eps", "roe", "roe3", "lossyrs"]) + (fy.length ? bars(fy.map((r) => r.eps), fy.map((r) => r.fy), (x) => fmt(x, 1)) + '<p class="small mute">Profit per share by fiscal year (Rs).</p>' : ""), "whether next year's profit will match. One good year, or borrowing, can lift ROE.")}
  ${q("Is it growing?", grow, rows(s, ["epsg3", "epsg1"]), "the future. Past growth in NEPSE often came from a boom year.")}
  ${q("What am I paying?", pay, rows(s, ["pe", "pb", "ey", "pe_pct"]), "whether the price is right. A low P/E can mean the market expects profits to fall.")}
  ${q("Does it pay me?", out, rows(s, ["dy", "divyrs", "taxonly"]) + (fy.length ? bars(fy.map((r) => r.cash), fy.map((r) => r.fy), (x) => fmt(x, 1)) + '<p class="small mute">Cash dividend by fiscal year, % of Rs 100 par.</p>' : ""), "the next dividend. Boards decide each year.")}
  ${q("How rough is the ride?", ride, `<div class="row"><div class="chips" id="c-range">${["1Y", "3Y", "5Y", "All"].map((r) => `<button type="button" class="chip" data-range="${r}" aria-pressed="${r === "3Y"}">${r}</button>`).join("")}</div><span id="c-leg" class="small"></span></div>
    <div class="fig" id="c-chart"><p class="mute">Loading daily prices…</p></div>` + rows(s, ["vol1y", "beta1y", "mdd1y", "dd21", "off_hi", "r1y"]), "the next fall. Calm stretches can end suddenly, and prices are bonus-adjusted, without dividends.")}
  ${q("What does trading it cost?", `About Rs ${lakh(s.turnover)} lakh changes hands on a typical day${fin(s.limdn1y) && s.limdn1y ? `; on ${s.limdn1y} day${s.limdn1y > 1 ? "s" : ""} last year it was stuck at the lower limit, when sellers often could not sell` : ""}. Work out an order below.`,
    rows(s, ["turnover", "traded1y", "limdn1y"]) + ticket(s, q0), "")}
  ${lender ? q("Are its loans being repaid?", `${fin(s.npl) ? `${fmt(s.npl, 2)}% of its loans are not being repaid` : "No bad-loan figure is on file"}${fin(s.car) ? `; its own capital cushion is ${fmt(s.car, 1)}% of risky loans` : ""}.`, rows(s, ["npl", "car"]), "problems not yet reported. Bad loans are often recognised late.") : ""}
  ${q("What to read in its annual report", `Numbers on this page come from the accounts. These notes say how far to trust them. Tick each one as you read it; ticks stay in this browser.`, checklist(sym, s, lender), "whether the accounts are true. Auditors can miss things, and a company can pass every item and still disappoint.")}
  <p class="note">This page describes the company, its history and the cost of trading it. It is not a view on whether to buy or sell it.</p>`;

  // chart
  let dd = null, range = "3Y";
  const draw = () => {
    if (!dd) return;
    const N = { "1Y": 245, "3Y": 735, "5Y": 1225, All: dd.c.length }[range], from = Math.max(0, dd.c.length - N), r = 100 * (dd.c.at(-1) / dd.c[from] - 1);
    // The average stock (equal-weight index) started at the same price, so the gap between the lines is the company's own part.
    const i0 = idxOn(dd.d[from]), avg = dd.d.slice(from).map((d) => { const x = idxOn(d); return i0 && x ? dd.c[from] * x / i0 : null; });
    const ra = i0 && avg.at(-1) ? 100 * (avg.at(-1) / dd.c[from] - 1) : null;
    lineChart($("#c-chart"), [{ v: dd.c.slice(from), c: "var(--ink)", n: sym }, { v: avg, c: "var(--basket)", w: 1.5, dash: 1, n: "Average stock" }],
      dd.d.slice(from).map((d) => N > 300 ? d.slice(0, 4) : d.slice(2, 7)), (v) => "Rs " + fmt(v, v < 100 ? 1 : 0), { full: dd.d.slice(from).map(day) });
    $("#c-leg").innerHTML = `${esc(day(dd.d[from]))} to ${esc(day(dd.d.at(-1)))}: <b>${esc(sym)}</b> <b class="${cls(r)}">${pct(r, 1)}</b>${fin(ra) ? ` · <span class="dash"></span> average stock from the same start <span class="${cls(ra)}">${pct(ra, 1)}</span>` : ""}, both bonus-adjusted`;
  };
  daily(sym).then((j) => { dd = j; draw(); }).catch(() => ($("#c-chart").innerHTML = '<p class="mute">Daily prices did not load.</p>'));
  v.querySelector("#c-range").addEventListener("click", (e) => { const b = e.target.closest("[data-range]"); if (!b) return; range = b.dataset.range; v.querySelectorAll("#c-range button").forEach((x) => x.setAttribute("aria-pressed", x === b)); draw(); });
  v.querySelector(".jump").addEventListener("click", (e) => { const a = e.target.closest("[data-jump]"); if (!a) return; e.preventDefault(); v.querySelectorAll("section.q")[+a.dataset.jump]?.scrollIntoView({ behavior: "smooth" }); });
  v.querySelector(".readlist").addEventListener("change", (e) => {
    const t = e.target.dataset.read; if (!t) return;
    const all = store.get("tattva.v2.read", {}), set = new Set(all[sym] || []);
    e.target.checked ? set.add(t) : set.delete(t); all[sym] = [...set]; if (!all[sym].length) delete all[sym];
    store.set("tattva.v2.read", all);
  });
  $("#c-cost").addEventListener("click", (e) => { e.preventDefault(); v.querySelector(".ticket")?.scrollIntoView({ behavior: "smooth", block: "center" }); $("#t-qty")?.focus({ preventScroll: true }); });
  $("#c-watch").addEventListener("click", () => {
    let w = store.get("tattva.v1.watch", []); w = w.includes(sym) ? w.filter((x) => x !== sym) : [...w, sym]; store.set("tattva.v1.watch", w);
    $("#c-watch").setAttribute("aria-pressed", w.includes(sym)); $("#c-watch").textContent = w.includes(sym) ? "★ Watching" : "☆ Watch";
  });
  const sync = () => {
    const side = $("#t-side").value, n = +$("#t-qty").value || 0, p = +$("#t-px").value || 0, a = n * p, band = D.meta.band || .15;
    $("#t-sell").hidden = side !== "sell";
    if (!(n > 0 && p > 0)) { $("#t-out").innerHTML = '<p class="mute">Enter shares and a price.</p>'; return; }
    const c = tradeCost(a), lo = s.price * (1 - band), hi = s.price * (1 + band), share = s.turnover ? 100 * a / s.turnover : null;
    const L = [`Order value ${rs(a)}; commission, SEBON fee and DP charge ${rs(c, 2)} (${fmt(100 * c / a, 2)}%).`,
      `Next session's allowed range: ${rs(lo, 1)} to ${rs(hi, 1)} (±${fmt(100 * band, 0)}% since ${day(D.meta.band_since)}).${p < lo || p > hi ? " <b>Your price is outside it.</b>" : ""}`,
      share != null ? `That is ${fmt(share, 1)}% of a typical day${share > 5 ? ": big enough to move a thin stock's price, or fill only in part" : ""}.` : "",
      n < 10 ? "Under 10 shares is an odd lot, traded separately and less easily." : "", `Settles on ${day(addTradingDays(2))} (T+2; holidays move it).`];
    if (side === "buy") {
      const d = new Date(); d.setDate(d.getDate() + 366);
      L.push(`To get your money back after selling, the price must reach ${rs(p * (1 + breakeven(a) / 100), 2)} (${pct(breakeven(a), 2)}).`,
        `Gains tax at today's rates: ${taxPct(TAX.short)} if sold within 365 days, ${taxPct(TAX.long)} from ${day(iso(d))}.`);
    } else {
      const w = +$("#t-wacc").value, dt = $("#t-date").value;
      if (w > 0) { const days = dt ? Math.round((new Date(today) - new Date(dt)) / 864e5) : 400, r = sellNow(p, n, w, days);
        L.push(`You would receive ${rs(r.net)} after costs and ${rs(r.tax)} gains tax${dt ? "" : " (assuming held over a year)"}.`);
        if (dt && days <= 365 && r.gain > 0) L.push(`Waiting ${366 - days} more days would mean about ${rs(r.gain * (TAX.short - TAX.long))} less tax at this price.`);
      } else L.push("Add your cost per share (WACC) to see the tax and what you receive.");
    }
    $("#t-out").innerHTML = "<ul>" + L.filter(Boolean).map((x) => `<li>${x}</li>`).join("") + "</ul>";
  };
  ["t-side", "t-qty", "t-px", "t-wacc", "t-date"].forEach((id) => $("#" + id).addEventListener("input", sync)); sync();
}

function ticket(s, q0) {
  return `<div class="ticket"><div class="row"><select id="t-side" aria-label="Buy or sell"><option value="buy">Buy</option><option value="sell">Sell</option></select>
  <label>Shares <input id="t-qty" type="number" min="1" value="${q0}" style="width:90px"></label><label>Price <input id="t-px" type="number" step="0.1" value="${s.price}" style="width:100px"></label></div>
  <div class="row" id="t-sell" hidden><label>My cost per share <input id="t-wacc" type="number" step="any" style="width:100px"></label><label>Bought on <input id="t-date" type="date"></label></div>
  <div id="t-out"></div></div>`;
}
