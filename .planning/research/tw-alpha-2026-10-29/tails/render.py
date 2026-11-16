"""Render tails.json into tables.md (no new numbers). uv run python .planning/research/tw-alpha-2026-10-29/tails/render.py"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
T = json.loads((HERE / "tails.json").read_text())
L = []


def k(x):
    return f"{x / 1000:,.0f}k"


def season_table(title, rows, J0, note=""):
    L.append(f"### {title}\n")
    if note:
        L.append(note + "\n")
    L.append("| season | premium in | payouts | residual P&L | hedge P&L | net | junior P&L (÷J0) | junior / senior after waterfall | max drawdown | capital need | worst 30 d |")
    L.append("|---|---|---|---|---|---|---|---|---|---|---|")
    for y, r in rows.items():
        wf = f"{k(r['junior_after_waterfall'])} / {k(r['senior_after_waterfall'])}" if "junior_after_waterfall" in r else "-"
        wiped = " WIPED" if r.get("junior_wiped") else ""
        L.append(f"| {y} | {k(r['premium'])} | {k(r['payouts'])} | {k(r['residual_pnl'])} | {k(r['hedge_pnl'])} | {k(r['net'])} | "
                 f"{k(r['junior_pnl'])} ({100 * r['junior_pnl'] / J0:+.0f}%) | {wf}{wiped} | "
                 f"{k(r['max_drawdown']) if 'max_drawdown' in r else '-'} | {k(r['capital_need']) if 'capital_need' in r else '-'} | "
                 f"{k(r['worst30']) if 'worst30' in r else '-'} |")
    L.append("")


def dist_table(title, keys):
    L.append(f"### {title}\n")
    L.append("| book | source | p1 | p5 | p25 | p50 | p75 | p95 | p99 |")
    L.append("|---|---|---|---|---|---|---|---|---|")
    for name in keys:
        d = T["dist"][name]
        for what, sub in (("season", "hist"), ("season", "boot7"), ("season", "boot30"), ("d30", "hist"), ("d30", "boot7")):
            p = d[what][sub]
            L.append(f"| {name} | {what} {sub} | " + " | ".join(k(p[f'p{q}']) for q in (1, 5, 25, 50, 75, 95, 99)) + " |")
    L.append("")


H, R, C = T["heat"], T["rain"], T["combined"]
L.append(f"# Tail tables (generated from tails.json, written {T['written_utc']})\n")
L.append(f"Heat J0 {k(H['J0'])}, S0 {k(H['S0'])}, C_30 {k(H['C30'])} (re-computed {k(H['C30_check'])}); 2009 weather-only loss {k(-H['weather_2009'])}. "
         f"Rain J0 {k(R['J0'])}, C_30 {k(R['C30'])} (two-leg joint), station-leg long C_30 {k(R['C30_station_long'])}. Combined J0 {k(C['J0'])}.\n")
L.append("All money in $; 'k' = thousands. Net = premium - payouts + residual + hedge (before treasury and senior coupon). "
         "Capital need = deepest point of cumulative pool P&L (after treasury and coupon) below the season start.\n")
L.append("## Per-season tables\n")
season_table("Heat, observed Kalshi-era seasons (May-Sep, simulated auctions on real quotes)", H["observed"], H["J0"])
season_table("Heat, modelled seasons 2000-2025 (Phase 4 capital scenario, priced daily at the cutoff)", H["model"], H["J0"],
             "Modelled premium is the same every season (per-month means of 2023-26); payouts carry the weather.")
season_table("Heat, modelled, cover priced before the ladder lists (climatology-priced sensitivity)", H["model_clim"], H["J0"])
season_table("Rain, observed May-Sep 2025 (NYC only) and 2026 (NYC all summer; other cities from 07-15 or 08-27)", R["observed"], R["J0"])
season_table("Rain, modelled May-Sep 1999-2025 (station leg from GHCN-D; residual = 2024-25 mean, constant)", R["model_MaySep"], R["J0"])
season_table("Combined heat + rain, modelled May-Sep 2000-2025", C["model"], C["J0"])
L.append("Combined observed (May-Sep): " + "; ".join(f"{y}: net {k(v['net'])}, junior {k(v['junior_pnl'])}" for y, v in C["observed"].items()) + "\n")

L.append("## Distributions (pool P&L after treasury and senior coupon)\n")
dist_table("Season and 30-day P&L percentiles", ["heat", "heat_clim", "rain_MaySep", "rain_year", "combined", "heat_full_hedge_whatif"])

L.append("## Capital need (survive the season)\n")
L.append("| book | worst historical season | 1-in-20 hist / boot7 / boot30 -> primary | 1-in-50 hist / boot7 / boot30 -> primary |")
L.append("|---|---|---|---|")
for name, d in T["dist"].items():
    c = d["capital_need"]
    L.append(f"| {name} | {k(c['worst_hist'])} | {k(c['1in20']['hist'])} / {k(c['1in20']['boot7'])} / {k(c['1in20']['boot30'])} -> **{k(c['1in20']['primary'])}** | "
             f"{k(c['1in50']['hist'])} / {k(c['1in50']['boot7'])} / {k(c['1in50']['boot30'])} -> **{k(c['1in50']['primary'])}** |")
L.append(f"\nWorst observed Kalshi-era season need: heat {k(T['observed_need']['heat'])}, rain {k(T['observed_need']['rain'])}.\n")

L.append("## Large-loss seasons and 30-day periods (threshold: loss >= 0.5 x J0 of the book)\n")
L.append("| book | kind | period | loss | tag | share (a) | top three losing components |")
L.append("|---|---|---|---|---|---|---|")
for f in T["flags"]:
    top = "; ".join(f"{a} {k(b)} ({c})" for a, b, c in f.get("top_losers", []))
    L.append(f"| {f['book']} | {f['kind']} | {f['period']} | {k(f['loss'])} | {f['tag']} | {f['share_a']:.2f} | {top} |")
L.append("")
(HERE / "tables.md").write_text("\n".join(L) + "\n")
print("tables.md", len(L))
