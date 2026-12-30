// Quant & AI Lab: how a quant or deep-learning model is tested on NEPSE, without picks or invented results.
// Everything here is explanation, arithmetic and the engine's own published tests; no market data is fetched.
import { $, esc, fmt, fin, day, TAX, taxPct, cls } from "../core.js";
import { D, isPublic } from "../data.js";

const TABS = [["lab", "Start here"], ["lab-models", "How models work"], ["lab-overfit", "Overfitting lab"], ["lab-test", "A fair test"], ["lab-evidence", "Evidence"]];
const ICON = {
  network: '<circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="M7 6h10M6 8l5 8M18 8l-5 8"/>',
  formula: '<path d="M5 7h14M5 17h14M9 7v10M15 7v10"/><path d="M3 12h18"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  chart: '<path d="M4 19V5M4 19h16"/><path d="M8 15l4-5 3 3 4-6"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>',
};
const icon = (k) => `<span class="card-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k] || ICON.chart}</svg></span>`;
const NN = { feat: 10, hidden: 2, neurons: 16 };
function marketMonths() {
  const m = D.meta.months || [];
  if (m.length < 2) return null;
  const at = (s) => { const p = s.split("-").map(Number); return p[0] * 12 + p[1]; };
  return at(m[m.length - 1]) - at(m[0]) + 1;
}

export function renderLab(v, h) {
  const tab = TABS.some(([k]) => k === h) ? h : "lab";
  v.innerHTML = `<nav class="subtabs" aria-label="Quant and AI Lab">${TABS.map(([k, l]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ""}>${l}</a>`).join("")}</nav><div id="labbody" class="lab-body"></div>`;
  ({ lab: start, "lab-models": models, "lab-overfit": overfit, "lab-test": fair, "lab-evidence": evidence })[tab]($("#labbody"));
}

function start(el) {
  el.innerHTML = `<header class="lab-head">
    <p class="kicker">Quant & AI Lab</p>
    <h1 class="voice">A model is a claim. Test it.</h1>
    <p class="lede voice">Deep learning and quant models can find patterns in NEPSE's history. They cannot see tomorrow. This Lab teaches the questions and the walk-forward test that separate a measured edge from a lucky fit, using Tattva's own evidence, the test it applies to its own rules, and a simulation you can run yourself.</p>
    <div class="row"><a class="btn solid" href="#lab-models">How models work</a><a class="btn" href="#lab-test">See a fair test</a></div>
  </header>
  <div class="lab-grid four">
    <a class="card link lab-card" href="#lab-models">${icon("network")}<h3 aria-level="2">How models work</h3><p class="small mute">A quant model, a neural network, and the difference between fitting history and predicting it.</p><span class="small">Start the lesson →</span></a>
    <a class="card link lab-card" href="#lab-overfit">${icon("chart")}<h3 aria-level="2">Overfitting lab</h3><p class="small mute">Try many random signals on a synthetic market and watch the training lead fail to carry into unseen years.</p><span class="small">Run the simulation →</span></a>
    <a class="card link lab-card" href="#lab-test">${icon("list")}<h3 aria-level="2">A fair test</h3><p class="small mute">Walk-forward years, costs and tax, the average stock, random portfolios and the questions to ask any claim.</p><span class="small">See the steps →</span></a>
    <a class="card link lab-card" href="#lab-evidence">${icon("chart")}<h3 aria-level="2">The evidence so far</h3><p class="small mute">Every trading rule Tattva has tested, kept with its failures, costs and out-of-sample record.</p><span class="small">Read the results →</span></a>
  </div>
  <h2>The five-question filter</h2>
  <ol class="rules">
    <li><b>What did it know, and when?</b> Every input must have been public on the date of each decision. A model that reads tomorrow's report has read the answer.</li>
    <li><b>How many versions were tried?</b> Every extra rule or setting raises the chance that one looks good by luck. Count them all, not only the one on the page.</li>
    <li><b>What happened in years it never saw?</b> A high fit on the training years is not a forecast. Walk forward, one year at a time, and keep the rules unchanged.</li>
    <li><b>Did it beat the average stock after costs?</b> Commission, SEBON fee, DP charge and gains tax come before any edge. Owning the equal-weight average is the yardstick.</li>
    <li><b>Would random portfolios have done as well?</b> If 1,000 random portfolios of the same size match it, the rules have not shown anything yet.</li>
  </ol>
  <section class="lab-callout">
    <p class="kicker">The bar</p>
    <h2 class="voice">Pass the test first, then show the record</h2>
    <p>No stock picks are made here. A model is shown only as an experiment: with its rule fixed in advance, its walk-forward test including costs and tax, its record against the average stock and random portfolios, and what it cannot tell you. A deep-learning model gets no shortcut through the same door.</p>
  </section>
  <h2>Put the process to work</h2>
  <ol class="steps">
    ${isPublic() ? `<li><b>Write your rules on paper.</b> What must a company show before you buy it, and what would make you sell? Testing them here on past years opens when NEPSE's data licence is in place.</li>` : `<li><b>Write your rules.</b> <a href="#find">Find</a> lets you set out what a company must show; the templates are starting points, not advice.</li>
    <li><b>Test them on past years.</b> <a href="#test">The test</a> replays your rules on every October since 2017, after costs, against the average stock and 1,000 random portfolios.</li>`}
    <li><b>Write the plan and the sheet.</b> <a href="#money">My money</a> holds your monthly plan and the <a href="#money-sheet">before-I-buy sheet</a>.</li>
    <li><b>Keep a record.</b> <a href="#desk">The desk</a> keeps its rules, failures and paper trades in public${isPublic() ? "; do the same with your own, in a notebook if you like" : `; record your own trades in <a href="#money-journal">Trades</a>`}.</li>
  </ol>
  <p class="cannot"><b>What this cannot tell you:</b> whether any model will work from here. A test can fail a weak idea or leave a strong one unproven; one market and roughly a decade are a small sample, and the future need not look like the past.</p>`;
}

function models(el) {
  const band = D.meta.band, since = D.meta.band_since, limits = D.meta.limits || [];
  const months = marketMonths();
  el.innerHTML = `<h1>How quant and deep-learning models work</h1>
  <p class="lede">A model turns data you had on a date into a number. A rule turns that number into a decision. A test checks whether the decision would have made money after every cost.</p>
  <div class="lab-grid">
    <section class="card lab-card">${icon("formula")}<h3 aria-level="2">A quant model</h3>
      <p>It starts with inputs that existed on the day: prices, reported profits, book value, dividends, turnover, sector. It combines them with a formula or fitted weights to estimate something: a probability, an expected return, or how risky a holding is.</p>
      <p class="small mute">The estimate is not a fact. It is only as good as the inputs, the assumptions and the test.</p>
    </section>
    <section class="card lab-card">${icon("network")}<h3 aria-level="2">What deep learning adds</h3>
      <p>A neural network learns the weights from examples instead of a person writing the formula. Layers of weights can fit complex, non-linear patterns that a simple formula misses.</p>
      <p class="small mute">The same freedom lets it fit noise. A model with many weights can memorise a small market's history; how well it fit is not evidence that it predicts.</p>
    </section>
  </div>
  <section class="lab-panel" aria-labelledby="lab-size-h">
    <h2 id="lab-size-h">How large is a small neural network?</h2>
    <p class="small mute">Drag the sliders. A fully connected network with these settings is still tiny compared with what a market can teach it.</p>
    <div class="lab-controls">
      <div class="lab-control"><label for="lab-feat">Inputs (features)</label><div class="lab-range"><input id="lab-feat" type="range" min="3" max="40" step="1" value="${NN.feat}"><output id="lab-feat-out" for="lab-feat">${NN.feat}</output></div></div>
      <div class="lab-control"><label for="lab-hidden">Hidden layers</label><div class="lab-range"><input id="lab-hidden" type="range" min="1" max="4" step="1" value="${NN.hidden}"><output id="lab-hidden-out" for="lab-hidden">${NN.hidden}</output></div></div>
      <div class="lab-control"><label for="lab-neurons">Neurons per hidden layer</label><div class="lab-range"><input id="lab-neurons" type="range" min="4" max="64" step="4" value="${NN.neurons}"><output id="lab-neurons-out" for="lab-neurons">${NN.neurons}</output></div></div>
    </div>
    <div class="lab-stats" id="lab-size-stats"></div>
    <p class="small mute">Weights count includes a bias in every layer and the output. The market window comes from Tattva's data dates: ${months ? `about ${fmt(months, 0)} months` : "the period covered by the data"}. Every company-month overlaps those same few market months, so they are not that many independent draws of the future.</p>
  </section>
  <h2>Three ways a backtest can mislead</h2>
  <div class="lab-grid">
    <section class="card lab-card"><h3>Look-ahead</h3><p>The model uses a report, price or event before it was public, or a rule adjusted after seeing the whole series.</p></section>
    <section class="card lab-card"><h3>Missing failures</h3><p>Companies that delisted or stopped trading are left out, so the survivors make every rule look steadier than it was.</p></section>
    <section class="card lab-card"><h3>Tuning on the answer</h3><p>Many settings are tried and only the one that worked is shown. The trials that failed are part of the evidence too.</p></section>
  </div>
  <h2>What a small market adds</h2>
  <p>NEPSE is young, concentrated in a few sectors and thinly traded in many names. The same few years repeat across every company, so a model that learns one company's past can be learning one market's mood. The current rules matter too: the daily price band is ${fin(band) ? `±${fmt(100 * band, 0)}% since ${esc(day(since))}` : "set by the exchange"}, and gains tax on listed shares is ${taxPct(TAX.long)} after a year and ${taxPct(TAX.short)} within a year (since ${esc(day(TAX.since))}). A model that ignores them is not measuring what an investor would keep.</p>
  <h3>Data limits Tattva states on every result</h3>
  <ul class="small mute">${limits.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
  <h2>Useful jobs that are not stock picks</h2>
  <p>A model can help with the parts around a decision: spotting a units error in an export, checking bonus adjustments, measuring how a holding moves with the market, sorting long reports, or estimating how often a rule changes its mind. Those uses still need a test, but they do not ask a network to name next year's winner.</p>
  <div class="lab-callout"><p class="small"><b>Next:</b> <a href="#lab-test">A fair test, step by step</a> · <a href="#learn-methods">How every number is made</a> · <a href="#desk">The desk's failures and live record</a></p></div>`;
  const resize = () => {
    NN.feat = +$("#lab-feat").value; NN.hidden = +$("#lab-hidden").value; NN.neurons = +$("#lab-neurons").value;
    $("#lab-feat-out").textContent = NN.feat; $("#lab-hidden-out").textContent = NN.hidden; $("#lab-neurons-out").textContent = NN.neurons;
    const w = NN.feat * NN.neurons + NN.neurons + (NN.hidden - 1) * (NN.neurons * NN.neurons + NN.neurons) + NN.neurons + 1;
    const span = marketMonths();
    $("#lab-size-stats").innerHTML = `<div><span>Weights in this network</span><b>${fmt(w, 0)}</b></div>
      <div><span>Months of market history</span><b>${span ? fmt(span, 0) : "—"}</b></div>
      <div><span>Weights per market month</span><b>${span ? fmt(w / span, 1) : "—"}</b></div>`;
  };
  ["lab-feat", "lab-hidden", "lab-neurons"].forEach((id) => $("#" + id).addEventListener("input", resize));
  resize();
}

function fair(el) {
  const c = D.meta.costs || {}, band = D.meta.band, since = D.meta.band_since;
  el.innerHTML = `<h1>A fair test, step by step</h1>
  <p class="lede">A high return on a chart proves nothing on its own. Before believing a model, including a neural network, ask for the same test Tattva applies to its own rules.</p>
  <div class="glance">
    <div><span>Daily price band</span><b>${fin(band) ? `±${fmt(100 * band, 0)}% since ${esc(day(since))}` : "—"}</b></div>
    <div><span>Gains tax</span><b>${taxPct(TAX.long)} long / ${taxPct(TAX.short)} short</b></div>
    <div><span>Long-term holding</span><b>${c.long_term_days ? `${esc(String(c.long_term_days))} days` : "—"}</b></div>
    <div><span>SEBON fee · DP charge</span><b>${fin(c.sebon) ? `${fmt(100 * c.sebon, 3)}% · Rs ${fmt(c.dp, 0)}` : "—"}</b></div>
  </div>
  <p class="small mute">Figures read from the same dated schedule every return on this site uses; the gains tax rate is the one in force since ${esc(day(TAX.since))}.</p>
  <h2>The six steps</h2>
  <ol class="steps">
    <li><b>Write the claim first.</b> The rule, the pass mark and the period are fixed before any result is seen. A rule changed after the result is a new trial.</li>
    <li><b>Use only what was public then.</b> Report dates, turnover and prices must be those known on each decision date. No later restatement and no surviving-only list.</li>
    <li><b>Walk forward.</b> Train on past years, test on the next unseen period, repeat. Fit on the training years is not a result.</li>
    <li><b>Charge every cost and tax.</b> Commission, SEBON fee, DP charge and gains tax; state whether dividends are included. Cash dividends are left out of Tattva's return tests.</li>
    <li><b>Compare twice.</b> Against holding every eligible company equally, and against 1,000 random portfolios of the same size on the same dates.</li>
    <li><b>Keep the record.</b> Paper or live, one rule and one pass mark; each result stored once and never rewritten.</li>
  </ol>
  <h2>Questions to ask any model claim</h2>
  <ol class="rules">
    <li><b>What exactly does the model see, and when was each input public?</b> If any figure came out after the decision date, the test is reading the answer.</li>
    <li><b>How many versions were tried before this one?</b> Every extra try raises the chance that one looks good by luck. A single chart without the count is not evidence.</li>
    <li><b>What happened on years the model never saw?</b> Training fit is not a forecast. Ask for a walk-forward record with the rule unchanged.</li>
    <li><b>Did it make money after every cost and tax?</b> Commission, SEBON fee, DP charge and gains tax; also ask whether dividends are in or out.</li>
    <li><b>Did it beat holding the average stock over the same days?</b> If owning every eligible company did as well, the model has not added anything yet.</li>
    <li><b>Would random portfolios of the same size have done as well?</b> The luck test is part of the record, not an optional extra.</li>
    <li><b>Does it need the 2020–21 bubble to look good?</b> If the result disappears without that period, treat it as unproven.</li>
    <li><b>Where is the unchanged paper record?</b> Rules fixed in advance, each result stored once, wins and losses on the same page.</li>
    <li><b>Who gains if you believe it?</b> Tips, paid groups and model sellers profit from belief. Nepal's regulator has warned the public about people who publicly suggest stocks.</li>
  </ol>
  <h2>What this cannot tell you</h2>
  <ul class="small mute">
    <li>A test on past years cannot prove a model will work in the future. It can fail a weak idea; it can also leave a weak idea unproven.</li>
    <li>One market, one small set of companies and roughly a decade are a small sample. A model that passes here can still fail when trading is thin or the regime changes.</li>
    <li>No test removes luck. The random portfolios and the unseen years only make a lucky fit less likely to pass.</li>
  </ul>
  <p class="small">${isPublic() ? "" : `<a href="#test">Run a test on your own rules</a> · `}<a href="#learn-methods">How every number is made</a> · <a href="#desk">The desk's paper record</a></p>`;
}

function evidence(el) {
  const rows = D.strategies || [], limits = D.meta.limits || [];
  el.innerHTML = `<h1>What the evidence says so far</h1>
  <p class="lede">Every trading rule Tattva has tested is kept, failures included. A deep-learning model would appear in the same list only after the same test and pass mark.</p>
  ${rows.length ? `<div class="tablewrap"><table class="cards"><thead><tr><th>Strategy</th><th>Rule</th><th class="n">Trades</th><th class="n">Won</th><th class="n">Return</th><th class="n">Later data</th><th class="n">Buy and hold</th><th>Result</th></tr></thead>
  <tbody>${rows.map((s) => `<tr><td><b>${esc(s.name)}</b></td><td class="wrap">${esc(s.rule)}</td><td class="n">${esc(s.trades)}</td><td class="n">${esc(s.win)}</td><td class="n">${esc(s.ret)}</td><td class="n">${esc(s.oos)}</td><td class="n">${esc(s.bh)}</td><td class="wrap">${esc(s.verdict)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="mute">No strategy results are loaded.</p>'}
  <p class="small mute">Failed means "not shown to work after costs", not "impossible forever". Most tests used the daily price limit that was in force when they ran; few of their trades fall after the current limit began, too few to move any result.</p>
  <h2>Other tests to read</h2>
  <div class="lab-grid">
    <a class="card link lab-card" href="#learn-research-factors"><h3>Ten company measures</h3><p class="small mute">P/E, price-to-book, ROE and seven more: none was reliably followed by higher returns.</p><span class="small">Read →</span></a>
    <a class="card link lab-card" href="#learn-research-ten"><h3>Nine trading strategies</h3><p class="small mute">Breakouts, mean reversion, book closes and volume patterns: none passed after costs.</p><span class="small">Read →</span></a>
    <a class="card link lab-card" href="#desk"><h3>The desk's running record</h3><p class="small mute">Two experiments still running, with their rules, paper trades and what they cannot tell you yet.</p><span class="small">Open the desk →</span></a>
  </div>
  <h2>How to read this table</h2>
  <p>Return is what the rule made on its test trades after the costs charged; later data is the part held out; buy and hold is the same period owning the average stock. A rule that loses on every column has not shown an edge. A rule with few trades has barely been tested.</p>
  <h3>Data limits Tattva states on every result</h3>
  <ul class="small mute">${limits.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
  <p class="cannot"><b>What this cannot tell you:</b> whether a new model will work from here. These tests can only judge rules that have been run through the full process; a flashy training fit is not on this list because it has not passed the test.</p>`;
}

// ---------------------------------------------------------------- overfitting lab (synthetic, deterministic)
const OV = { k: 50, train: 5, seed: 20261215 };
const SYN_MONTHS = 120;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function normal(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function synthetic(seed) {
  const r = rng(seed), ret = [];
  for (let i = 0; i < SYN_MONTHS; i++) ret.push(0.006 + 0.04 * normal(r));
  const sr = rng((seed ^ 0x9e3779b9) >>> 0), sig = [];
  for (let c = 0; c < 200; c++) { const bits = []; for (let t = 0; t < SYN_MONTHS; t++) bits.push(sr() < 0.5 ? 1 : 0); sig.push(bits); }
  return { ret, sig };
}
function cagr(xs) { let g = 1; for (const x of xs) g *= 1 + x; return g > 0 ? Math.pow(g, 12 / xs.length) - 1 : -1; }
function simulate() {
  const { ret, sig } = synthetic(OV.seed), trainM = OV.train * 12;
  const mt = cagr(ret.slice(0, trainM)), mo = cagr(ret.slice(trainM));
  const pts = [];
  let pick = null, winner = -1;
  for (let c = 0; c < OV.k; c++) {
    const s = sig[c], tr = cagr(ret.slice(0, trainM).map((r, i) => s[i] ? r : 0));
    const oo = cagr(ret.slice(trainM).map((r, i) => s[trainM + i] ? r : 0));
    const p = { train: 100 * (tr - mt), oos: 100 * (oo - mo), tr };
    pts.push(p);
    if (!pick || p.tr > pick.tr) { pick = { ...p }; winner = c; }
  }
  return { pts, pick, winner, oosYears: SYN_MONTHS / 12 - OV.train };
}
const signed = (v, d = 0) => (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), d);
const diff = (v) => fin(v) ? `${v > 0 ? "▲ +" : v < 0 ? "▼ −" : ""}${fmt(Math.abs(v), 1)} pts` : "—";
function scatter(sim) {
  const all = [...sim.pts, { train: 0, oos: 0 }];
  const max = Math.ceil(Math.max(1, ...all.map((p) => Math.max(Math.abs(p.train), Math.abs(p.oos)))) * 1.12 / 5) * 5;
  const W = 680, H = 330, L = 52, R = 16, T = 18, B = 42;
  const x = (v) => L + (v + max) / (2 * max) * (W - L - R), y = (v) => T + (1 - (v + max) / (2 * max)) * (H - T - B);
  let g = "";
  for (let i = 0; i <= 4; i++) {
    const v = -max + (2 * max) * i / 4;
    g += `<line class="grid" x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" y1="${T}" y2="${H - B}"/><text x="${x(v).toFixed(1)}" y="${H - B + 17}" text-anchor="middle">${esc(signed(v, 0))}</text>`;
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${esc(signed(v, 0))}</text>`;
  }
  g += `<line class="zero" x1="${x(0).toFixed(1)}" x2="${x(0).toFixed(1)}" y1="${T}" y2="${H - B}"/><line class="zero" x1="${L}" x2="${W - R}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}"/>`;
  sim.pts.forEach((p, i) => { if (i !== sim.winner) g += `<circle class="pt" cx="${x(p.train).toFixed(1)}" cy="${y(p.oos).toFixed(1)}" r="2.6"/>`; });
  g += `<circle class="pt market" cx="${x(0).toFixed(1)}" cy="${y(0).toFixed(1)}" r="6"/>`;
  g += `<circle class="pt sel" cx="${x(sim.pick.train).toFixed(1)}" cy="${y(sim.pick.oos).toFixed(1)}" r="5.6"/>`;
  const aria = `Scatter chart: ${sim.pts.length} random signals; training years on the horizontal axis and unseen years on the vertical, both as points a year against holding the synthetic market. The chosen signal is ${signed(sim.pick.train, 1)} in training and ${signed(sim.pick.oos, 1)} unseen.`;
  return `<div class="lab-chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">${g}</svg></div>
  <p class="small mute lab-chart-key">Each dot is one random signal. The orange dot was chosen on the training years; the hollow ring is holding the synthetic market. Horizontal: training years vs holding. Vertical: unseen years vs holding. Points are percentage points a year.</p>`;
}
function overfit(el) {
  el.innerHTML = `<h1>The overfitting lab</h1>
  <p class="lede">This is a simulation on synthetic data, not NEPSE results. It shows how trying many signals makes one look good on the years used to choose it, and why the unseen years are the only fair test.</p>
  <div class="lab-panel">
    <div class="lab-controls">
      <div class="lab-control"><label for="lab-k">Noisy signals tried</label><div class="lab-range"><input id="lab-k" type="range" min="1" max="200" step="1" value="${OV.k}"><output id="lab-k-out" for="lab-k">${OV.k}</output></div></div>
      <div class="lab-control"><label for="lab-train">Training years (of 10)</label><div class="lab-range"><input id="lab-train" type="range" min="3" max="8" step="1" value="${OV.train}"><output id="lab-train-out" for="lab-train">${OV.train}</output></div></div>
      <div class="lab-control lab-action"><span class="small mute">Same rules, a new roll of the dice.</span><button type="button" class="btn" id="lab-new">New synthetic history</button></div>
    </div>
    <div class="lab-stats" id="lab-stats"></div>
    <div id="lab-chart-host"></div>
    <p class="small mute">Simulation: 120 synthetic months; a random signal is in the market or in cash each month with equal chance. No costs, tax, dividends or thin trading, so a real test is harder. Clicking a new history until one looks good is another try.</p>
  </div>
  <h2>What you are seeing</h2>
  <p>Each dot is one random signal with no skill behind it. The lab keeps the signal with the strongest record in the training years. Each extra try gives luck another chance to look like skill, so the chosen training record can rise while the record in the years it never saw stays near or below holding the synthetic market.</p>
  <p class="small mute">Move the signals slider from 1 to 200 and watch the training value and the unseen value separate. Change the training years to make the unseen period shorter or longer.</p>
  <p class="cannot"><b>What this cannot tell you:</b> anything about NEPSE. The history here is synthetic and the rules are deliberately simple; this is the shape of the overfitting problem, not a result about any real company, signal or strategy.</p>`;
  const redraw = () => {
    OV.k = +$("#lab-k").value; OV.train = +$("#lab-train").value;
    $("#lab-k-out").textContent = OV.k; $("#lab-train-out").textContent = OV.train;
    const sim = simulate();
    $("#lab-stats").innerHTML = `<div><span>Chosen signal vs holding, training years</span><b class="${cls(sim.pick.train)}">${diff(sim.pick.train)}</b></div>
      <div><span>Same signal vs holding, unseen years</span><b class="${cls(sim.pick.oos)}">${diff(sim.pick.oos)}</b></div>
      <div><span>Signals tried</span><b>${OV.k}</b></div>
      <div><span>Training / unseen years</span><b>${OV.train} / ${sim.oosYears}</b></div>`;
    $("#lab-chart-host").innerHTML = scatter(sim);
  };
  $("#lab-k").addEventListener("input", redraw);
  $("#lab-train").addEventListener("input", redraw);
  $("#lab-new").addEventListener("click", () => { OV.seed = (OV.seed * 1664525 + 1013904223) >>> 0; redraw(); });
  redraw();
}
