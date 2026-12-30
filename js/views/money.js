// My money: the plan, the before-I-buy sheet, holdings, the trade journal and the monthly review.
// Everything here is kept in this browser only.
import { $, esc, fin, fmt, pct, cls, rs, store, uid, today, daysSince, tradeCost, sellNow, breakeven, netAfter, taxRate, TAX, taxPct, sensibleTicket, iso, day, rsd, downloadICS, downloadText, downloadCSV, emptyState } from "../core.js";
import { D, S, idxOn, isPublic } from "../data.js";
import { renderCosts, renderIssue, renderTip } from "./public.js";

// ---------------------------------------------------------------- state
export const plan = () => ({ monthly: 0, fund: false, debt: false, trade: 10, ...store.get("tattva.v2.plan", {}) });
export const notes = () => store.get("tattva.v2.notes", {});
let PF = store.get("tattva.v1.portfolios", null) || [{ id: uid(), name: "My portfolio", h: [] }];
let activePF = store.get("tattva.v1.active", PF[0].id);
const savePF = () => { store.set("tattva.v1.portfolios", PF); store.set("tattva.v1.active", activePF); };
let TR = store.get("tattva.v1.trades", []);
const saveTR = () => store.set("tattva.v1.trades", TR);

function holdingRows(p) {
  return p.h.map((x) => {
    const s = S[x.sym], price = s?.price, value = fin(price) ? price * x.qty : null, cost = x.wacc * x.qty, days = daysSince(x.date);
    const sell = fin(price) ? sellNow(price, x.qty, x.wacc, days ?? 400) : null;
    const toLong = days != null && days <= 365 ? 366 - days : 0;
    return { ...x, price, value, cost, pl: fin(value) && cost ? 100 * (value / cost - 1) : null, chg: s?.chg, net: sell?.net, days, toLong,
      save: sell && toLong && sell.gain > 0 ? sell.gain * (TAX.short - TAX.long) : 0, exit: sell && value ? 100 * (sell.cost + sell.tax) / value : null,
      bucket: notes()[x.sym]?.bucket };
  });
}
export const holdingsAll = () => PF.flatMap(holdingRows);

// ---------------------------------------------------------------- parsing pasted exports
const split = (l) => l.match(/("([^"]|"")*"|[^,\t]+|(?<=,)(?=,))/g)?.map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim()) || [];
function colFinder(h) {
  return (...names) => { for (const n of names) { const i = h.indexOf(n); if (i >= 0) return i; }
    for (const n of names) { const i = h.findIndex((c) => c.includes(n)); if (i >= 0) return i; } return -1; };
}
function parseHoldings(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean), out = [];
  const hi = lines.findIndex((l) => /scrip|symbol/i.test(l));
  if (hi >= 0) {           // a MeroShare export. "WACC Calculated Quantity" contains "wacc", so exact names come first.
    const col = colFinder(split(lines[hi]).map((c) => c.toLowerCase()));
    const cs = col("scrip", "symbol"), cq = col("wacc calculated quantity", "current balance", "quantity", "balance");
    let cw = col("wacc rate", "rate", "wacc"); const cd = col("date"); if (cw === cq) cw = -1;
    for (const l of lines.slice(hi + 1)) { const c = split(l); const q = parseFloat((c[cq] || "").replace(/,/g, "")); if (c[cs] && q > 0) out.push({ sym: c[cs].toUpperCase(), qty: q, wacc: parseFloat((c[cw] || "").replace(/,/g, "")) || 0, date: (c[cd] || "").slice(0, 10) }); }
  } else for (const l of lines) { const c = split(l); const q = parseFloat(c[1]); if (c[0] && q > 0) out.push({ sym: c[0].toUpperCase(), qty: q, wacc: parseFloat(c[2]) || 0, date: (c[3] || "").slice(0, 10) }); }
  return out;
}
function normDate(v) {
  const s = String(v || "").trim(); let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);       // day first, as Nepali brokers print it
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
}
function parseTrades(text) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean), out = [], bad = [];
  const hi = lines.findIndex((l) => /date/i.test(l) && /symbol|scrip|stock/i.test(l));
  let C = { d: 0, s: 1, t: 2, q: 3, p: 4 }, body = lines;
  if (hi >= 0) {
    const col = colFinder(split(lines[hi]).map((c) => c.toLowerCase()));
    C = { d: col("trade date", "transaction date", "date"), s: col("symbol", "scrip", "stock"), t: col("buy/sell", "transaction type", "type", "side"), q: col("quantity", "qty", "kitta", "units"), p: col("rate", "price") };
    body = lines.slice(hi + 1);
  }
  for (const l of body) {
    const c = split(l), date = normDate(c[C.d]), sym = (c[C.s] || "").toUpperCase(), q = parseFloat((c[C.q] || "").replace(/,/g, ""));
    const side = /sell|^s$/i.test(c[C.t] || "") ? "sell" : /bonus/i.test(c[C.t] || "") ? "bonus" : "buy";
    const p = parseFloat((c[C.p] || "").replace(/,/g, ""));
    if (date && sym && q > 0 && (side === "bonus" || p > 0)) out.push({ id: uid(), date, sym, side, qty: q, price: side === "bonus" ? 100 : p }); else bad.push(l);
  }
  return { trades: out, bad };
}

// ---------------------------------------------------------------- journal maths (first in, first out)
function runJournal(trades) {
  const lots = {}, closed = [], warn = [];
  const order = [...trades].sort((a, b) => a.date.localeCompare(b.date) || (a.side === "sell") - (b.side === "sell"));
  for (const t of order) {
    if (t.side !== "sell") { const fee = t.side === "bonus" ? 0 : tradeCost(t.qty * t.price); (lots[t.sym] ||= []).push({ date: t.date, qty: t.qty, unit: t.price + fee / t.qty, bonus: t.side === "bonus" }); continue; }
    let left = t.qty; const sc = tradeCost(t.qty * t.price);
    while (left > 1e-9 && (lots[t.sym] || []).length) {
      const l = lots[t.sym][0], q = Math.min(left, l.qty), cost = q * l.unit, proceeds = q * t.price - sc * q / t.qty;
      const days = Math.round((new Date(t.date) - new Date(l.date)) / 864e5), gain = proceeds - cost, tax = Math.max(gain, 0) * taxRate(days);
      const i0 = idxOn(l.date), i1 = idxOn(t.date), g = i0 && i1 ? i1 / i0 - 1 : null;
      closed.push({ sym: t.sym, buy: l.date, sell: t.date, q, cost, net: gain - tax, tax, days, bonus: l.bonus, mktNet: g == null ? null : netAfter(cost, g, days) });
      l.qty -= q; left -= q; if (l.qty <= 1e-9) lots[t.sym].shift();
    }
    if (left > 1e-9) warn.push(`${t.sym} on ${day(t.date)}: sold ${fmt(left, 0)} more shares than the journal shows bought. Add the earlier purchase.`);
  }
  const last = D.index.at(-1);
  const open = Object.entries(lots).flatMap(([sym, ls]) => ls.map((l) => {
    const px = S[sym]?.price, days = daysSince(l.date), cost = l.qty * l.unit, i0 = idxOn(l.date), g = i0 ? last[1] / i0 - 1 : null;
    return { sym, buy: l.date, q: l.qty, cost, days, net: fin(px) ? sellNow(px, l.qty, l.unit, days).profit : null, mktNet: g == null ? null : netAfter(cost, g, days) };
  }));
  return { closed, open, warn };
}
const sum = (xs, k) => xs.reduce((a, x) => a + (x[k] || 0), 0);

// ---------------------------------------------------------------- views
const ALL = [["money", "Plan"], ["money-tip", "Got a tip?"], ["money-sheet", "Before I buy"], ["money-costs", "Costs"], ["money-issue", "Bonus and rights"], ["money-holdings", "Holdings"], ["money-journal", "Trades"], ["money-review", "Monthly review"], ["money-backup", "Backup"]];
// The public edition has no prices, so it keeps the tabs that run on the reader's own numbers only.
const PUBLIC_TABS = new Set(["money", "money-tip", "money-sheet", "money-costs", "money-issue", "money-backup"]);
export function renderMoney(v, h) {
  const TABS = isPublic() ? ALL.filter(([k]) => PUBLIC_TABS.has(k)) : ALL;
  const tab = TABS.find(([k]) => k === h) ? h : "money";
  v.innerHTML = `<nav class="subtabs" aria-label="My money">${TABS.map(([k, l]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ""}>${l}</a>`).join("")}</nav><div id="mbody"></div>`;
  ({ money: planView, "money-tip": renderTip, "money-sheet": sheetView, "money-costs": renderCosts, "money-issue": renderIssue, "money-holdings": holdingsView, "money-journal": journalView, "money-review": reviewView, "money-backup": backupView })[tab]($("#mbody"));
}

// The form is drawn once and only the heading and the results below it change, while the reader types. Redrawing it on
// "change" lost the next click: leaving the amount box fires "change" between the press and the release (lesson 69).
function planView(el) {
  const p = plan();
  el.innerHTML = `<h1></h1>
  <p class="printonly small">Printed ${esc(day(today))} from Tattva. Prices as of ${esc(day(D.meta.session))}.</p>
  <p class="lede">A plan written down before the market moves is what stops a fall from becoming a panic sale. Nothing here leaves this browser.</p>
  <div class="form">
    <label>How much can you invest each month without touching money you need? <span class="row"><span>Rs</span><input id="p-month" type="number" min="0" step="500" value="${p.monthly || ""}" placeholder="e.g. 20000"></span></label>
    <label class="check"><input type="checkbox" id="p-fund" ${p.fund ? "checked" : ""}> I keep at least six months of expenses in the bank, outside shares.</label>
    <label class="check"><input type="checkbox" id="p-debt" ${p.debt ? "checked" : ""}> I have no credit-card or personal-loan debt, and I will not borrow to buy shares.</label>
    <label>Share for short-term trading: <b id="p-trade-v">${p.trade}%</b><input id="p-trade" type="range" min="0" max="20" step="5" value="${p.trade}">
      <span class="small mute">Ten years of NEPSE tests found no short-term method that beat holding after costs. If you trade, keep it small and call it tuition.</span></label>
  </div><div id="p-out"></div>`;
  const save = () => { store.set("tattva.v2.plan", { monthly: Math.max(0, +$("#p-month").value || 0), fund: $("#p-fund").checked, debt: $("#p-debt").checked, trade: +$("#p-trade").value }); planShow(el); };
  $("#p-month").addEventListener("input", save); $("#p-fund").addEventListener("change", save); $("#p-debt").addEventListener("change", save);
  $("#p-trade").addEventListener("input", (e) => { $("#p-trade-v").textContent = e.target.value + "%"; save(); });
  planShow(el);
}
function planShow(el) {
  const p = plan(), t = sensibleTicket(), acc = p.monthly * (1 - p.trade / 100), trd = p.monthly * p.trade / 100;
  const ready = p.fund && p.debt;
  el.querySelector("h1").innerHTML = p.monthly ? `${rs(p.monthly)} a month, ${100 - p.trade}% to keep for years` : "Set your plan: it takes two minutes";
  $("#p-out").innerHTML = p.monthly ? `<h2>What the plan means</h2>
  <p class="noprint"><button type="button" onclick="print()">Print my plan</button> <span class="small mute">One page to keep by your desk. Printing uses no server; nothing leaves this browser.</span></p>
  ${!ready ? `<p class="note"><b>First things first.</b> ${!p.fund ? "Build the emergency fund before buying shares: a fall in the market and a sudden bill at the same time forces a sale at the worst price. " : ""}${!p.debt ? "Pay off high-interest debt first: it costs more than shares have returned." : ""}</p>` : ""}
  <div class="kpis"><div><b>${rs(acc)}</b><span>a month to <b>Accumulate</b>: companies you mean to hold for years</span></div>
  <div><b>${rs(trd)}</b><span>a month to <b>Trade</b>: the small part you may buy and sell</span></div>
  <div><b>${rs(t)}</b><span>smallest order where costs stay under 1% for a buy and a sell</span></div>
  <div><b>${acc >= t ? Math.max(1, Math.floor(acc / t)) : 0}</b><span>companies you can add a month at that size${acc < t ? `; or save ${Math.ceil(t / Math.max(acc, 1))} months for one order` : ""}</span></div></div>
  <h2>Rules the evidence supports</h2>
  <ol class="rules">
    <li><b>Buy on the day the money arrives.</b> Waiting for a dip cost about 0.44% a purchase over ten years.</li>
    <li><b>Hold past 365 days.</b> Gains tax falls from ${taxPct(TAX.short)} to ${taxPct(TAX.long)} (rates since ${day(TAX.since)}).</li>
    <li><b>Spread it out.</b> Aim for at least eight to ten companies in different sectors over time. One company falling 50% should not sink the plan.</li>
    <li><b>Fill a sheet before every buy.</b> Why you are buying, what would prove you wrong, and the most you accept losing. <a href="#money-sheet">Open the sheet</a></li>
    <li><b>Decide sell rules in advance.</b> Sell when what would prove you wrong happens, not when the price scares you.</li>
    <li><b>Review once a month, change rules once a year.</b> Every October, re-run your rules on <a href="#test">past years</a>.</li>
  </ol>` : "";
}

// Conditions written before buying, checked against the latest data every day. "Met" is a fact about the numbers;
// what to do about it stays the reader's decision. Each returns a sentence with today's figure, or null.
const CONDS = {
  loss: { l: "A loss year (latest profit per share below zero)", test: (s) => fin(s.eps) && s.eps < 0 ? `latest EPS is Rs ${fmt(s.eps, 2)}` : null },
  npl: { l: "Bad loans (NPL) above", unit: "%", def: 5, lender: 1, test: (s, v) => fin(s.npl) && s.npl > v ? `NPL is ${fmt(s.npl, 2)}%` : null },
  pe: { l: "P/E above", unit: "", def: 30, test: (s, v) => fin(s.pe) && s.pe > v ? `P/E is ${fmt(s.pe, 1)}` : null },
  nodiv: { l: "No cash dividend (yield is zero)", test: (s) => fin(s.dy) && s.dy === 0 ? "cash dividend yield is 0" : null },
  limit: { l: "My loss limit is reached", test: (s, v, n) => {
    const q = n.amt && n.px ? Math.floor(n.amt / n.px) : 0, lost = q * (n.px - s.price);
    return n.loss && q && lost >= n.loss ? `down about ${rs(lost)} on ${q} shares` : null; } },
};
export function metConds(sym, n) {
  const s = S[sym]; if (!s || !n.conds) return [];
  return n.conds.map((c) => { const C = CONDS[c.k], m = C && C.test(s, c.v, n); return m ? `${C.l}${C.unit !== undefined ? ` ${c.v}${C.unit}` : ""}: ${m}` : null; }).filter(Boolean);
}

function sheetView(el) {
  const N = notes(), pre = (location.hash.split("?sym=")[1] || "").toUpperCase();
  const due = (n) => n.review && n.review <= today;
  const rev = new Date(); rev.setMonth(rev.getMonth() + 6);
  el.innerHTML = `<h1>Before I buy: write it down first</h1>
  <p class="lede">Professional investors write a short note before every purchase. It turns a feeling into a decision you can check later, and it tells you in advance when to sell.</p>
  <div class="form">
    <div class="row"><label>Company <input id="n-sym" list="n-syms" value="${esc(pre)}" placeholder="Symbol" style="width:120px"></label><datalist id="n-syms">${D.stocks.map((s) => `<option value="${esc(s.sym)}">`).join("")}</datalist>
    <label>Bucket <select id="n-bucket"><option value="accumulate">Accumulate (years)</option><option value="trade">Trade (short term)</option></select></label>
    <label>Amount Rs <input id="n-amt" type="number" step="1000" value="${sensibleTicket()}" style="width:120px"></label></div>
    <label>Why am I buying it? In one or two sentences, in my own words. <textarea id="n-why" rows="2" placeholder="e.g. Profits have grown for five years and the price is lower than its own past P/E."></textarea></label>
    <label>What would prove me wrong? <textarea id="n-wrong" rows="2" placeholder="e.g. A loss year, NPL above 5%, or the dividend stops."></textarea></label>
    <fieldset class="conds"${isPublic() ? " hidden" : ""}><legend>Also check these against the data every day</legend>
      ${Object.entries(CONDS).map(([k, c]) => `<label class="check${c.lender ? " lender" : ""}"><input type="checkbox" data-cond="${k}"><span>${esc(c.l)}${c.unit !== undefined ? ` <input type="number" step="any" data-condv="${k}" value="${c.def}" aria-label="${esc(c.l)} value" style="width:70px">${c.unit}` : ""}</span></label>`).join("")}
      <p class="small mute">When one is met, this sheet and Today say so. They will not tell you what to do about it.</p></fieldset>
    <div class="row"><label>Most I accept losing, Rs <input id="n-loss" type="number" step="500" style="width:120px"></label><label>Review on <input id="n-rev" type="date" value="${iso(rev)}"></label></div>
    <div id="n-calc" class="small"></div>
    <div class="row"><button class="solid" id="n-save" type="button">Save the sheet</button><span id="n-msg" class="small mute" role="status"></span></div>
  </div>
  <h2>My sheets</h2>
  ${Object.keys(N).length ? `<div class="tablewrap"><table class="cards"><thead><tr><th>Company</th><th>Bucket</th><th>Why</th><th>What would prove me wrong</th><th>Checks</th><th class="n">Since written</th><th>Review</th><th></th></tr></thead><tbody>
  ${Object.entries(N).map(([sym, n]) => { const s = S[sym], ch = s && n.px ? 100 * (s.price / n.px - 1) : null;
    return `<tr><td><a class="sym" href="#c-${esc(sym)}">${esc(sym)}</a></td><td>${n.bucket === "trade" ? "Trade" : "Accumulate"}</td><td class="wrap">${esc(n.why)}</td><td class="wrap">${esc(n.wrong)}</td><td class="wrap">${(() => { const m = metConds(sym, n); return !n.conds?.length ? '<span class="mute">—</span>' : m.length ? m.map((x) => `<b class="flag">met</b> ${esc(x)}`).join("<br>") : `<span class="mute">${n.conds.length} not met</span>`; })()}</td><td class="n ${cls(ch)}">${pct(ch, 1)}</td><td>${esc(n.review ? day(n.review) : "—")}${due(n) ? ' <b class="flag">due</b>' : ""}</td><td><button type="button" class="small" data-nedit="${esc(sym)}">Edit</button> <button type="button" class="x" data-ndel="${esc(sym)}" aria-label="Delete ${esc(sym)}">×</button></td></tr>`; }).join("")}</tbody></table></div>
  <p class="small mute">"Since written" is the price change since you wrote the sheet, before costs and dividends.</p>` : emptyState({ icon: "sheet", title: "No sheets yet", text: "Write why you are buying and what would prove you wrong before each purchase.", action: '<button type="button" class="solid" data-focus-form="n-sym">Write my first sheet</button>' })}`;
  const calc = () => {
    const s = S[$("#n-sym").value.trim().toUpperCase()], a = +$("#n-amt").value;
    if (!s || !(a > 0)) { $("#n-calc").innerHTML = ""; return; }
    el.querySelectorAll(".conds .lender").forEach((x) => (x.hidden = !(fin(s.npl) || fin(s.car))));
    const q = Math.floor(a / s.price), loss = +$("#n-loss").value;
    if (q < 1) { $("#n-calc").innerHTML = `<p>That is less than the price of one share of ${esc(s.sym)}, ${rs(s.price, 1)}.</p>`; return; }
    $("#n-calc").innerHTML = `<p>${q} shares of ${esc(s.sym)} at ${rs(s.price, 1)}. Buying costs ${rs(tradeCost(q * s.price), 0)}; the price must rise ${pct(breakeven(q * s.price), 2)} before a sale returns your money.
    ${fin(s.mdd1y) ? ` Its worst fall in the past year was ${pct(s.mdd1y, 1)}: on this order that is about ${rs(Math.abs(s.mdd1y) / 100 * q * s.price)}.` : ""}
    ${loss > 0 ? ` You accept losing ${rs(loss)}, a fall of ${fmt(100 * loss / (q * s.price), 1)}%.` : ""}</p>`;
  };
  const loadSheet = (sym) => {
    const n = N[sym]; if (!n) return;
    $("#n-sym").value = sym; $("#n-bucket").value = n.bucket || "accumulate";
    $("#n-amt").value = n.amt || sensibleTicket(); $("#n-why").value = n.why || ""; $("#n-wrong").value = n.wrong || "";
    $("#n-loss").value = n.loss || ""; $("#n-rev").value = n.review || iso(rev);
    el.querySelectorAll("[data-cond]").forEach((cb) => {
      const c = (n.conds || []).find((x) => x.k === cb.dataset.cond); cb.checked = !!c;
      const v = el.querySelector(`[data-condv="${cb.dataset.cond}"]`); if (v && c && c.v !== undefined) v.value = c.v;
    });
    calc(); $("#n-msg").textContent = `Editing ${sym}.`;
  };
  ["n-sym", "n-amt", "n-loss"].forEach((id) => $("#" + id).addEventListener("input", calc));
  if (pre && N[pre]) loadSheet(pre); else calc();
  el.onclick = (e) => {
    const ff = e.target.closest("[data-focus-form]");
    if (ff) { const t = $("#" + ff.dataset.focusForm); t?.scrollIntoView({ block: "center" }); t?.focus({ preventScroll: true }); return; }
    const ed = e.target.closest("[data-nedit]");
    if (ed) { loadSheet(ed.dataset.nedit); $("#n-why").focus(); return; }
    const dl = e.target.closest("[data-ndel]");
    if (dl) { const all = notes(); delete all[dl.dataset.ndel]; store.set("tattva.v2.notes", all); sheetView(el); return; }
    if (e.target.closest("#n-save")) {
      const sym = $("#n-sym").value.trim().toUpperCase(), why = $("#n-why").value.trim(), wrong = $("#n-wrong").value.trim();
      if (!S[sym] && !(isPublic() && /^[A-Z0-9]{2,10}$/.test(sym))) return ($("#n-msg").textContent = "Choose a listed company.");
      if (!why || !wrong) return ($("#n-msg").textContent = "Write both why, and what would prove you wrong. That second answer is the point of the sheet.");
      const conds = [...el.querySelectorAll("[data-cond]:checked")].filter((x) => !x.closest("[hidden]")).map((x) => {
        const v = el.querySelector(`[data-condv="${x.dataset.cond}"]`); return v ? { k: x.dataset.cond, v: +v.value } : { k: x.dataset.cond }; });
      if (conds.some((c) => c.k === "limit") && !(+$("#n-loss").value > 0)) return ($("#n-msg").textContent = "To check a loss limit, write the most you accept losing.");
      const all = notes(), prev = all[sym];
      all[sym] = { bucket: $("#n-bucket").value, why, wrong, loss: +$("#n-loss").value || null, amt: +$("#n-amt").value || null, conds, review: $("#n-rev").value, date: prev?.date || today, px: prev?.px ?? S[sym]?.price ?? null };
      store.set("tattva.v2.notes", all); sheetView(el);
    }
  };
}

function holdingsView(el, msg = "") {
  const p = PF.find((x) => x.id === activePF) || PF[0]; activePF = p.id;
  const rows = holdingRows(p), tv = sum(rows, "value"), tc = sum(rows, "cost"), tn = sum(rows, "net");
  const all = holdingsAll(), hv = sum(all, "value"), by = {};
  for (const r of all) by[r.sym] = (by[r.sym] || 0) + (r.value || 0);
  const top = Object.entries(by).sort((a, b) => b[1] - a[1]), hhi = hv ? top.reduce((a, [, x]) => a + (x / hv) ** 2, 0) : 0;
  el.innerHTML = `<h1>${hv ? `Worth ${rs(hv)} at the last close, spread like ${fmt(hhi ? 1 / hhi : 0, 1)} equal holdings` : "Add what you own"}</h1>
  <p class="lede">One portfolio for each demat account you look after: each is its own taxpayer with its own tax clock.</p>
  <div class="chips">${PF.map((q) => `<button type="button" class="chip" data-pf="${esc(q.id)}" aria-pressed="${q.id === p.id}">${esc(q.name)}</button>`).join("")}
  <input id="pf-new" aria-label="New portfolio name" placeholder="New portfolio name" style="width:180px"><button type="button" id="pf-add">Add</button></div>
  <div class="kpis"><div><b>${rs(tv)}</b><span>${esc(p.name)}: value</span></div><div><b class="${cls(tv - tc)}">${pct(tc ? 100 * (tv / tc - 1) : null, 1)}</b><span>on cost ${rs(tc)}</span></div>
  <div><b>${rs(tn)}</b><span>if sold today, after costs and gains tax</span></div><div><b>${top[0] && hv ? fmt(100 * top[0][1] / hv, 0) + "%" : "—"}</b><span>in the largest holding${top[0] ? ` (${esc(top[0][0])})` : ""}</span></div></div>
  ${rows.length ? `<div class="tablewrap"><table class="cards"><thead><tr><th>Company</th><th>Bucket</th><th class="n">Shares</th><th class="n">Cost (WACC)</th><th class="n">Price</th><th class="n">Value</th><th class="n">Gain</th><th class="n">Net if sold today</th><th class="n">Lower tax in</th><th></th></tr></thead>
  <tbody>${rows.map((r, i) => `<tr><td><a class="sym" href="#c-${esc(r.sym)}">${esc(r.sym)}</a>${S[r.sym] ? "" : ' <span class="small mute">no price</span>'}</td><td>${r.bucket ? (r.bucket === "trade" ? "Trade" : "Accumulate") : '<a class="small" href="#money-sheet?sym=' + esc(r.sym) + '">add sheet</a>'}</td><td class="n">${fmt(r.qty, 0)}</td><td class="n">${fmt(r.wacc, 2)}</td><td class="n">${fmt(r.price, 1)}</td><td class="n">${fmt(r.value, 0)}</td><td class="n ${cls(r.pl)}">${pct(r.pl, 1)}</td><td class="n">${fmt(r.net, 0)}</td><td class="n">${r.days == null ? "no date" : r.toLong ? r.toLong + " days" : "now"}</td><td><button type="button" data-rm="${i}" aria-label="Remove ${esc(r.sym)}">×</button></td></tr>`).join("")}</tbody></table></div>`
    : emptyState({ icon: "chart", title: "No holdings yet", text: "Add one below or paste a MeroShare export.", action: '<button type="button" class="solid" data-focus-add="h-sym">Add a holding</button>' })}
  <p class="small mute">Gains tax uses the buy date when given (${taxPct(TAX.short)} up to 365 days, ${taxPct(TAX.long)} after); without a date it assumes over a year.${rows.length ? ' <button type="button" id="h-csv" class="small">Download CSV</button>' : ""}</p>
  <h2>Add a holding</h2><div class="row"><input id="h-sym" aria-label="Company symbol" list="h-syms" placeholder="Symbol" style="width:110px"><datalist id="h-syms">${D.stocks.map((s) => `<option value="${esc(s.sym)}">`).join("")}</datalist>
  <input id="h-qty" aria-label="Number of shares" type="number" placeholder="Shares" style="width:100px"><input id="h-wacc" aria-label="Average cost per share (WACC), rupees" type="number" step="any" placeholder="WACC (Rs)" style="width:110px"><input id="h-date" type="date" aria-label="Buy date"><button type="button" class="solid" id="h-add">Add</button></div>
  <p id="h-msg" class="small mute" role="status">${esc(msg)}</p>
  <details><summary>Paste a MeroShare export</summary><textarea id="imp" aria-label="Paste holdings from Meroshare (CSV)" rows="4" placeholder="Scrip,WACC Calculated Quantity,WACC Rate&#10;NABIL,100,520.5"></textarea><button type="button" id="imp-go">Add to ${esc(p.name)}</button></details>
  <details><summary>Back up or restore</summary><p class="small mute">This box holds this portfolio list only. To keep everything (plan, sheets, rules, trades) in one file, use <a href="#money-backup">Backup</a>.</p><textarea id="bk" aria-label="Portfolio data as text" rows="3">${esc(JSON.stringify(PF))}</textarea>
  <div class="row"><button type="button" id="bk-restore">Restore from the box</button><button type="button" id="pf-del">Delete ${esc(p.name)}</button><span id="bk-msg" class="small mute"></span></div></details>`;
  el.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.focusAdd) { const t = $("#" + b.dataset.focusAdd); t?.scrollIntoView({ block: "center" }); t?.focus({ preventScroll: true }); return; }
    if (b.dataset.pf) { activePF = b.dataset.pf; savePF(); holdingsView(el); }
    else if (b.id === "pf-add") { const n = $("#pf-new").value.trim(); if (!n) { $("#h-msg").textContent = "Enter a name for the new portfolio."; $("#pf-new").focus(); return; } const q = { id: uid(), name: n, h: [] }; PF.push(q); activePF = q.id; savePF(); holdingsView(el, `Added portfolio "${n}".`); }
    else if (b.dataset.rm) { p.h.splice(+b.dataset.rm, 1); savePF(); holdingsView(el); }
    else if (b.id === "h-add") { const sym = $("#h-sym").value.trim().toUpperCase(), qty = +$("#h-qty").value; if (!sym || !(qty > 0)) { $("#h-msg").textContent = "Enter a company symbol and a share count above zero."; return; } p.h.push({ sym, qty, wacc: +$("#h-wacc").value || 0, date: $("#h-date").value }); savePF(); holdingsView(el, `Added ${fmt(qty, 0)} shares of ${sym}.`); }
    else if (b.id === "imp-go") { const got = parseHoldings($("#imp").value); if (!got.length) { $("#h-msg").textContent = "No holdings found in the pasted text. Check the columns and try again."; return; } p.h.push(...got); savePF(); holdingsView(el, `Added ${got.length} holding(s) to ${p.name}.`); }
    else if (b.id === "bk-restore") { try { const v = JSON.parse($("#bk").value); if (!Array.isArray(v) || !v.every((x) => x.id && Array.isArray(x.h))) throw 0; PF = v; activePF = PF[0].id; savePF(); holdingsView(el); } catch (err) { $("#bk-msg").textContent = "That is not a Tattva backup."; } }
    else if (b.id === "h-csv") {
      downloadCSV(`tattva-${D.meta.session}-holdings-${p.name.toLowerCase().replace(/\W+/g, "-") || "portfolio"}.csv`, [
        [`Tattva holdings (${p.name}), prices to ${D.meta.session}. Kept in your browser only.`],
        ["Symbol", "Bucket", "Shares", "WACC", "Buy date", "Price", "Value", "Gain %", "Net if sold today"],
        ...rows.map((r) => [r.sym, r.bucket || "", r.qty, r.wacc, r.date || "", r.price ?? "", r.value ?? "", r.pl ?? "", r.net ?? ""])]);
    }
    else if (b.id === "pf-del") { if (PF.length === 1) PF[0].h = []; else { PF = PF.filter((x) => x.id !== activePF); activePF = PF[0].id; } savePF(); holdingsView(el); }
  };
}

function journalView(el, msg = "") {
  const r = runJournal(TR), n = r.closed.length, net = sum(r.closed, "net"), mkt = sum(r.closed.filter((c) => c.mktNet != null), "mktNet");
  el.innerHTML = `<h1>${!n ? "Record your trades to see whether your choices beat the average stock" : `${n} closed trade${n > 1 ? "s" : ""}: ${net >= 0 ? "made" : "lost"} ${rs(Math.abs(net))}; the average stock, same days, ${mkt >= 0 ? "made" : "lost"} ${rs(Math.abs(mkt))}`}</h1>
  <p class="lede">Each sale is matched first-in, first-out, charged every cost and the gains tax for its holding period, and set against the average NEPSE stock over exactly the same days.</p>
  ${n ? `<p class="small mute">${n < 30 ? `${n} trade${n > 1 ? "s are" : " is"} too few to tell skill from luck; wait for about 30.` : "Thirty or more trades: enough to start reading the difference, still not proof."} Cash dividends are left out on both sides.</p>` : ""}
  ${msg ? `<p class="note">${esc(msg)}</p>` : ""}${r.warn.map((w) => `<p class="note">${esc(w)}</p>`).join("")}
  ${n ? `<div class="tablewrap"><table class="cards"><thead><tr><th>Company</th><th>Bought</th><th>Sold</th><th class="n">Days</th><th class="n">Net after costs and tax</th><th class="n">Return</th><th class="n">Average stock, same days</th></tr></thead>
  <tbody>${r.closed.map((c) => `<tr><td class="sym">${esc(c.sym)}</td><td>${esc(day(c.buy))}</td><td>${esc(day(c.sell))}</td><td class="n">${c.days}</td><td class="n ${cls(c.net)}">${fmt(c.net, 0)}</td><td class="n ${cls(c.net)}">${pct(100 * c.net / c.cost, 1)}</td><td class="n ${cls(c.mktNet)}">${c.mktNet == null ? "—" : pct(100 * c.mktNet / c.cost, 1)}</td></tr>`).join("")}</tbody></table></div>` : ""}
  <h2>Add trades</h2>
  <div class="row"><input id="j-date" type="date" aria-label="Date"><input id="j-sym" aria-label="Company symbol" list="j-syms" placeholder="Symbol" style="width:110px"><datalist id="j-syms">${D.stocks.map((s) => `<option value="${esc(s.sym)}">`).join("")}</datalist>
  <select id="j-side" aria-label="Type"><option value="buy">Buy</option><option value="sell">Sell</option><option value="bonus">Bonus shares</option></select>
  <input id="j-qty" aria-label="Number of shares" type="number" placeholder="Shares" style="width:90px"><input id="j-px" aria-label="Price per share, rupees" type="number" step="any" placeholder="Price" style="width:100px"><button type="button" class="solid" id="j-add">Add</button></div>
  <p id="j-msg" class="small mute" role="status"></p>
  <details><summary>Paste a broker trade book (date, symbol, buy/sell, quantity, rate)</summary><textarea id="j-imp" aria-label="Paste trades (CSV)" rows="4" placeholder="Trade Date,Symbol,Buy/Sell,Quantity,Rate"></textarea><button type="button" id="j-go">Add these trades</button></details>
  ${TR.length ? `<details><summary>All ${TR.length} trades entered</summary><p><button type="button" id="j-csv" class="small">Download CSV</button></p><div class="tablewrap"><table class="cards"><thead><tr><th>Date</th><th>Company</th><th>Type</th><th class="n">Shares</th><th class="n">Price</th><th></th></tr></thead><tbody>${[...TR].sort((a, b) => b.date.localeCompare(a.date)).map((t) => `<tr><td>${esc(day(t.date))}</td><td class="sym">${esc(t.sym)}</td><td>${esc(t.side)}</td><td class="n">${fmt(t.qty, 0)}</td><td class="n">${fmt(t.price, 2)}</td><td><button type="button" data-jrm="${esc(t.id)}" aria-label="Remove">×</button></td></tr>`).join("")}</tbody></table></div></details>` : ""}`;
  el.onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "j-add") { const t = { id: uid(), date: $("#j-date").value, sym: $("#j-sym").value.trim().toUpperCase(), side: $("#j-side").value, qty: +$("#j-qty").value, price: +$("#j-px").value }; if (t.side === "bonus") t.price = 100; if (!t.date || !t.sym || !(t.qty > 0) || !(t.price > 0)) { $("#j-msg").textContent = "Enter date, symbol, shares and price above zero."; return; } TR.push(t); saveTR(); journalView(el, `Added ${t.side} of ${fmt(t.qty, 0)} ${t.sym}.`); }
    else if (b.id === "j-go") { const p = parseTrades($("#j-imp").value); TR.push(...p.trades); saveTR(); journalView(el, `${p.trades.length} trade(s) added.${p.bad.length ? ` ${p.bad.length} line(s) not understood.` : ""}`); }
    else if (b.id === "j-csv") {
      downloadCSV(`tattva-${today}-trades.csv`, [["Date", "Symbol", "Type", "Shares", "Price"],
        ...[...TR].sort((a, b) => b.date.localeCompare(a.date)).map((t) => [t.date, t.sym, t.side, t.qty, t.price])]);
    }
    else if (b.dataset.jrm) { TR = TR.filter((t) => t.id !== b.dataset.jrm); saveTR(); journalView(el); }
  };
}

function reviewView(el) {
  const r = runJournal(TR), N = notes(), bucket = (sym) => N[sym]?.bucket || "none";
  const rows = [...r.closed.map((c) => ({ ...c, open: 0 })), ...r.open.map((o) => ({ ...o, open: 1 }))];
  const B = ["accumulate", "trade", "none"].map((k) => { const xs = rows.filter((x) => bucket(x.sym) === k); return { k, n: xs.length, net: sum(xs, "net"), mkt: sum(xs.filter((x) => x.mktNet != null), "mktNet"), cost: sum(xs, "cost") }; });
  const due = Object.entries(N).filter(([, n]) => n.review && n.review <= today);
  const met = Object.entries(N).map(([sym, n]) => [sym, metConds(sym, n)]).filter(([, m]) => m.length);
  const hold = holdingsAll(), hv = sum(hold, "value"), big = hold.filter((h) => hv && h.value / hv > .25);
  el.innerHTML = `<h1>Monthly review: did my choices beat the average stock?</h1>
  <p class="lede">Fifteen minutes once a month. Compare each bucket with the average stock over the same days, re-read the sheets that are due, and change nothing in a hurry.</p>
  ${rows.length ? `<div class="tablewrap"><table class="cards"><thead><tr><th>Bucket</th><th class="n">Trades and positions</th><th class="n">Money in</th><th class="n">My result after costs and tax</th><th class="n">Average stock, same rupees and days</th><th class="n">Difference</th></tr></thead><tbody>
  ${B.filter((b) => b.n).map((b) => `<tr><td>${{ accumulate: "Accumulate", trade: "Trade", none: "No sheet written" }[b.k]}</td><td class="n">${b.n}</td><td class="n">${rs(b.cost)}</td><td class="n ${cls(b.net)}">${rsd(b.net)}</td><td class="n ${cls(b.mkt)}">${rsd(b.mkt)}</td><td class="n ${cls(b.net - b.mkt)}">${rsd(b.net - b.mkt)}</td></tr>`).join("")}</tbody></table></div>
  <p class="small mute">Open positions count at today's price as if sold. Buckets come from your sheets; trades without a sheet are listed apart. If a bucket trails the average stock for two years, owning a broad spread of companies would have served you better.</p>`
  : emptyState({ icon: "chart", title: "No trades recorded yet", text: "Enter each trade or paste them from your broker, and this table will compare each bucket with the average stock over the same days.", action: '<a class="btn solid" href="#money-journal">Record your trades</a>' })}
  <h2>Checklist</h2><ul class="checklist">
    <li>${met.length ? `<b>A condition you wrote is met for ${met.map(([s]) => esc(s)).join(", ")}.</b> Re-read those sheets before anything else. <a href="#money-sheet">Open sheets</a>` : "None of the conditions on your sheets is met."}</li>
    <li>${due.length ? `<b>${due.length} sheet${due.length > 1 ? "s are" : " is"} due:</b> ${due.map(([s]) => esc(s)).join(", ")}. Has what would prove you wrong happened? <a href="#money-sheet">Open sheets</a>` : "No sheet is due for review."}</li>
    <li>${big.length ? `<b>${big.map((h) => esc(h.sym)).join(", ")}</b> ${big.length > 1 ? "are each" : "is"} over a quarter of everything you hold.` : "No single holding is over a quarter of the total."}</li>
    <li>Are this month's trades recorded? <a href="#money-journal">Trades</a>. Did you invest this month's amount on the day it arrived? The evidence says timing it did not help.</li>
    <li>Rules change once a year, in October, after a test on past years. Not this month.</li>
  </ul>
  <button class="solid" type="button" id="rv-done">Mark this month reviewed</button> <button type="button" id="rv-cal">Remind me monthly</button> <span id="rv-msg" class="small mute">${store.get("tattva.v2.reviewed", "") >= today.slice(0, 7) ? "Reviewed this month." : ""}</span>`;
  $("#rv-done").addEventListener("click", () => { store.set("tattva.v2.reviewed", today.slice(0, 7)); $("#rv-msg").textContent = "Reviewed this month."; });
  $("#rv-cal").addEventListener("click", () => { remindMonthly(); $("#rv-msg").textContent = "A monthly reminder was saved as a calendar file; open it to add it."; });
}

// A repeating all-day calendar event on the 1st of each month, from next month. Made in the browser; holds no numbers.
function remindMonthly() {
  const d = new Date(today + "T00:00:00Z"); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1);
  const date = d.toISOString().slice(0, 10);
  downloadICS("tattva-monthly-review.ics", [{ id: `review-${date}`, date, monthly: true, title: "Monthly review of my plan",
    note: "Open Tattva > My money > Review. Compare with the average stock after every cost." }]);
}

// ---------------------------------------------------------------- backup
// Everything the reader typed lives only in this browser (keys tattva.v1.* and tattva.v2.*).
// One file holds all of it; restoring writes back only those keys and leaves anything else alone.
const OURS = /^tattva\.v[12]\./;
const ourKeys = () => Object.keys(localStorage).filter((k) => OURS.test(k)).sort();
function backupView(el) {
  const keys = ourKeys(), size = keys.reduce((n, k) => n + localStorage.getItem(k).length, 0);
  el.innerHTML = `<h1>Back up your notes and plans</h1>
  <p>Your plan, sheets, rules, holdings and trades are kept only in this browser on this device. Tattva has no server copy. Clearing the browser, or a new phone, loses them unless you keep a backup file.</p>
  <div class="card"><h3 aria-level="2">Download a backup</h3><p class="small mute">${keys.length} items, about ${Math.max(1, Math.round(size / 1024))} KB. The file holds your own entries; keep it somewhere private.</p>
    <button type="button" class="solid" id="bk-save" ${keys.length ? "" : "disabled"}>Download backup</button></div>
  <div class="card"><h3 aria-level="2">Restore from a backup</h3><p class="small mute">Replaces the items in the file; anything not in the file stays as it is.</p>
    <input type="file" id="bk-file" aria-label="Backup file to restore" accept=".json,application/json"><p id="bk-msg" class="small" role="status"></p></div>`;
  $("#bk-save").onclick = () => {
    const data = Object.fromEntries(ourKeys().map((k) => [k, localStorage.getItem(k)]));
    downloadText(`tattva-backup-${today}.json`, JSON.stringify({ app: "tattva", format: 1, made: new Date().toISOString(), data }, null, 1), "application/json");
    store.set("tattva.v2.backedup", today);
  };
  $("#bk-file").onchange = async (e) => {
    const f = e.target.files[0], msg = $("#bk-msg"); if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || j.app !== "tattva" || !j.data || typeof j.data !== "object") throw new Error("this is not a Tattva backup file");
      const items = Object.entries(j.data).filter(([k, v]) => OURS.test(k) && typeof v === "string");
      items.forEach(([, v]) => JSON.parse(v));
      if (!items.length) throw new Error("the file has no entries");
      if (!confirm(`Restore ${items.length} items from ${j.made ? day(String(j.made).slice(0, 10)) : "this file"}? Items with the same name here will be replaced.`)) { msg.textContent = "Nothing was changed."; return; }
      items.forEach(([k, v]) => localStorage.setItem(k, v));
      // Reload so every page reads the restored entries: Find keeps its rules in memory and would otherwise write
      // the old ones back over the restored ones on the next change (found in the final review).
      msg.textContent = `Restored ${items.length} items. Reloading…`;
      setTimeout(() => location.reload(), 600);
    } catch (err) { msg.textContent = `Nothing was changed: ${err.message}.`; }
    e.target.value = "";
  };
}
