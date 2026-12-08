"""Build the public data files for the Tattva Research site from the NEPSE engine.

    python export.py                 # -> site/data/*.json
    python export.py --engine PATH   # engine checkout (default: Desktop\\NEPSE-System)

ALLOWLIST, NOT REDACTION. Every field written below is named here on purpose. The engine's
private files (data/holdings.csv, paper trades, reviews, the decision journal, CEO memos) are
never opened, and a final check refuses to write if a forbidden key or file name appears. No
Buffett label, accumulation list or other named rating is exported: the site shows data and
the reader's own screens, not Tattva's calls (legal checks pending, see plan.html).

WHAT IT CANNOT DO: the 40 delisted companies have prices but no fundamentals, so a screen run
in the past can never pick a company that later died (survivorship bias in the time machine).
Fiscal-year reports are assumed public from 15 October after the fiscal year ends. Cash
dividends are not in the returns.
"""
import csv, datetime as dt, json, os, re, statistics as st, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE = sys.argv[sys.argv.index("--engine") + 1] if "--engine" in sys.argv else os.path.join(
    os.path.expanduser("~"), "Desktop", "NEPSE-System")
OUT = os.path.join(HERE, "site", "data")
EXCLUDE_SECTORS = {13, 14, 15}          # mutual funds, promoter shares, debentures
START_MONTH = "2016-07"
FORBIDDEN = re.compile(r"holdings|paper_trades|wacc|journal|owner|\bqty\b", re.I)

sys.path[:0] = [ENGINE, os.path.join(ENGINE, "control_panel")]
os.chdir(ENGINE)
import adjusted as A                      # noqa: E402
import buffett_screen as BS               # noqa: E402
import panel_data as P                    # noqa: E402


def _json(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def r2(x, n=2):
    return None if x is None else round(x, n)


def fy_end_year(fy):
    """'082/083' -> 2026: the fiscal year ends mid-July of BS 2083 = AD 2026."""
    try:
        return 1943 + int(fy.split("/")[1])
    except (AttributeError, IndexError, ValueError):
        return None


def monthly(bars):
    """{YYYY-MM: last close in that month}."""
    out = {}
    for d, c in bars:
        out[d[:7]] = c
    return out


def months_between(a, b):
    y, m, out = int(a[:4]), int(a[5:]), []
    while "%04d-%02d" % (y, m) <= b:
        out.append("%04d-%02d" % (y, m))
        m += 1
        if m == 13:
            y, m = y + 1, 1
    return out


def at_or_before(bars, day):
    keys = [c for d, c in bars if d <= day]
    return keys[-1] if keys else None


def monthly_turnover(sym, months):
    """Median daily traded value (Rs) in each month, so the time machine can apply a liquidity floor point-in-time."""
    by = {}
    with open(os.path.join(ENGINE, "data", "history", sym + ".csv"), encoding="utf-8") as f:
        for r in csv.DictReader(f):
            try:
                v = float(r.get("totalTradedValue") or 0)
            except ValueError:
                continue
            if v > 0:
                by.setdefault((r.get("businessDate") or "")[:7], []).append(v)
    return [round(st.median(by[m])) if m in by else None for m in months]


def turnover_median(sym, n=60):
    vals = []
    with open(os.path.join(ENGINE, "data", "history", sym + ".csv"), encoding="utf-8") as f:
        for r in csv.DictReader(f):
            try:
                vals.append(float(r.get("totalTradedValue") or 0))
            except ValueError:
                pass
    tail = [v for v in vals[-n:] if v > 0]
    return st.median(tail) if len(tail) >= 20 else None


def latest_session():
    days = sorted(f[:10] for f in os.listdir(os.path.join(ENGINE, "data", "daily"))
                  if f.endswith(".csv") and not os.path.exists(os.path.join(ENGINE, "data", "daily", f[:10] + ".provisional")))
    return days[-1] if days else None


def year_rows(sym):
    """Point-in-time fundamentals: one row per fiscal year-end, with the date it is assumed public."""
    acts = {a.get("year"): a for a in _json(os.path.join(ENGINE, "data", "chukul", "bonus_%s.json" % sym), [])}
    out = []
    for r in BS.yearends(sym, n=12):
        fy, y = r.get("fiscal_year"), fy_end_year(r.get("fiscal_year"))
        if not y:
            continue
        nw, npf, eps = r.get("net_worth"), r.get("net_profit"), r.get("eps")
        roe = r.get("roe")
        if roe is None and npf is not None and nw:
            roe = 100 * npf / nw
        a = acts.get(fy) or {}
        # Book value per share from EPS / ROE: both are per-share or ratio figures, so chukul's
        # paid-up capital unit jumps (CLAUDE.md section 3; UNL read 4.8 million P/B) cannot reach it.
        bvps = 100 * eps / roe if (eps and roe and eps > 0 and roe > 0) else None
        out.append({"fy": fy, "avail": "%d-10-15" % y, "eps": r2(eps), "roe": r2(roe),
                    "npl": r2(r.get("npl")), "car": r2(r.get("capital_fund_to_rwa")),
                    "bvps": r2(bvps), "cash": r2(a.get("cash")), "bonus": r2(a.get("bonus"))})
    return out


def cagr(rows, key, years=3):
    v = [r[key] for r in rows if r.get(key) is not None]
    if len(v) <= years or v[-1 - years] <= 0 or v[-1] <= 0:
        return None
    return r2(100 * ((v[-1] / v[-1 - years]) ** (1 / years) - 1), 1)


def build():
    session = latest_session()
    today = dt.date.today().isoformat()
    names = {s["symbol"]: s for s in _json("data/chukul/stocks.json", [])}
    sectors = {s["id"]: s["name"] for s in _json("data/chukul/sectors.json", [])}
    syms = sorted(f[:-4] for f in os.listdir("data/history") if f.endswith(".csv")
                  and os.path.exists("data/chukul/report_%s.json" % f[:-4]))
    months = months_between(START_MONTH, (session or today)[:7])
    stocks, adj_m, raw_m, tv_m, fund = [], {}, {}, {}, {}
    for s in syms:
        meta = names.get(s, {})
        if meta.get("sector") in EXCLUDE_SECTORS:
            continue
        raw = A.raw_bars(s)
        adj, _ = A.bars(s)
        if len(raw) < 60 or not adj:
            continue
        rows = year_rows(s)
        yr = BS.yearends(s, n=3)
        kind = BS.kind(yr) if yr else "other"
        price, prev = raw[-1][1], raw[-2][1]
        last = adj[-1]
        hi = max(c for d, c in adj[-245:])
        y1, y3 = at_or_before(adj, (dt.date.fromisoformat(last[0]) - dt.timedelta(days=365)).isoformat()), \
            at_or_before(adj, (dt.date.fromisoformat(last[0]) - dt.timedelta(days=3 * 365)).isoformat())
        peak = max([c for d, c in adj if "2021-06-01" <= d <= "2021-12-31"] or [0]) or None
        trough = min([c for d, c in adj if "2022-01-01" <= d <= "2023-12-31"] or [0]) or None
        f = rows[-1] if rows else {}
        eps, bvps = f.get("eps"), f.get("bvps")
        paid = [r for r in rows if r.get("cash") is not None or r.get("bonus") is not None]
        div = paid[-1] if paid else {}
        cash = div.get("cash")
        tv = turnover_median(s)
        stocks.append({
            "sym": s, "name": meta.get("name") or s, "sector": sectors.get(meta.get("sector"), "Other"), "kind": kind,
            "last": raw[-1][0], "price": r2(price), "chg": r2(100 * (price / prev - 1)),
            "off_hi": r2(100 * (last[1] / hi - 1), 1), "r1y": r2(100 * (last[1] / y1 - 1), 1) if y1 else None,
            "cagr3": r2(100 * ((last[1] / y3) ** (1 / 3) - 1), 1) if y3 else None,
            "dd21": r2(100 * (trough / peak - 1), 1) if (peak and trough) else None,
            "rec21": r2(100 * (last[1] / peak - 1), 1) if peak else None,
            "fy": f.get("fy"), "eps": eps, "roe": f.get("roe"),
            "roe3": r2(st.mean([r["roe"] for r in rows[-3:] if r.get("roe") is not None]), 1) if any(r.get("roe") is not None for r in rows[-3:]) else None,
            "epsg3": cagr(rows, "eps"), "pe": r2(price / eps, 1) if eps and eps > 0 else None,
            "pb": r2(price / bvps, 2) if bvps and bvps > 0 else None, "npl": f.get("npl"), "car": f.get("car"),
            "cash": cash, "bonus": div.get("bonus"), "div_fy": div.get("fy"), "dy": r2(cash / price * 100, 2) if cash is not None else None,
            "turnover": round(tv) if tv else None})
        am, rm = monthly(adj), monthly(raw)
        adj_m[s] = [r2(am.get(m), 3) for m in months]
        raw_m[s] = [r2(rm.get(m)) for m in months]
        tv_m[s] = monthly_turnover(s, months)
        fund[s] = rows

    P.HISTORY.refresh()          # before ladder(): the proxy is built from this history
    lad = P.ladder()
    closes = {}
    for s in [x["sym"] for x in stocks]:
        for a in _json(os.path.join(ENGINE, "data", "chukul", "bonus_%s.json" % s), []):
            for kind_, key in (("Book close", "book_close_date"), ("AGM", "agm_date")):
                d = str(a.get(key) or "")[:10]
                if re.match(r"\d{4}-\d\d-\d\d$", d) and today <= d <= (dt.date.today() + dt.timedelta(days=60)).isoformat():
                    closes[(s, kind_, d)] = {"sym": s, "kind": kind_, "date": d, "cash": r2(a.get("cash")), "bonus": r2(a.get("bonus")),
                                             "last_day": P.last_day_to_qualify(d) if kind_ == "Book close" else None}
    daily = os.path.join(ENGINE, "data", "daily", "%s.csv" % session) if session else None
    up = down = 0
    if daily and os.path.exists(daily):
        for r in csv.DictReader(open(daily, encoding="utf-8")):
            try:
                c, p = float(r.get("closePrice") or 0), float(r.get("previousClose") or 0)
            except ValueError:
                continue
            if c and p:
                up += c > p
                down += c < p
    market = {"session": session, "proxy_off": r2(lad.get("proxy_off_pct")), "deploy": lad.get("deploy_frac"),
              "rungs": lad.get("rungs"), "proxy": lad.get("proxy"), "up": up, "down": down,
              "calendar": sorted(closes.values(), key=lambda e: (e["date"], e["sym"]))}
    strategies = parse_strategies()
    import market_rules as MR
    meta = {"built": dt.datetime.now().strftime("%Y-%m-%d %H:%M"), "session": session, "stocks": len(stocks),
            "band": MR.band(session or today), "band_since": MR.BANDS[-1][0],
            "months": [months[0], months[-1]], "fy_lag": "reports assumed public from 15 October after the fiscal year",
            "limits": ["The 40 delisted companies have prices but no fundamentals, so past screens never pick a company that later died.",
                       "Returns use bonus-adjusted prices and leave out cash dividends.",
                       "Fiscal-year figures come from company reports via chukul; some fields have known unit errors."]}
    files = {"meta.json": meta, "stocks.json": stocks, "prices.json": {"months": months, "adj": adj_m, "raw": raw_m, "tv": tv_m},
             "fundamentals.json": fund, "market.json": market, "strategies.json": strategies}
    blob = json.dumps(files)
    hit = FORBIDDEN.search(blob)
    if hit:
        raise SystemExit("refusing to write: forbidden key %r in the export" % hit.group(0))
    os.makedirs(OUT, exist_ok=True)
    for name, obj in files.items():
        with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
            json.dump(obj, f, separators=(",", ":"))
    return meta, {n: os.path.getsize(os.path.join(OUT, n)) for n in files}


def parse_strategies():
    """The strategy table from docs/SIGNALS.md, as published there."""
    text = open(os.path.join(ENGINE, "docs", "SIGNALS.md"), encoding="utf-8").read()
    block = text.split("### Every strategy tested", 1)[1].split("\n\n", 2)[1]
    rows = []
    for line in block.splitlines()[2:]:
        cells = [c.strip().replace("**", "") for c in line.strip().strip("|").split("|")]
        if len(cells) == 9:
            rows.append(dict(zip(["name", "rule", "trades", "win", "ret", "oos", "dd", "bh", "verdict"], cells)))
    return rows


if __name__ == "__main__":
    meta, sizes = build()
    print("session %s, %d stocks, months %s..%s" % (meta["session"], meta["stocks"], *meta["months"]))
    for n, b in sizes.items():
        print("  %-18s %7.1f KB" % (n, b / 1024))
