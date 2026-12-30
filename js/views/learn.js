// Learn: the guides, the research, the tests that failed, the market's history and how every number is made.
import { $, esc, fmt, pct, taxPct, TAX, today, day, SEBON, DP, store, downloadICS } from "../core.js";
import { holdingsAll } from "./money.js";
import { renderLicence } from "./public.js";
import { renderGuess } from "./guess.js";
import { FIELDS, GROUPS, findWords } from "../fields.js";
import { D, isPublic } from "../data.js";
import { lineChart } from "../charts.js";

// Built on each visit, after data loads, so tax rates and dates come from meta.costs (not the defaults).
export const ARTICLES = () => [
  { id: "factors", t: "Which numbers predicted returns in NEPSE? Ten tested, none passed", b: `<p>Investors abroad have long used a few measures to tilt a portfolio: low P/E, low price-to-book, high ROE, past price trend, low volatility, small companies, high dividends. Do they work in NEPSE? Tattva tested ten of them over nine yearly groups, October 2017 to October 2025, each held a year, with every cost and the gains tax in force on each sale date.</p>
  <h3 aria-level="2">How it was tested</h3>
  <ol class="steps"><li><b>Rules written first.</b> The ten measures, the method and a pass mark were written down before any return was computed, and not changed afterwards.</li>
  <li><b>Split and compare.</b> Each October, eligible companies were split into a top and a bottom group on each measure. The test is the gap in their next year's return.</li>
  <li><b>A high pass mark.</b> Testing ten ideas makes one look good by chance, so a measure passes only if the gap is large against its year-to-year noise (t ≥ 2.5), positive in 70% of years, and still so without the 2020–21 bubble.</li></ol>
  <h3 aria-level="2">What came out</h3>
  <div class="tablewrap"><table><thead><tr><th>Measure</th><th class="n">Top minus bottom group, a year, after costs</th><th class="n">Years the top group led</th><th>Result</th></tr></thead><tbody>
  <tr><td>Low price-to-book</td><td class="n">+11.3%</td><td class="n">7 of 9</td><td>Closest, but not shown (t 2.1; 1.7 without 2020)</td></tr>
  <tr><td>Small companies</td><td class="n">+18.6%</td><td class="n">6 of 9</td><td>Not shown: almost all from the 2020 group</td></tr>
  <tr><td>Less-traded companies</td><td class="n">+14.9%</td><td class="n">6 of 9</td><td>Not shown: same story as size</td></tr>
  <tr><td>EPS growth</td><td class="n">+5.5%</td><td class="n">6 of 8</td><td>Not shown</td></tr>
  <tr><td>Low P/E (earnings yield)</td><td class="n">+2.7%</td><td class="n">7 of 9</td><td>Not shown</td></tr>
  <tr><td>Past price trend (12 months)</td><td class="n">−1.2%</td><td class="n">4 of 9</td><td>Not shown</td></tr>
  <tr><td>Cash dividend yield</td><td class="n">−2.2%</td><td class="n">6 of 9</td><td>Not shown</td></tr>
  <tr><td>Low volatility</td><td class="n">−8.2%</td><td class="n">5 of 9</td><td>Not shown</td></tr>
  <tr><td>3-year ROE</td><td class="n">−12.0%</td><td class="n">2 of 6</td><td>Not shown</td></tr>
  <tr><td>ROE</td><td class="n">−16.6%</td><td class="n">2 of 8</td><td>Not shown: high ROE trailed low ROE</td></tr>
  </tbody></table></div>
  <h3 aria-level="2">What it means for you</h3>
  <p><b>No single number in a screener reliably picked next year's winners on NEPSE.</b> That includes the ones tip channels use most. A screen is still useful for what it rules out: companies that lose money, cannot pay, or trade too rarely to sell. It is a filter for your own judgement, not a prediction.</p>
  <p>Some measures say the same thing twice: low P/E and high ROE pick similar companies, and so do small size, light trading and high volatility. Using several of them together does not add as much as it seems.</p>
  <p>Price-to-book came closest. It will be tracked as new years arrive, under the same pass mark, without changing it.</p>
  <p class="cannot"><b>What this cannot tell you:</b> only 45 or so companies were eligible each year before 2020; the 40 companies that later delisted have no reports on file, so every company tested is a survivor; the 2020–21 bubble dominates several results; some reported figures may have been restated later. Nine years of one small market cannot prove a measure useless, only that it has not shown an edge here.</p>` },
  { id: "hangover", t: "The hangover: NEPSE 2021–22, measured honestly", b: `<p>From August 2021 to June 2022 the average NEPSE stock, every company counted equally and adjusted for bonus shares, fell <b>44.7%</b>. Single companies fell further: from its own highest price in 2020–21 to its own lowest by June 2024, the company in the middle lost <b>62.5%</b>. The official index, dominated by a few large banks, made the fall look smaller than most investors felt it.</p>
  <p>Recovery has been narrow: by September 2026, <b>62 of 167</b> companies (37%) had been back above their own 2020–21 top.</p>
  <p>The adjustment matters. On raw prices, which show every bonus issue as a crash, the middle one of the companies still listed reads −69% instead of −64%.</p>
  <p class="cannot"><b>What this cannot tell you:</b> when or why the next cycle turns.</p>` },
  { id: "dip", t: "Buy the dip? Ten years, 210 stocks, and +0.44%", b: `<p>A common rule: wait for the price to fall below its 50-day average before putting new money in. Tested over ten years and 210 stocks, waiting <b>cost about 0.44% per purchase</b> against buying on the day the money arrived. It bought lower in only <b>27%</b> of cases. In the 2020–21 bubble, waiting cost 2.18%.</p>
  <p>Even perfect foresight, buying at the lowest price within each window, was worth only about 4%.</p>
  <p>For someone investing from a salary or remittances, the day you buy matters far less than whether you keep buying.</p>
  <p class="cannot"><b>What this cannot tell you:</b> whether a different decade would change it.</p>` },
  { id: "ten", t: "Nine trading strategies, none passed", b: `<p>Each rule was fixed before its test ran, and for the last seven the expected result was written down too. Each was then run once over NEPSE data with every cost and the short-term gains tax then in force, 10%. Two breakouts, mean reversion, buying ahead of book closes and four volume patterns: <b>all eight failed</b>. A ninth, buying a dip in a rising share, traded only four times, too few to say anything.</p>
  <p>Three volume patterns moved the price by only +0.18%, +0.05% and +0.31% a trade before costs, against about 1.15% in costs and tax.</p>
  <p><b>Re-run at the lower tax (December 2026).</b> Short-term gains tax fell to ${taxPct(TAX.short)} on ${esc(day(TAX.since))}, so every strategy and all fourteen signals were run again, unchanged, at that rate and at no tax at all. <b>None passed, even with zero tax.</b> The tax was never the problem: there was little or no edge before costs, and simply holding beat them by a wide margin.</p>
  <p class="cannot"><b>What this cannot tell you:</b> that no short-term method can work. Only that these did not. The four volume patterns were tested on ten years of prices; the other five on about one year, mostly a rising one.</p>` },
  { id: "band", t: "The price limit nobody noticed", b: `<p>On 20 April 2026 NEPSE widened the daily price limit from ±10% to ±15%. Systems built on the old limit throw out real moves of 10–15% as if they were bonus adjustments.</p>
  <p>In Tattva's data, moves of 10.5–15.5% in a session happened <b>16 times</b> in the year before the change and <b>262 times</b> in the seven months after. Ignoring them made the average stock look 23.7% below its high when it was about 18%.</p>
  <p class="cannot"><b>What this cannot tell you:</b> how other NEPSE tools handle the change.</p>` },
  { id: "tax", t: "Gains tax was cut on 22 September 2026", b: `<p>For resident individuals selling listed shares, gains tax is now <b>${taxPct(TAX.long)}</b> on shares held more than 365 days and <b>${taxPct(TAX.short)}</b> on shares held 365 days or less. It had been raised to 7.5% and 10% in July 2026. Institutions still pay 10%.</p>
  <p>Holding past a year still saves tax, though the gap is smaller: on a Rs 1 lakh gain, Rs ${fmt(1e5 * (TAX.short - TAX.long), 0)}.</p>
  <p>Every tax figure on Tattva reads the rate from one dated table, so the next change is one line.</p>
  <p class="cannot"><b>What this cannot tell you:</b> your own tax position. Sources are news reports of the gazette notice; check with your broker.</p>` },
];

const START = `<h1>Before you start</h1>
<p class="lede">Most losses in NEPSE come from what people do before they pick a single company: money they cannot afford to lose, borrowed money, and expectations no market meets.</p>
<p class="note"><b>New: the <a href="#lab">Quant and AI Lab</a></b> shows how quant and deep-learning models are tested on NEPSE: the questions to ask, a synthetic overfitting lab, and the walk-forward test behind every rule. No stock picks.</p>
<ol class="rules">
<li><b>Emergency fund first.</b> Six months of expenses in the bank. A market fall and a hospital bill often come together, and that is when people sell at the bottom.</li>
<li><b>Never borrow to buy shares.</b> Margin loans are recalled when prices fall, which forces a sale at the worst time. In 2021–22 the average stock fell 45%.</li>
<li><b>Know what a realistic year looks like.</b> The average stock, bonus-adjusted, went nowhere from its 2021 peak for five years. A plan has to survive years like that.</li>
<li><b>Costs are certain; profits are not.</b> A buy and a sell cost about 1% in commission and fees before any tax. Trading ten times a year needs 10% just to stand still.</li>
<li><b>Spread it out.</b> Eight to ten companies in different sectors, built up over time. One company can halve; ten rarely all do.</li>
<li><b>Tip groups sell certainty that does not exist.</b> Nepal's regulator has warned the public about people who publicly suggest stocks. Of nine popular trading patterns tested here, none passed.</li>
<li><b>Making a living from shares needs a lot of capital.</b> Drawing Rs 50,000 a month at a sustainable 4–5% a year needs roughly Rs 1.2–1.5 crore invested, plus cash for bad years. For most people shares build wealth slowly next to a salary; they do not replace it.</li>
</ol>
<p class="cannot"><b>What this cannot tell you:</b> your own situation. These are general facts, not advice for you.</p>
<h2 id="read">How to read this site</h2>
<dl class="key">
  <dt><span class="up">▲ +4.2%</span> <span class="down">▼ −3.1%</span></dt><dd>Red and green are used only for prices and returns that moved, always with an arrow and a sign, so they read the same without colour.</dd>
  <dt>Black box</dt><dd>Where you are, or the next step. In dark mode the box is light.</dd>
  <dt><span style="color:var(--pen);font-weight:700">Blue</span></dt><dd>The figure you chose in a chart. Never "good" or "bad".</dd>
  <dt><svg width="40" height="10" aria-hidden="true"><line x1="0" y1="5" x2="40" y2="5" stroke="var(--basket)" stroke-width="2" stroke-dasharray="5 4"/></svg> The average stock</dt><dd>Every company counted equally, adjusted for bonus shares. The yardstick on charts and tests: an idea has to beat this, after costs, to be worth the effort.</dd>
  <dt>What this cannot tell you</dt><dd>The box under each answer. Read it before acting on the number above it.</dd>
  <dt>Rs 12,34,567</dt><dd>Numbers are grouped the Nepali way, in lakhs and crores. Dates are written 11 Dec 2026. "Prices to" at the top is the last trading day in the data.</dd>
  <dt>Your numbers</dt><dd>Holdings, notes and rules are kept only in this browser. Back them up from My money &gt; Backup.</dd>
</dl>`;

const AI = () => `<h1>Using an AI for your own research</h1>
<p class="lede">An AI assistant such as Claude is good at arithmetic, reading long reports and finding holes in your reasoning. It is not a licensed adviser, does not know tomorrow's prices, and will not pick stocks for you.</p>
<h2>Good uses</h2>
<ol class="rules">
<li><b>Check your arithmetic.</b> "Here are my buy price, shares and costs. What price do I need to break even after commission, DP charge and ${taxPct(TAX.short)} tax?"</li>
<li><b>Read the annual report with you.</b> Paste a section and ask: "What changed from last year? What do the notes say about bad loans or related-party deals?"</li>
<li><b>Argue against yourself.</b> "Here is why I want to own this company. What would have to be true for me to be wrong? What am I not seeing?"</li>
<li><b>Turn your idea into a testable rule.</b> "I like companies that keep paying cash. Write that as rules I can enter in a screener."</li>
<li><b>Explain a term.</b> "What is CAR, and why does the regulator set a minimum?"</li>
</ol>
<h2>What it will not do</h2>
<p>It will not tell you which share to buy or when, and it cannot see live prices unless you give them. If any tool claims to know where a price is going, treat that as a warning sign.</p>`;

const TABS = [["learn", "Start here"], ["learn-guess", "Guess first"], ["learn-ai", "Using an AI"], ["learn-research", "Research"], ["learn-myths", "Trading myths tested"], ["learn-market", "The market"], ["learn-methods", "How numbers are made"], ["learn-words", "Glossary"]];
export function renderLearn(v, h) {
  const art = ARTICLES().find((a) => h === "learn-research-" + a.id);
  const tab = art ? "learn-research" : TABS.find(([k]) => k === h) ? h : "learn";
  v.innerHTML = `<nav class="subtabs" aria-label="Learn">${TABS.filter(([k]) => k !== "learn-market" || !isPublic()).map(([k, l]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ""}>${l}</a>`).join("")}</nav><div id="lbody" class="prose"></div>`;
  const el = $("#lbody");
  if (art) { el.innerHTML = `<p class="small"><a href="#learn-research">← All research</a></p><article><h1>${esc(art.t)}</h1>${art.b}</article>`; return; }
  ({ learn: () => (el.innerHTML = START), "learn-guess": renderGuess, "learn-ai": () => (el.innerHTML = AI()), "learn-research": research, "learn-myths": myths, "learn-market": market, "learn-methods": methods, "learn-words": words })[tab](el);
}

function research(el) {
  el.innerHTML = `<h1>Research: what ten years of NEPSE data say</h1><p class="lede">Every number comes from Tattva's own archive, with what it cannot tell you.</p>
  <div class="cards2">${ARTICLES().map((x) => `<a class="card link" href="#learn-research-${x.id}"><p class="kicker">Research note</p><h3 aria-level="2">${esc(x.t)}</h3><p class="small mute">${esc(x.b.replace(/<[^>]+>/g, "").slice(0, 140))}…</p></a>`).join("")}</div>`;
}

function myths(el) {
  el.innerHTML = `<h1>Nine trading strategies were tested on NEPSE. None passed after costs and tax.</h1>
  <p class="lede">Tip groups and videos promise that some pattern beats the market. These are popular ones, tested on NEPSE's own prices, so you don't have to pay to find out.</p>
  <p class="note"><b>This does not say that shares are a bad investment.</b> Buying shares and simply keeping them did better than each of these strategies over the same days. It says that jumping in and out by these rules did worse than waiting. Keeping shares has long bad stretches too: from August 2021 to June 2022 the average stock <a href="#learn-research-hangover">fell 44.7%</a>.</p>
  <ol class="steps"><li><b>Fix the rule first.</b> Each rule was fixed before its test ran; for the last seven the expected result was written down too.</li>
  <li><b>Run it once, with every cost.</b> Commission, SEBON and DP fees and gains tax on every trade.</li>
  <li><b>Compare with doing nothing.</b> Each result sits beside simply buying and holding.</li></ol>
  <div class="tablewrap"><table class="cards"><thead><tr><th>Strategy</th><th>Rule</th><th class="n">Trades</th><th class="n">Won</th><th class="n">Return</th><th class="n">Later data</th><th class="n">Buy and hold</th><th>Result</th></tr></thead>
  <tbody>${D.strategies.filter((s) => /\d/.test(s.ret)).map((s) => `<tr><td><b>${esc(s.name)}</b></td><td class="wrap">${esc(s.rule)}</td><td class="n">${esc(s.trades)}</td><td class="n">${esc(s.win)}</td><td class="n">${esc(s.ret)}</td><td class="n">${esc(s.oos)}</td><td class="n">${esc(s.bh)}</td><td class="wrap">${esc(s.verdict)}</td></tr>`).join("")}</tbody></table></div>
  <p class="small mute"><b>How to read "Return":</b> all trades added up, against a fixed Rs 6 lakh that is topped up after every loss. That is how ten years of losing trades can read below −100%; your own money would have run out first. The four "ten years" rows cover 2016 to 2026; the others about one year. A tenth idea, trading on company events, was written down but never built, so it is not counted.</p>
  <p class="small mute">Failed means "not shown to work after costs", not "impossible forever". First run at the short-term tax then in force (10%); re-run in December 2026 at ${taxPct(TAX.short)} and at zero tax, unchanged rules: no result changed. Most tests used the ±10% price limit; few of their trades fall after the ±15% limit began, too few to move any result.</p>
  <div class="tablewrap"><table class="cards"><thead><tr><th>Net return a trade</th><th class="n">At 10% tax</th><th class="n">At ${taxPct(TAX.short)}</th><th class="n">At no tax</th><th>Passed?</th></tr></thead><tbody>
  <tr><td>Mean reversion (buy a fall below the 20-day average)</td><td class="n">−0.75%</td><td class="n">−0.56%</td><td class="n">−0.36%</td><td>No, at every rate</td></tr>
  <tr><td>Ranked breakout</td><td class="n">+0.24%</td><td class="n">+0.49%</td><td class="n">+0.75%</td><td>No: about 33 points behind holding</td></tr>
  <tr><td>Buy before book close</td><td class="n">−1.71%</td><td class="n">−1.61%</td><td class="n">−1.51%</td><td>No, at every rate</td></tr>
  <tr><td>Four volume patterns</td><td class="n">−0.85% to −2.07%</td><td class="n">−0.63% to −1.89%</td><td class="n">−0.41% to −1.72%</td><td>No, at every rate</td></tr>
  <tr><td>Close near the 52-week high (closest signal)</td><td class="n">+1.59%</td><td class="n">+1.87%</td><td class="n">+2.14%</td><td>No: still behind the average stock over the same days</td></tr>
  </tbody></table></div>
  <p class="small mute">The breakout and mean-reversion rows were rebuilt from today's archive because the original inputs were lost; their trade counts differ slightly from the first run. The signal and volume rows reproduced the first run exactly before the tax was changed.</p>`;
}

function market(el) {
  const m = D.market;
  if (!m) return renderLicence(el, "market");   // the public edition: the index is built from licensed prices
  el.innerHTML = `<h1>NEPSE, with every company counted equally, is ${fmt(m.proxy_off, 1)}% below its one-year high</h1>
  <p class="lede">An index where every company counts equally, bonus-adjusted, so a bonus issue is not mistaken for a crash. Since ${esc(day(D.meta.band_since))} a price may move ±${fmt(100 * (D.meta.band || .15), 0)}% a day.</p>
  <div class="fig" id="mk-chart"></div>
  <h2>Book closes and AGMs ahead</h2><div class="tablewrap"><table class="cards"><thead><tr><th>Date</th><th>Company</th><th>Event</th><th class="n">Cash %</th><th class="n">Bonus %</th><th>Last day to buy and qualify</th></tr></thead>
  <tbody>${(m.calendar || []).filter((e) => e.date >= today).map((e) => `<tr data-sym="${esc(e.sym)}"><td>${esc(day(e.date))}</td><td class="sym">${esc(e.sym)}</td><td>${esc(e.kind)}</td><td class="n">${fmt(e.cash, 2)}</td><td class="n">${fmt(e.bonus, 2)}</td><td>${esc(day(e.last_day))}</td></tr>`).join("") || '<tr><td colspan="6" class="empty">None in the feed.</td></tr>'}</tbody></table></div>
  <p class="small mute">The price falls by about the dividend on the ex-day, so buying only to qualify creates no value. Tested on NEPSE: buying ahead of book closes did not pay after costs.</p>
  <p><button type="button" id="ics">Add these dates to my calendar</button> <span class="small mute" id="ics-msg">${mineN() ? `The ${mineN()} companies you hold or watch only.` : "All companies listed above."} The file is made in this browser; nothing is sent anywhere.</span></p>`;
  $("#ics").onclick = () => ics(m);
  const pr = m.proxy || [];
  lineChart($("#mk-chart"), [["Every company counted equally", pr.map((p) => p[1])]], pr.map((p) => p[0]), (v, d = 1) => fmt(v, d));
}

// Upcoming book closes and AGMs as an .ics file any calendar app can open: the companies the reader holds or
// watches if there are any, otherwise all. All-day events; nothing leaves the browser.
const mine = () => new Set([...holdingsAll().map((h) => h.sym), ...store.get("tattva.v1.watch", [])]);
const mineN = () => mine().size;
function ics(m) {
  const own = mine(), ev = (m.calendar || []).filter((e) => e.date >= today && (!own.size || own.has(e.sym)));
  if (!ev.length) { $("#ics-msg").textContent = "No upcoming dates for these companies."; return; }
  downloadICS(`tattva-dates-${today}.ics`, ev.map((e, i) => ({ id: `${e.date}-${e.sym}-${i}`, date: e.date, title: `${e.sym}: ${e.kind}`,
    note: `${e.cash || e.bonus ? `${fmt(e.cash, 2)}% cash, ${fmt(e.bonus, 2)}% bonus. ` : ""}${e.last_day ? `Last day to hold for it: ${day(e.last_day)}. ` : ""}From Tattva; check the company's notice.` })));
  $("#ics-msg").textContent = `${ev.length} date${ev.length > 1 ? "s" : ""} saved to a calendar file.`;
}

// Mistakes the pages have made, newest first. A new one is added in the same commit that fixes the page.
const FIXED = [
  ["2026-12-29", 'We counted a trading strategy that was never built as one that failed. <a href="#learn-myths">Nine were tested, not ten</a>: eight failed, and one traded too rarely to judge.'],
  ["2026-12-29", 'We gave the 62.5% fall of the company in the middle the dates of another number. It runs from each company\'s own top to its own bottom, <a href="#learn-research-hangover">up to June 2024</a>.'],
  ["2026-12-27", "We showed a share down 26.4% in one day. The company had sold new shares to its owners, which lowers the price without a loss. The real move was −2.0%."],
  ["2026-12-26", 'The <a href="#desk">paper desk</a> closed two trades on a fall that never happened, for the same reason. Both were reopened, and its result at that date moved from −4.46% to −3.06%.'],
  ["2026-12-15", "The first weekly note counted one company's bonus shares as an 11% fall. The figures were corrected, with a dated line in the note."],
];
function methods(el) {
  el.innerHTML = `<h1>How every number is made</h1>
  <ul class="rules">
  <li><b>Bonus-adjusted prices.</b> A bonus issue cuts the share price without anyone losing money; unadjusted charts show it as a crash. Each adjustment is confirmed against the price tape.</li>
  <li><b>No hindsight.</b> Tests on past years only use reports assumed public by 15 October after each fiscal year, and turnover known on the date.</li>
  <li><b>Luck test.</b> Every set of rules is compared with 1,000 random portfolios of the same size from the same companies, never holding one company twice.</li>
  <li><b>Costs and tax.</b> Commission tiers, SEBON fee, DP charge and gains tax (${taxPct(TAX.long)} after a year, ${taxPct(TAX.short)} before, since ${day(TAX.since)}) are in every return and break-even figure, read from one dated table.</li>
  <li><b>Thin trading shown, not hidden.</b> Volatility and beta are left blank for companies that trade on fewer than 90% of days, instead of showing a false calm.</li>
  <li><b>Book value per share</b> is EPS ÷ ROE, which avoids a units error in the source data.</li></ul>
  <h2>What Tattva will not do</h2><p>Tattva will not name stocks to buy or sell, give price targets, label a price as too low or too high, run tip groups, or claim an accuracy it has not measured. Rules are yours; results come with the costs, the basket and the luck they have to beat.</p>
  <h2>What we got wrong, and fixed</h2>
  <p>Mistakes these pages have made since they opened on 15 December 2026, newest first.</p>
  <ul class="rules">${FIXED.map(([d, t]) => `<li><b>${day(d)}.</b> ${t}</li>`).join("")}</ul>
  <h2>Limits of this data</h2><ul class="small mute">${D.meta.limits.map((l) => `<li>${esc(l)}</li>`).join("")}<li>Built ${day(D.meta.built.slice(0, 10))} at ${esc(D.meta.built.slice(11))}; last session ${day(D.meta.session)}.</li></ul>`;
}

// Glossary: every measure from fields.js (so a new field appears here by itself) plus the market words the site uses.
// Rates and limits come from the data (meta.costs, meta.band), never typed in.
function words(el) {
  const c = D.meta.costs || {}, band = D.meta.band;
  const market = [
    ["WACC", "Weighted average cost: what you paid per share on average, including buying fees. Gains tax is worked out from it."],
    ["Book close", "The date by which you must hold a share to receive its dividend or bonus. Prices usually drop by about the dividend afterwards."],
    ["Bonus shares", "Free extra shares paid instead of cash. The price adjusts down, so your holding is worth about the same; dividend tax is still due on their face value."],
    ["Gains tax (CGT)", `Tax on the profit when you sell: ${taxPct(TAX.long)} if held more than ${c.long_term_days || 365} days, ${taxPct(TAX.short)} otherwise, for individuals since ${day(TAX.since)}. Institutions pay more.`],
    ["Broker commission", "A percentage of each order that falls as orders get bigger, with a minimum per order. Tattva uses the published rates."],
    ["SEBON fee and DP charge", `A regulator fee of ${fmt(100 * (c.sebon || SEBON), 3)}% of each order, and Rs ${c.dp || DP} per company per day you sell.`],
    ["Price band", `The most a price may move in one day: ±${fmt(100 * band, 0)}% since ${day(D.meta.band_since)}. A day that closes at the limit is a hit limit.`],
    ["Turnover", "Rupees traded in a day. Low turnover means your own order can move the price, and selling quickly may be hard."],
    ["Eligible companies", "In the past-years test: those with a price, enough trading and a published report on the test date. Companies that later delisted are missing (see What it cannot tell you)."],
    ["Random portfolios", "The yardstick for your rules: 1,000 portfolios of the same size picked by chance from the same eligible companies on the same dates."],
    ["Percentile", "Where one value sits in a group: 90 means higher than 90% of the group."],
    ["Median", "The middle value: half are above, half below. Used instead of the average so one extreme company cannot move it."],
  ];
  el.innerHTML = `<h1>Glossary</h1><p class="lede">Every measure you can write a rule on, and the market words this site uses, in plain words.</p>
  <input type="search" id="wq" aria-label="Search the glossary" placeholder="Search, e.g. book value" style="width:100%;max-width:420px">
  <div id="wlist">${GROUPS.map((g) => `<section><h2>${esc(g)}</h2><dl>${FIELDS.filter((f) => f.g === g).map((f) =>
    `<div class="w"><dt>${esc(f.l)}</dt><dd>${esc(f.def)}${f.cannot ? `<br><span class="small mute">Cannot tell you: ${esc(f.cannot)}</span>` : ""}</dd></div>`).join("")}</dl></section>`).join("")}
  <section><h2>Market words</h2><dl>${market.map(([t, d]) => `<div class="w"><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join("")}</dl></section></div>
  <p id="wnone" class="small mute" hidden>No word matches. Try a shorter search.</p>`;
  const ws = [...el.querySelectorAll(".w")], list = ws.map((w) => ({ name: w.querySelector("dt").textContent, text: w.querySelector("dd").textContent }));
  $("#wq").oninput = (e) => {
    const hits = findWords(e.target.value, list);
    ws.forEach((w, i) => (w.hidden = !hits.includes(i)));
    el.querySelectorAll("#wlist section").forEach((sec) => (sec.hidden = !sec.querySelector(".w:not([hidden])")));
    $("#wnone").hidden = hits.length > 0;
  };
}
