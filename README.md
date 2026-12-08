# Tattva Research

The public website built on the NEPSE research engine (`Desktop\NEPSE-System`, private repo `bpulksi/NEPSE-System`).
Evidence-first: screens the reader sets, point-in-time backtests against an equal-weight basket after costs and tax,
factual stock pages, and portfolios that stay in the reader's browser. No trade execution, no named buy or sell calls
(SEBON legal check pending; see `plan.html`).

    python export.py          # engine -> site/data/*.json (allow-listed public fields only)
    python -m http.server 8790 --directory site      # preview at http://127.0.0.1:8790

- `export.py` writes only fields it names, and refuses to write if a private key appears. It never opens the engine's
  holdings, paper trades, reviews, journal or memos.
- `site/` is a static app (no build step): `index.html`, `app.css`, `app.js`, data in `site/data/` (not in git).
- `plan.html` is the launch plan from the ten research agents (8 December 2026).

Not legal, tax or investment advice.
