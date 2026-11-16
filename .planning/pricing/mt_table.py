# A10 tables from results/mt_<tag>/all.json.
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); TAG = sys.argv[1]; D = json.load(open(f"{HERE}/results/mt_{TAG}/all.json"))
print("PROVISIONAL until the pinned era5 arm reports. Simulation only. No real maker, buyer, fill or trade. Dollars: premium and payouts are simulated cash; per-$100 is volume-neutral."); print(open(f"{HERE}/results/mt_{TAG}/known_answers.json").read().replace("\n", " ")[:400])
def row(n, r):
    if not r.get("fills"): return f"  {n:16s} fills 0 of {r.get('wanted', 0)}"
    vs = r.get("vs_match"); v2 = r.get("vs_hedge50"); e = f" | vs match: picked-off {vs['picked_off_pts']:+.1f} pts, LR gap {vs['lr_gap'] * 100:+.1f} ({vs['lr_lo'] * 100:+.1f} to {vs['lr_hi'] * 100:+.1f}), cash gap ${vs['cash_gap']:,.0f} (${vs['cash_lo']:,.0f} to ${vs['cash_hi']:,.0f})" if vs else ""
    if v2: e += f" | vs hedge50: cash gap ${v2['cash_gap']:,.0f} (${v2['cash_lo']:,.0f} to ${v2['cash_hi']:,.0f})"
    return f"  {n:16s} fills {r['fills']:>6,} of {r['wanted']:>6,} prem ${r['premium']:>10,.0f} paid ${r['paid']:>10,.0f} cash ${r['cash']:>10,.0f} per$100 {r['cash_per_100_premium']:+6.1f} LR {r['lr'] * 100:6.1f} ({r['lo'] * 100:.0f}-{r['hi'] * 100:.0f}) {r['word'][:11]:11s} worst {r['worst_year']} ${r['worst_cash']:>9,.0f} lossyrs {r['loss_years']}/{r['years']} wiped {r['wiped_years']} short {r['worst_shortfall']:.1f} payout {100 * r['payout_rate']:.1f}%" + (f" thin {r['thin_years']}" if r["thin_years"] else "") + e
for name, b in D.items():
    print(f"\n{name}: {b['contracts']:,} contracts, {b['cities']} cities, {b['hazards']} hazards, labels 2015-2026 (2026 partial)")
    for tn, rows in b["tiers"].items():
        print(f" {tn}"); print("  non-selective, no assumed fills: 0 fills, $0 by definition (no real buyer exists)")
        for fl, r in rows.items(): print(row(fl, r))
    for tn, rows in b.get("equity_25k", {}).items():
        print(f" $25k equity, {tn}")
        for fl, r in rows.items(): print(row(fl, r))
print("\nMT-TABLE-END", TAG)
