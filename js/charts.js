// Small dependency-free SVG charts that redraw on resize.
import { cls, day, esc, fin, fmt, median } from "./core.js";

// Round scale marks that hold the data (2%, 0%, −2%), never its odd ends (1.3%, −3.3%). Zero joins in when it is near.
function marks(vals) {
  let lo = Math.min(...vals), hi = Math.max(...vals); if (lo === hi) { lo -= 1; hi += 1; }
  const near = (hi - lo) / 3; if (lo > 0 && lo < near) lo = 0; if (hi < 0 && -hi < near) hi = 0;
  const raw = (hi - lo) / 5, p = 10 ** Math.floor(Math.log10(raw)), step = +(p * [1, 2, 5, 10].find((m) => m * p >= raw * .999)).toPrecision(3), at = [];
  for (let k = Math.floor(lo / step + 1e-9); k <= Math.ceil(hi / step - 1e-9); k++) at.push(k * step);
  return { at, d: (String(step).split(".")[1] || "").length };
}
// The dates under a chart: days for a few weeks, months for a year or two, years for longer. At most `most` of them.
function dateMarks(ds, most) {
  const n = ds.length, starts = (len) => ds.map((_, i) => i).filter((i) => i && ds[i].slice(0, len) !== ds[i - 1].slice(0, len));
  const thin = (at, every, num) => every.map((k) => at.filter((i) => num(ds[i]) % k === 0)).find((r) => r.length <= most) || [];
  const years = starts(4), months = starts(7);
  if (years.length > 3) return thin(years, [1, 2, 5, 10], (d) => +d.slice(0, 4)).map((i) => [i, ds[i].slice(0, 4)]);
  if (months.length > 3) return thin(months, [1, 2, 3, 6, 12], (d) => d.slice(5, 7) - 1).map((i) => [i, day(ds[i].slice(0, 7)).slice(0, ds[i].slice(5, 7) === "01" ? 8 : 3)]);
  const k = Math.max(1, Math.min(most, n));
  return [...new Set(Array.from({ length: k }, (_, j) => Math.round(j * (n - 1) / Math.max(1, k - 1))))].map((i) => [i, day(ds[i]).slice(0, -5)]);
}

// The first line is the subject, in ink; the second is what it is measured against, dashed. series: [name, values]; dates: ISO.
// The key above the lines gives one day's values: the last day, or the one under the pointer, the finger or the arrow keys.
// Nothing floats over the lines, and a finger can draw along them without scrolling the page.
export function lineChart(host, series, dates, yfmt = (v, d = 0) => fmt(v, d)) {
  const n = dates.length, say = (v, d) => fin(v) ? yfmt(v, d).replace("-", "−") : "—";
  const ends = ([name, v]) => { const f = v.filter(fin); return f.length ? `${name} from ${say(f[0])} to ${say(f.at(-1))}` : ""; };
  host.innerHTML = `<p class="read small"></p><svg role="img" tabindex="0" aria-label="${esc(`Chart, ${day(dates[0])} to ${day(dates[n - 1])}: ${series.map(ends).filter(Boolean).join("; ")}. Use arrow keys to read values.`)}"></svg>`;
  const [read, svg] = host.children;
  let X = null, at = -1;
  const dot = (i, v, j) => fin(v) ? `<circle${j ? ' class="vs"' : ""} cx="${X.x(i)}" cy="${X.y(v)}" r="4.5"/>` : "";
  const show = (i) => {
    at = i; const k = i < 0 ? n - 1 : i, hair = svg.querySelector(".hair");
    read.innerHTML = `<b>${esc(day(dates[k]))}</b>` + series.map(([name, v], j) => `<span><i class="sw${j ? " dash" : ""}"></i>${esc(name)} <b>${esc(say(v[k]))}</b></span>`).join("");
    if (hair) hair.innerHTML = i < 0 ? "" : `<line x1="${X.x(i)}" x2="${X.x(i)}" y1="${X.T}" y2="${X.H - X.B}"/>${series.map(([, v], j) => dot(i, v[i], j)).join("")}`;
  };
  const pick = (e) => { if (X) show(Math.max(0, Math.min(n - 1, Math.round((e.clientX - svg.getBoundingClientRect().left - X.L) / (X.W - X.L - X.R) * (n - 1))))); };
  svg.addEventListener("pointermove", pick); svg.addEventListener("pointerdown", pick);
  svg.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") show(-1); });   // after a tap the day stays, to be read
  svg.addEventListener("blur", () => show(-1));
  svg.addEventListener("keydown", (e) => {
    const to = { Home: 0, End: n - 1, ArrowLeft: at < 0 ? n - 1 : at - 1, ArrowRight: at < 0 ? 0 : at + 1 }[e.key];
    if (to === undefined) return; e.preventDefault(); read.setAttribute("role", "status"); show(Math.max(0, Math.min(n - 1, to)));
  });
  const draw = () => {
    const { width: W, height: H } = svg.getBoundingClientRect(), vals = series.flatMap(([, v]) => v.filter(fin)); if (!W || !H || !vals.length) return;
    const m = marks(vals), names = m.at.map((v) => say(v, m.d)), lo = m.at[0], hi = m.at.at(-1), T = 8, R = 8, B = 26, L = 10 + 7.4 * Math.max(...names.map((s) => s.length));
    const x = (i) => +(L + (W - L - R) * (n > 1 ? i / (n - 1) : 0)).toFixed(1), y = (v) => +(T + (H - T - B) * (1 - (v - lo) / (hi - lo))).toFixed(1);
    X = { x, y, L, R, T, B, W, H };
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = m.at.map((v, i) => `<line${v ? "" : ' class="zero"'} x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4.5}" text-anchor="end">${esc(names[i])}</text>`).join("")
      + dateMarks(dates, Math.max(2, Math.floor((W - L - R) / 72))).map(([i, t]) => `<text x="${x(i)}" y="${H - 5}" text-anchor="${x(i) < L + 20 ? "start" : x(i) > W - R - 20 ? "end" : "middle"}">${esc(t)}</text>`).join("")
      + series.map(([, v], j) => {
        let d = "", pen = "M"; v.forEach((a, i) => { if (fin(a)) { d += `${pen}${x(i)},${y(a)}`; pen = "L"; } else pen = "M"; });
        const last = v.findLastIndex(fin); return `<path${j ? ' class="vs"' : ""} d="${d}"/>${last < 0 ? "" : dot(last, v[last], j)}`;
      }).reverse().join("") + '<g class="hair"></g>';
    show(at);
  };
  host._ro?.disconnect(); host._ro = new ResizeObserver(draw); host._ro.observe(svg); show(-1);
}

// One year of closes as a small line: green if the year gained, red if it lost (the figure beside it says so in words).
export function spark(v, r, name = "spark") {
  if (!v || v.length < 2) return "";
  const lo = Math.min(...v), hi = Math.max(...v);
  return `<svg class="${name} ${cls(r)}" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="One year of closing prices"><polyline points="${v.map((y, i) => `${(i * 100 / (v.length - 1)).toFixed(1)},${(28 - (hi > lo ? (y - lo) / (hi - lo) : .5) * 26).toFixed(1)}`).join(" ")}"/></svg>`;
}

// Where one value sits among its peers: a grey strip of every peer, a tick at the median, a dot for this company.
// Neutral colours on purpose: higher is not better for every measure.
export function strip(values, me, d = 1) {
  const v = values.filter(fin).sort((a, b) => a - b); if (v.length < 8 || !fin(me)) return "";
  const lo = v[Math.floor(v.length * .05)], hi = v[Math.floor(v.length * .95)], span = hi - lo || 1;
  const at = (x) => Math.max(0, Math.min(100, 100 * (x - lo) / span)), med = median(v);
  return `<span class="strip" title="Sector median ${fmt(med, d)}"><i class="med" style="left:${at(med)}%"></i><i class="me" style="left:${at(me)}%"></i></span>`;
}

// Bars of a few yearly values, zero line included.
export function bars(vals, labels, dfmt = (v) => fmt(v, 0)) {
  const v = vals.map((x) => (fin(x) ? x : null)), mx = Math.max(1e-9, ...v.filter(fin).map(Math.abs));
  // Fiscal years "075/076" or "2080/81" print as "75/76" and "80/81" so eight years fit a phone without scrolling; the full year is the tooltip.
  // A negative bar is grey with its minus sign: red and green are kept for price moves.
  const short = (l) => String(l).replace(/^(?:20|0)?(\d\d)\/(?:20|0)?(\d\d)$/, "$1/$2");
  return `<div class="bars">${v.map((x, i) => `<div class="bar" title="${esc(labels[i])}: ${fin(x) ? esc(dfmt(x)) : "no figure"}"><span class="b ${x < 0 ? "neg" : ""}" style="height:${fin(x) ? Math.max(2, 46 * Math.abs(x) / mx) : 0}px"></span><em>${fin(x) ? esc(dfmt(x)) : "—"}</em><small>${esc(short(labels[i]))}</small></div>`).join("")}</div>`;
}

// Where companies sit on one measure (5th to 95th percentile), with the reader's cut-offs drawn on top.
// Bars inside the kept range are dark, outside it light, so the effect of a rule is visible before reading a count.
export function hist(values, min, max, bins = 24) {
  const v = values.filter(fin).sort((a, b) => a - b); if (v.length < 10) return "";
  const lo = v[Math.floor(v.length * .05)], hi = v[Math.floor(v.length * .95)], w = (hi - lo) / bins || 1;
  const n = Array(bins).fill(0); for (const x of v) if (x >= lo && x <= hi) n[Math.min(bins - 1, Math.floor((x - lo) / w))]++;
  const top = Math.max(...n), keep = (c) => (!fin(min) || c >= min) && (!fin(max) || c <= max);
  const at = (x) => Math.max(0, Math.min(100, 100 * (x - lo) / (hi - lo || 1)));
  return `<svg class="hist" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">${n.map((k, i) => `<rect x="${i * 100 / bins + .3}" width="${100 / bins - .6}" rx=".5" y="${24 - 22 * k / top}" height="${22 * k / top}" fill="${keep(lo + (i + .5) * w) ? "var(--ink)" : "var(--line-strong)"}"/>`).join("")}${[min, max].filter(fin).map((c) => `<line x1="${at(c)}" x2="${at(c)}" y1="0" y2="24" stroke="var(--pen)" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join("")}</svg>`;
}
