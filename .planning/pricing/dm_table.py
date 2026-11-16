# A11 tables and the frozen failure rule, from results/mt_dm_<tag>/all.json.
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); TAG = sys.argv[1]; D = json.load(open(f"{HERE}/results/mt_dm_{TAG}/all.json")); REF = "no capital limit (reference, not a tier)"
print("PROVISIONAL until the pinned era5 arm reports. Simulation only: no real maker, buyer, fill or trade. all and mix rows assume demand holds at the higher price."); print()
def st(r): return f"LR {r['lr'] * 100:5.1f} ({r['lo'] * 100:.0f}-{r['hi'] * 100:.0f}) {r['word'][:9]}" if r.get("fills") and "lr" in r else "no fills"
def line(r, base=None):
    if not r.get("fills"): return "fills 0"
    return f"fills {r['fills']:>6.0f}" + (f" kept {100 * r['fills'] / base['fills']:3.0f}%" if base and base.get("fills") else "") + f" cash ${r['cash'] / 1e3:7.0f}k {st(r)} worst {r['worst_year']} ${r['worst_cash'] / 1e3:5.0f}k loss {r['loss_years']:.0f}/{r['years']} wiped {r['wiped_years']:.0f}"
VER = {}
for name, b in D.items():
    print(f"\n{name}: {b['contracts']:,} contracts, {b['cities']} cities, {b['hazards']} hazards, labels 2015-2026")
    clean = "not clean" not in name; patch = "patch" in name
    for bu, r in b["rotations"].items():
        c = r["choice"]; print(f" left-out {bu}, defence from {r['known']}: chosen on dev spread +{c['s']}c{' (none passed, max)' if c['flagged'] else ''}, decline above {c['t']}c")
        for v in ("V0", "V1", "V2"):
            if v not in r: continue
            x = r[v]; s = x["stats"]; print(f"  {v} price +{s['rise_c']:.1f}c ({s['rise_pct']:+.1f}%) mean ask {100 * s['mean_ask']:.1f}c, offered {100 * s['offered_share']:.0f}%, ask/payout {s['ask_over_payout']:.2f}, ask/chance {s['ask_over_chance']:.2f}")
            for tn, rows in x["tiers"].items():
                base = r["V0"]["tiers"][tn]; se = rows["sel"]; vm = se["vs_match"]; print(f"   {tn[:10]:10s} sel {line(se, base['sel'])} | picked {('%+.1f' % vm['picked_off_pts']) if vm['picked_off_pts'] is not None else 'n/a'} gap {vm['lr_gap'] * 100:+.0f} ({vm['lr_lo'] * 100:+.0f},{vm['lr_hi'] * 100:+.0f})"); print(f"   {'':10s} all {line(rows['all'], base['all'])}"); print(f"   {'':10s} mix {line(rows['mix'], base['mix'])}")
        cu = r["curve"]; print("  curve (read on scored years, can't pass the rule): " + " ".join(f"+{s}c:+{cu[s]['stats']['rise_c']:.0f}c/{(st(cu[s]['T0 1x']).split(' (')[0][3:] if cu[s]['T0 1x'].get('fills') else 'none')}({cu[s]['T0 1x'].get('fills', 0)})" for s in cu))
        if clean:
            for v in ("V0", "V1", "V2"):
                if v not in r: continue
                t = r[v]["tiers"]; n = t[REF]["sel"].get("fills", 0); byc = patch and bu == "E3"
                if byc: state = "not a test: can't fire on its own window"
                elif n < 100: state = f"barely fires ({n})"
                else:
                    fail = [tn for tn in ("T0 1x", "T1 1.5x") if t[tn]["sel"].get("fills") and t[tn]["sel"].get("lo", 0) > 1]; state = "FAIL " + ",".join(fail) if fail else "pass"
                VER.setdefault(name, {}).setdefault(v, {})[bu] = state
print("\nFAILURE RULE (A11): FAIL if the left-out buyer's lower bound is above 100% at T0 or T1. A variant survives only if no firing buyer fails.")
for name, x in VER.items():
    for v, q in x.items():
        f = [b for b, s in q.items() if s.startswith("FAIL")]; print(f" {name} {v}: {'FAILS' if f else 'survives'} | " + "; ".join(f"{b}: {s}" for b, s in q.items()))
print("\nDM-TABLE-END", TAG)
