// The public edition (meta.public): research, methods and the reader's own tools, with no licensed market data.
// Prices and company figures appear only when NEPSE's data licence is in place; until then the pages that need them
// say what they will do. Also the cost calculator and the bonus and rights check, which every edition offers under My money.
import { $, esc, fmt, pct, rs, rsd, day, today, iso, TAX, taxPct, tradeCost, sellNow, breakeven, sensibleTicket, addTradingDays, afterIssue, oftenCost } from "../core.js";
import { D } from "../data.js";

const WAITS = {
  find: ["Find companies that pass your own rules", "Write what a company must show (profit growth, price for profit, dividends, bad loans for lenders) and see which of about 280 listed companies pass, with a histogram of where the rest sit."],
  test: ["Test your rules on past years", "Every October since 2017, apply your rules to what was public that day, hold a year, pay every cost and tax, and compare with the average stock and with 1,000 random portfolios."],
  company: ["Company pages", "Ten years of price against the average stock, profit, dividends that were really paid in cash, bad loans for lenders, and what each number cannot tell you."],
  compare: ["Compare companies side by side", "Up to four companies, every measure in one table, downloadable as a spreadsheet."],
  market: ["The market, counted fairly", "An index where every company counts equally and bonus issues are not mistaken for crashes, with ten years of history."],
};

export function renderLicence(v, what) {
  const [t, d] = WAITS[what] || WAITS.find;
  v.innerHTML = `<h1>${esc(t)}</h1>
  <p class="lede">${esc(d)}</p>
  <div class="card"><h3>Coming when the data licence is in place</h3>
    <p>This page needs NEPSE's prices and company accounts. NEPSE licenses its data, so Tattva will show them publicly only under that licence. There is no date for that yet.</p>
    <p class="small mute">Until then, everything that runs on your own numbers works now: <a href="#money-costs">the cost and tax calculator</a>, <a href="#money-issue">the bonus and rights check</a>, <a href="#money">your plan</a>, <a href="#money-sheet">the before-I-buy sheet</a>, and <a href="#learn">the research</a>.</p></div>`;
}

// How often a share is sold and replaced in a year, in the words the home page uses.
const HOLD = [[52, "a week"], [12, "a month"], [4, "3 months"], [1, "a year"]];

function oftenTool() {
  let rounds = 12;
  const sync = () => {
    const m = +$("#o-money").value || 0, n = Math.round(+$("#o-names").value || 0), out = $("#o-out");
    if (!(m >= 1000 && n >= 1 && n <= 50)) { out.innerHTML = '<p class="mute">Enter at least Rs 1,000 and between 1 and 50 companies.</p>'; return; }
    const c = oftenCost(m, n, rounds), y = oftenCost(m, n, 1), p = 100 * c / m;
    out.innerHTML = `<p class="often-big"><b>${rs(c)}</b> a year in fees</p>
      <p>That is <b>${fmt(p, 1)}%</b> of your money. Your shares must rise about that much every year before you are ahead.${rounds > 1 ? ` Keeping them a year would cost ${rs(y)}.` : ""}</p>
      <p class="small mute">Commission, SEBON fee and DP charge at today's rates, for selling each holding and buying another. Gains tax comes on top. It cannot tell you whether your shares will rise. <a href="#money-costs">Work out one order, with tax →</a></p>`;
  };
  document.querySelectorAll("[data-hold]").forEach((b) => b.addEventListener("click", () => {
    rounds = +b.dataset.hold; document.querySelectorAll("[data-hold]").forEach((x) => x.setAttribute("aria-pressed", x === b)); sync();
  }));
  ["o-money", "o-names"].forEach((id) => $("#" + id).addEventListener("input", sync)); sync();
}

export function renderHome(v) {
  const tested = (D.strategies || []).filter((x) => /\d/.test(String(x.ret ?? ""))).length;   // "Not implemented" rows have no result
  v.innerHTML = `<h1>Invest in NEPSE on evidence, not tips</h1>
  <p class="lede">Free. No tips, no adverts, no sign-up. Tools and honest tests for the Nepal Stock Exchange.</p>
  <div class="home-top"><section class="form often" aria-labelledby="often-h"><h2 id="often-h">What does trading often cost you?</h2>
    <div class="row"><label>Money in shares (Rs) <input id="o-money" type="number" inputmode="numeric" min="1000" step="1000" value="200000"></label>
    <label>Different companies <input id="o-names" type="number" inputmode="numeric" min="1" max="50" value="5"></label></div>
    <div><span id="o-lab">You keep each share for about</span>
    <div class="row" role="group" aria-labelledby="o-lab">${HOLD.map(([n, l]) => `<button type="button" class="small" data-hold="${n}" aria-pressed="${n === 12}">${l}</button>`).join("")}</div></div>
    <div id="o-out" role="status"></div></section>
  <section>
  <h2>Start here</h2>
    <ol class="steps">
      <li><a href="#learn-guess">Guess first</a>: five questions about NEPSE, then what the record says. Two minutes.</li>
      <li><a href="#learn">Before you start</a>: emergency fund, no borrowed money, what a realistic year looks like.</li>
      <li><a href="#money">Set your plan</a> and <a href="#money-costs">check what your usual order costs</a>.</li>
      <li><a href="#money-issue">Check a price drop after a bonus or rights issue</a>: how much was a loss, and how much was only more shares.</li>
      <li><a href="#money-sheet">Fill a sheet before each buy</a>: why, what would prove you wrong, the most you would lose.</li>
      <li><a href="#desk">Read the desk</a> and <a href="#learn-words">the glossary</a>. Every finding says what it cannot tell you.</li>
    </ol>
  </section></div>
  <div class="cards3">
    <a class="card link" href="#money-tip"><h3>Got a tip? Check it first</h3><p>From a friend, a group or a video: see in one minute what it leaves out, and which warning signs it carries.</p><span class="small">Check a tip →</span></a>
    <a class="card link" href="#desk"><h3>The desk: research written by Claude</h3><p>${tested} trading strategies, 14 signals and 10 company measures tested on NEPSE's own history after costs; none passed. The rules, the failures and two experiments running now.</p><span class="small">Open the desk →</span></a>
    <a class="card link" href="#money"><h3>A plan you write before the market moves</h3><p>Monthly amount, emergency fund, how much is for trading. Kept only in your browser; nothing is sent anywhere.</p><span class="small">Set your plan →</span></a>
  </div>
  <h2>What this edition shows</h2>
  <p>Research findings, methods, the rules of the market and tools that run on your own numbers. Company prices and accounts come later, when NEPSE's data licence is in place; the pages that need them say so. When we get something wrong, we <a href="#learn-methods">list it with the date</a>.</p>
  <p class="small mute">Free. No adverts, no tips, no paid groups. Tattva describes companies, costs and history; it will not tell you to buy or sell any security. Nepal's securities regulator has warned the public against people who publicly suggest stocks.</p>`;
  oftenTool();
}

// A trade's costs and tax from the price and quantity the reader types: no market data needed.
export function renderCosts(el) {
  const t = sensibleTicket();
  el.innerHTML = `<h1>What a trade really costs</h1>
  <p class="lede">Type an order. Every rate comes from the fee and tax schedule in force today, the same one every return on this site uses.</p>
  <div class="ticket form"><div class="row"><label>Buy or sell <select id="k-side"><option value="buy">Buy</option><option value="sell">Sell</option></select></label>
    <label>Shares <input id="k-qty" type="number" min="1" value="100" style="width:100px"></label>
    <label>Price per share (Rs) <input id="k-px" type="number" min="0" step="0.1" value="500" style="width:110px"></label></div>
    <div class="row" id="k-sell" hidden><label>My cost per share (WACC) <input id="k-wacc" type="number" min="0" step="any" style="width:110px"></label>
    <label>Bought on <input id="k-date" type="date"></label></div>
    <div id="k-out" role="status"></div></div>
  <h2>Two rules of thumb</h2>
  <ul><li>Orders under about <b>${rs(t)}</b> pay more than 1% in costs for a buy and a sell together, because of the fixed DP charge.</li>
  <li>Selling after 365 days cuts the gains tax from ${taxPct(TAX.short)} to ${taxPct(TAX.long)} (rates since ${day(TAX.since)}).</li></ul>
  <p class="cannot"><b>What this cannot tell you:</b> whether the price will be there. Brokers may round differently by a rupee or two; holidays move settlement. Institutions and non-residents pay other tax rates.</p>`;
  const sync = () => {
    const side = $("#k-side").value, n = +$("#k-qty").value || 0, p = +$("#k-px").value || 0, a = n * p;
    $("#k-sell").hidden = side !== "sell";
    if (!(n > 0 && p > 0)) { $("#k-out").innerHTML = '<p class="mute">Enter shares and a price.</p>'; return; }
    const c = tradeCost(a);
    const L = [`Order value <b>${rs(a)}</b>; commission, SEBON fee and DP charge <b>${rs(c, 2)}</b> (${fmt(100 * c / a, 2)}% of the order).`,
      n < 10 ? "Under 10 shares is an odd lot, traded separately and less easily." : "", `An order placed today settles on ${day(addTradingDays(2))} (T+2; holidays move it).`];
    if (side === "buy") {
      const d = new Date(); d.setDate(d.getDate() + 366);
      L.push(`You pay <b>${rs(a + c, 2)}</b> in all. To get it back after selling, the price must reach <b>${rs(p * (1 + breakeven(a) / 100), 2)}</b> (${pct(breakeven(a), 2)}).`,
        `Gains tax at today's rates: ${taxPct(TAX.short)} if sold within 365 days, ${taxPct(TAX.long)} from ${day(iso(d))}.`);
    } else {
      const w = +$("#k-wacc").value, dt = $("#k-date").value;
      if (w > 0) {
        const days = dt ? Math.round((new Date(today) - new Date(dt)) / 864e5) : 400, r = sellNow(p, n, w, days);
        L.push(`You would receive <b>${rs(r.net)}</b> after costs and ${rs(r.tax)} gains tax${dt ? "" : " (assuming held over a year)"}: ${rsd(r.net - w * n)} against what the shares cost you.`);
        if (dt && days <= 365 && r.gain > 0) L.push(`Waiting ${366 - days} more days would mean about ${rs(r.gain * (TAX.short - TAX.long))} less tax at this price.`);
      } else L.push("Add your cost per share (WACC) to see the tax and what you receive.");
    }
    $("#k-out").innerHTML = "<ul>" + L.filter(Boolean).map((x) => `<li>${x}</li>`).join("") + "</ul>";
  };
  ["k-side", "k-qty", "k-px", "k-wacc", "k-date"].forEach((id) => $("#" + id).addEventListener("input", sync)); sync();
}

// Was a drop on a bonus or rights day a loss? The reader's own numbers only: no market data needed.
export function renderIssue(el) {
  el.innerHTML = `<h1>Did a bonus or rights issue cost you money?</h1>
  <p class="lede">On the day a share trades without its bonus or rights, the exchange lowers the price to match the new number of shares. A chart that is not adjusted shows it as a crash. Type the numbers to see what really changed.</p>
  <div class="ticket form"><div class="row"><label>Last close before that day (Rs) <input id="i-close" type="number" min="0" step="any" value="600" style="width:110px"></label>
    <label>Bonus shares (%) <input id="i-bonus" type="number" min="0" step="any" value="10" style="width:90px"></label>
    <label>Rights shares (%) <input id="i-rights" type="number" min="0" step="any" value="0" style="width:90px"></label></div>
    <div class="row"><label>Price now (Rs) <input id="i-now" type="number" min="0" step="any" value="540" style="width:110px"></label>
    <label>Shares you held <input id="i-qty" type="number" min="1" value="100" style="width:100px"></label></div>
    <div id="i-out" role="status"></div></div>
  <h2>How it works</h2>
  <ul><li><b>Bonus.</b> A 10% bonus turns 100 shares into 110. The same company is spread over more shares, so each is worth less and the holding is worth the same.</li>
  <li><b>Rights.</b> You may buy new shares at a set price, usually Rs 100. A 1:0.5 issue is 50%. The reset counts what you would pay in.</li>
  <li><b>Your records.</b> An old buying price, stop or chart must be restated the same way, or it shows a loss that never happened. This desk <a href="#book-paper">made that mistake itself</a>.</li></ul>
  <p class="cannot"><b>What this cannot tell you:</b> whether the issue was a good idea, or where the price goes next. A cash dividend is not counted. The bonus sum matched the exchange's own reset to the paisa in all 23 bonus issues checked; only one rights issue has been checked, and it came within 0.1%, so treat a rights answer as close, not exact.</p>`;
  const sync = () => {
    const [c, b, r, now, n] = ["close", "bonus", "rights", "now", "qty"].map((k) => +$("#i-" + k).value || 0), out = $("#i-out");
    if (!(c > 0 && b >= 0 && r >= 0 && b + r > 0)) { out.innerHTML = '<p class="mute">Enter the last close and a bonus or rights percentage.</p>'; return; }
    if (r > 0 && c <= 100) { out.innerHTML = '<p class="mute">The share trades at or under Rs 100, so new shares at Rs 100 cost as much as the market or more. This check does not cover that case.</p>'; return; }
    const x = afterIssue(c, b, r), L = [`The exchange restarts the price from ${r ? "about " : ""}<b>${rs(x, 2)}</b> instead of ${rs(c, 2)}. That fall of ${fmt(100 * Math.abs(x / c - 1), 1)}% is arithmetic, not a market move.`];
    if (now > 0) {
      L.push(`An app that ignores the issue shows <b>${pct(100 * (now / c - 1), 1)}</b>. The real change is <b>${pct(100 * (now / x - 1), 1)}</b>.`);
      if (n > 0) {
        const more = n * (b + r) / 100, paid = n * r, all = Math.round(10 * (n + more)) / 10;   // rights at Rs 100 a share: n * r% * 100
        L.push(`${fmt(n, 0)} shares become ${fmt(all, all % 1 ? 1 : 0)}${r ? `, after paying ${rs(paid)} for the rights` : ""}: worth ${rs((n + more) * now)} now, against ${rs(n * c + paid)} ${r ? "for the old holding plus that payment" : "before"}.`);
      }
    }
    if (r > 0) L.push(`Rights only protect you if you use them. A holder who does not apply loses about ${rs(c - x * (1 + b / 100), 2)} for each share held.`);
    if (b > 0) L.push(`Dividend tax of ${taxPct(TAX.div)} is still due on the Rs 100 face value of each bonus share.`);
    out.innerHTML = "<ul>" + L.map((t) => `<li>${t}</li>`).join("") + "</ul>";
  };
  ["close", "bonus", "rights", "now", "qty"].forEach((k) => $("#i-" + k).addEventListener("input", sync)); sync();
}

// Somebody sent a tip: what it leaves out, and which signs of a trap it carries. It never judges the share, and
// nothing ticked is stored. Each row: the tick, then what to say when it is missing (BASICS) or present (SIGNS).
const SHARESANSAR = "https://www.sharesansar.com/newsdetail/sebon-issues-notice-against-buying-pre-ipo-shares-through-informal-channels-2026-04-26";
const NEPSETRADING = "https://nepsetrading.com/news/nepse-warns-investors-against-fake-information?lang=en";
const BASICS = [
  ["I know the real name of the person who wrote it", "You do not know who is speaking. A person with no name has nothing to lose by being wrong."],
  ["They say whether they own the share themselves", "They may already own it. Someone who holds a share gains when you buy it, and may be selling to you."],
  ["It gives a reason I can check in a company report or a NEPSE notice", "There is nothing to check. Ask which report, which page and which date."],
  ["It says what would prove it wrong", "Nobody has said when this idea has failed, so you would not know when to stop."],
  ["I can see their old tips, with the ones that lost", "You are seeing only the wins. Anyone who posts enough tips has some that worked."],
];
const SIGNS = [
  ["It tells me to hurry", "Hurry stops you from checking. The exchange is open again on the next trading day."],
  ["It promises a profit, or says it cannot lose", "Nobody can promise that. Every share can fall."],
  ["I am asked for a fee, or a part of my profit", "They earn from you even when the tip loses."],
  ["I am asked for my TMS, MeroShare or bank login, or a code", "Stop here. Never give a login or a code to anyone. If you already did, change the password now and call your broker or bank."],
  ["I am offered shares before the company's IPO", `Nepal's regulator <a href="${SHARESANSAR}" target="_blank" rel="noopener">warned about this in April 2026</a>: shares sold as "pre-IPO" in chat groups and by message.`],
  ["A chat group or page uses NEPSE's name or logo", `NEPSE <a href="${NEPSETRADING}" target="_blank" rel="noopener">warned in August 2025</a> about fake pages and groups in its name. Check on NEPSE's own website.`],
  ["The share trades only a little each day", "A small group can push such a price up, and you may not find a buyer when you want to leave."],
];
export function renderTip(el) {
  const list = (rows, k) => rows.map(([q], i) => `<label class="check"><input type="checkbox" data-${k}="${i}"> <span>${q}</span></label>`).join("");
  el.innerHTML = `<h1>Got a tip? Check it first</h1>
  <p class="lede">From a friend, a Facebook group, Telegram or a video. Tick what is true. It takes one minute, and nothing you tick is stored.</p>
  <div class="form tipform"><fieldset><legend>What the tip tells you</legend>${list(BASICS, "basic")}</fieldset>
    <fieldset><legend>Warning signs</legend>${list(SIGNS, "sign")}</fieldset></div>
  <div id="tip-out" role="status"></div>
  <p class="cannot"><b>What this cannot tell you:</b> whether the share will rise. A tip can pass every line here and still lose money, and Tattva has no view on any share. If you still want to go on, <a href="#money-sheet">write your own reason first</a>.</p>`;
  const sync = () => {
    const on = (k, i) => el.querySelector(`[data-${k}="${i}"]`).checked;
    const miss = BASICS.filter((_, i) => !on("basic", i)), bad = SIGNS.filter((_, i) => on("sign", i));
    const li = (rows) => `<ul>${rows.map(([, why]) => `<li>${why}</li>`).join("")}</ul>`;
    $("#tip-out").innerHTML = (bad.length ? `<h2>${bad.length} warning sign${bad.length > 1 ? "s" : ""}</h2>${li(bad)}` : "")
      + (miss.length ? `<h2>${miss.length} of ${BASICS.length} basics missing</h2>${li(miss)}` : `<h2>All ${BASICS.length} basics are there</h2><p>Now check the reason yourself, in the report or notice it names.</p>`);
  };
  el.querySelectorAll("input").forEach((x) => x.addEventListener("input", sync)); sync();
}
