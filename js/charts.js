// Small dependency-free SVG charts that redraw on resize.
import { esc, fin, fmt } from "./core.js";

let gradSeq = 0;
// opt.full: full labels for the read-out (axis labels are shortened); series[i].n names a line in the read-out.
// Pointer, tap or arrow keys show the date and every line's value; the aria-label says the start and the end.
export function lineChart(host, series, labels, yfmt = (v) => fmt(v, 0), opt = {}) {
  const full = opt.full || labels, n = labels.length;
  const ends = (s) => { const v = s.v.filter(fin); return v.length ? `${s.n ? s.n + " " : ""}from ${yfmt(v[0])} to ${yfmt(v[v.length - 1])}` : ""; };
  host.innerHTML = `<svg role="img" tabindex="0" aria-label="${esc(`Chart, ${full[0]} to ${full[n - 1]}: ${series.map(ends).filter(Boolean).join("; ")}. Use arrow keys to read values.`)}"></svg><div class="tip" hidden></div>`;
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  const svg = host.firstChild, tip = host.lastChild;
  let X = null, at = -1;
  const show = (i) => {
    if (!X || i < 0 || i >= n) return; at = i;
    const px = X.x(i), hair = svg.querySelector(".hair") || svg.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "g"));
    hair.setAttribute("class", "hair");
    hair.innerHTML = `<line x1="${px}" x2="${px}" y1="${X.T}" y2="${X.H - X.B}" stroke="var(--mute)" stroke-dasharray="3 4"/>` +
      series.map((s) => fin(s.v[i]) ? `<circle cx="${px}" cy="${X.y(s.v[i])}" r="4" fill="${s.c}" stroke="var(--panel)" stroke-width="1.6"/>` : "").join("");
    tip.innerHTML = `<b>${esc(full[i])}</b>${series.map((s) => `<span>${s.n ? `<i class="tip-sw" style="background:${s.c}"></i>${esc(s.n)}: ` : ""}${fin(s.v[i]) ? esc(yfmt(s.v[i])) : "—"}</span>`).join("")}`;
    tip.hidden = false;
    const w = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(X.W - w, px - w / 2)) + "px";
  };
  const hide = () => { at = -1; tip.hidden = true; svg.querySelector(".hair")?.remove(); };
  const pick = (e) => { if (!X) return; const r = svg.getBoundingClientRect(), fx = (e.clientX - r.left) * X.W / r.width; show(Math.round((fx - X.L) / ((X.W - X.L - X.R) / Math.max(1, n - 1)))); };
  svg.addEventListener("pointermove", pick); svg.addEventListener("pointerdown", pick); svg.addEventListener("pointerleave", hide);
  svg.addEventListener("blur", hide);
  svg.addEventListener("keydown", (e) => {
    const to = { Home: 0, End: n - 1, ArrowLeft: at < 0 ? n - 1 : at - 1, ArrowRight: at < 0 ? 0 : at + 1 }[e.key];
    if (to === undefined) return; e.preventDefault(); show(Math.max(0, Math.min(n - 1, to)));
  });
  const draw = () => {
    const W = host.clientWidth, H = host.clientHeight || 260, L = W < 520 ? 40 : 54, R = 12, T = 14, B = 26;
    const vals = series.flatMap((s) => s.v.filter(fin)); if (!vals.length) { svg.innerHTML = ""; return; }
    let lo = Math.min(...vals), hi = Math.max(...vals); if (lo === hi) { lo -= 1; hi += 1; }
    const n = labels.length, x = (i) => L + (W - L - R) * (n > 1 ? i / (n - 1) : 0), y = (v) => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    const gid = `chart-area-${++gradSeq}`, first = series.find((s) => s.v.some(fin));
    let g = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${first ? first.c : "var(--mute)"}" stop-opacity=".18"/><stop offset="1" style="stop-color:${first ? first.c : "var(--mute)"}" stop-opacity="0"/></linearGradient></defs>`;
    if (first) {
      const pts = first.v.map((v, i) => fin(v) ? `${x(i).toFixed(1)},${y(v).toFixed(1)}` : null).filter(Boolean);
      if (pts.length > 1) g += `<path d="M${pts[0]} L${pts.join(" L")} L${x(first.v.length - 1).toFixed(1)},${H - B} L${x(0).toFixed(1)},${H - B} Z" fill="url(#${gid})"/>`;
    }
    for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4, yy = y(v); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--line)" stroke-opacity=".75"/><text x="${L - 7}" y="${yy + 4}" text-anchor="end" font-size="10.5" fill="var(--mute)">${esc(yfmt(v))}</text>`; }
    const step = Math.max(1, Math.ceil(n / (W < 520 ? 4 : 8)));
    for (let i = 0; i < n; i += step) g += `<text x="${x(i)}" y="${H - 7}" text-anchor="middle" font-size="10.5" fill="var(--mute)">${esc(labels[i])}</text>`;
    for (const s of series) {
      let d = "", pen = false;
      s.v.forEach((v, i) => { if (fin(v)) { d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; } else pen = false; });
      g += `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="${s.w || 2}" stroke-linecap="round" stroke-linejoin="round"${s.dash ? ' stroke-dasharray="6 5"' : ""}/>`;
      if (!s.dash) {
        for (let i = s.v.length - 1; i >= 0; i--) if (fin(s.v[i])) { g += `<circle cx="${x(i)}" cy="${y(s.v[i])}" r="3.2" fill="${s.c}" stroke="var(--panel)" stroke-width="1.6"/>`; break; }
      }
    }
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.innerHTML = g;
    X = { x, y, L, R, T, B, W, H }; if (at >= 0) show(at);
  };
  host._ro?.disconnect();
  host._ro = new ResizeObserver(draw); host._ro.observe(host);
}

// Where one value sits among its peers: a grey strip of every peer, a tick at the median, a dot for this company.
// Neutral colours on purpose: higher is not better for every measure.
export function strip(values, me, d = 1) {
  const v = values.filter(fin).sort((a, b) => a - b); if (v.length < 8 || !fin(me)) return "";
  const lo = v[Math.floor(v.length * .05)], hi = v[Math.floor(v.length * .95)], span = hi - lo || 1;
  const at = (x) => Math.max(0, Math.min(100, 100 * (x - lo) / span)), med = v[Math.floor(v.length / 2)];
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
  return `<svg class="hist" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">${n.map((k, i) => `<rect x="${i * 100 / bins + .3}" width="${100 / bins - .6}" rx=".5" y="${24 - 22 * k / top}" height="${22 * k / top}" fill="${keep(lo + (i + .5) * w) ? "var(--ink)" : "var(--line-strong)"}"/>`).join("")}${[min, max].filter(fin).map((c) => `<line x1="${at(c)}" x2="${at(c)}" y1="0" y2="24" stroke="var(--hot)" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join("")}</svg>`;
}
