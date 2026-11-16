# A12 tables and the frozen failure rule, from results/pd_<tag>/all.json. Compare against A11's undefended single-contract rows.
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); TAG = sys.argv[1]; D = json.load(open(f"{HERE}/results/pd_{TAG}/all.json")); A11 = json.load(open(f"{HERE}/results/mt_dm_{TAG}/all.json")); REF = "no capital limit (reference, not a tier)"; TN = ["T0 1x", "T1 1.5x", "T2 2x", "T3 3x", "5x no caps", REF]
print("PROVISIONAL until the pinned era5 arm reports. Simulation only: no real maker, buyer, fill or trade. all and mix rows assume demand holds."); print()
def st(r): return f"LR {r['lr'] * 100:5.1f} ({r['lo'] * 100:.0f}-{r['hi'] * 100:.0f}) {r['word'][:9]}" if r.get("fills") and "lr" in r else "no fills"
def line(r, base=None):
    if not r.get("fills"): return "fills 0"
    pk = f" packs {r['packs']:.0f}" if "packs" in r else ""; pm = f" prem ${r['premium'] / 1e3:.0f}k" + (f" ({100 * r['premium'] / base['premium']:.0f}% of single)" if base and base.get("premium") else ""); kept = f" kept {100 * r['fills'] / base['fills']:.0f}%" if base and base.get("fills") else ""
    return f"fills {r['fills']:>6.0f}{kept}{pk}{pm} cash ${r['cash'] / 1e3:6.0f}k {st(r)} worst {r['worst_year']} ${r['worst_cash'] / 1e3:5.0f}k loss {r['loss_years']:.0f}/{r['years']} wiped {r['wiped_years']:.0f}"
def pick(r):
    v = r.get("vs_match")
    if not v or v.get("picked_off_pts") is None: return ""
    return f" | picked {v['picked_off_pts']:+.1f} gap {v['lr_gap'] * 100:+.0f} ({v['lr_lo'] * 100:+.0f},{v['lr_hi'] * 100:+.0f})"
def state(bu, t, patch, packs=False):
    n = t[REF]["sel"].get("fills", 0); pk = t[REF]["sel"].get("packs", 0)
    if patch and bu == "E3": return "not a test"
    if n < 100 or (packs and pk < 30): return f"barely fires ({n}" + (f" legs, {pk} packs)" if packs else ")")
    f = [tn[:2] for tn in ("T0 1x", "T1 1.5x") if t[tn]["sel"].get("fills") and t[tn]["sel"].get("lo", 0) > 1]; return "FAIL " + ",".join(f) if f else "pass"
def verdict(q):
    f = [b for b, s in q.items() if s.startswith("FAIL")]; p = [b for b, s in q.items() if s == "pass"]; bf = [b for b, s in q.items() if s.startswith("barely")]
    return ("FAILS" if f else ("no test: no buyer still trades" if not p else "no firing buyer fails")) + f" | {len(f)} fail, {len(p)} tested pass, {len(bf)} barely fire"
RULE = []
for name, X in D.items():
    patch = "patch" in name; base = A11[name]["rotations"]; print(f"\n======== {name}")
    print("\n-- Arm 2 lead"); L = X["lead"]; print(" left out:", L["left_out"] or "none")
    for ld, r in L["leads"].items():
        s = r["stats"]; print(f" Lead {ld}: mean ask {100 * s['mean_ask']:.1f}c, rise against 30-day quote {s['rise_vs_30_c']:+.2f}c, ask/payout {s['ask_over_payout']:.2f}, ask/chance {s['ask_over_chance']:.2f}"); q = {}
        for b, v in r["buyers"].items():
            for tn in TN:
                x = v["tiers"][tn]; bb = base[b.replace(" peek", "")]["V0"]["tiers"][tn]["sel"] if b.replace(" peek", "") in base else None; print(f"  {b:8s} {tn[:10]:10s} sel {line(x['sel'], bb)}{pick(x['sel'])}")
                if tn in ("T0 1x", "T1 1.5x"): print(f"  {'':8s} {'':10s} mix {line(x['mix'])}")
            if b != "M2 peek": q[b] = state(b, v["tiers"], patch)
        print(f"   all at T0: {line(r['buyers'][list(r['buyers'])[0]]['tiers']['T0 1x']['all'])}"); RULE.append((name, f"lead {ld}", verdict(q), q))
    print("\n-- Arm 3 per-buyer caps"); C = X["caps"]; print(" buyer's worst case wanted per year: " + ", ".join(f"{b} ${v / 1e3:.0f}k" for b, v in C["wants"].items())); sets = list(next(iter(C["buyers"].values())))
    for se in sets:
        print(f" {se}"); q = {}
        for b, res in C["buyers"].items():
            rows = res[se]
            for tn in TN:
                x = rows[tn]; bb = base[b]["V0"]["tiers"][tn]["sel"]; print(f"  {b:6s} {tn[:10]:10s} sel {line(x['sel'], bb)}{pick(x['sel'])}" + (f" h {x['h']:.3f}" if x.get("h") else ""))
                if "mix" in x and tn in ("T0 1x", "T1 1.5x"): print(f"  {'':6s} {'':10s} mix {line(x['mix'])}")
            q[b] = state(b, rows, patch)
        RULE.append((name, f"caps {se}", verdict(q), q))
    print("\n-- Arm 1 packs, Arm 4 pack + small price")
    for pt, r in X["packs"]["types"].items():
        s = r["stats"]; print(f" {pt}: packs a year {s['packs_per_year_median']:.0f}, effective independent about {s['n_eff_per_year']:.1f} (mean pair correlation {s['rho'] if s['rho'] is None else round(s['rho'], 3)}), legs per pack {s['mean_legs_per_pack']:.0f}, legs a year {s['legs_per_year_median']:.0f}, legs kept after look-ahead guard {100 * s['legs_kept_after_guard']:.0f}%, thin packs dropped {s['thin_dropped']}, mean ask {100 * s['mean_ask']:.1f}c against {100 * s['mean_base30']:.1f}c single, ask/payout {s['ask_over_payout']:.2f}, ask/chance {s['ask_over_chance']:.2f}")
        print("  controls:", {k: (v["fires"], None if v["mean"] is None else round(v["mean"], 2)) for k, v in r["control"].items()}); V = r["V0"]; print(f"  all T0: {line(V['all']['T0 1x'])}"); print(f"  all T1: {line(V['all']['T1 1.5x'])}"); print(f"  all ref: {line(V['all'][REF])}"); q = {}
        for b, v in V["buyers"].items():
            print(f"  {b} fired {v['fire']['packs_fired']} of {v['fire']['packs_offered']} packs" + (" (LOOK-AHEAD UPPER LIMIT, doesn't count)" if b == "M2 peek" else ""))
            for tn in TN:
                x = v["tiers"][tn]; bb = base[b]["V0"]["tiers"][tn]["sel"] if b in base else None; print(f"   {tn[:10]:10s} sel {line(x['sel'], bb)}{pick(x['sel'])}")
                if tn in ("T0 1x", "T1 1.5x"): print(f"   {'':10s} mix {line(x['mix'])}")
            if b != "M2 peek": q[b] = state(b, v["tiers"], patch, True)
            z = r["size_5k"][b]; print(f"   $5k pack T0 {line(z['T0 1x'])}"); print(f"   $5k pack T1 {line(z['T1 1.5x'])}")
        RULE.append((name, f"pack {pt}", verdict(q), q))
        for nm, R4 in r.get("arm4", {}).items():
            q = {}
            for b, a in R4.items():
                c = a["choice"]; print(f"  Arm 4 {nm} {b}: spread +{c['s']}c{' (none passed on dev, max)' if c['flagged'] else ''}, rise +{a['rise_c']:.1f}c ({a['rise_pct']:+.0f}%), ask {100 * a['mean_ask']:.1f}c, ask/chance {a['ask_over_chance']:.2f}"); v = a["V"]["buyers"][b]
                for tn in TN:
                    x = v["tiers"][tn]; print(f"   {tn[:10]:10s} sel {line(x['sel'])}{pick(x['sel'])}")
                print(f"   all T0: {line(a['V']['all']['T0 1x'])}"); q[b] = state(b, v["tiers"], patch, True)
            RULE.append((name, f"pack {pt} + {nm}", verdict(q), q))
print("\nFAILURE RULE (A12): FAIL if the buyer's lower bound is above 100% at T0 or T1. A pass counts only if the buyer still trades.")
for n, a, v, q in RULE: print(f" {n} | {a}: {v} | " + "; ".join(f"{b}: {s}" for b, s in q.items()))
print("\nPD-TABLE-END", TAG)
