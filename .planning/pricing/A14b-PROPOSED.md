# A14b PROPOSED: two things A14 cannot do as written (needs the seat; nothing scored)

## 1. Rows sold after the National Blend archive ends

Written 2026-11-12 by the A14 build worker, before any F4 fit or any A14 score. A14.md is unchanged. The scorer has not run on real data.

### What
- The parsed National Blend (NBE) tables end at the 2026-05-05 01Z run at all 20 stations (part 2's `tab/meta_*.json`; A13d already noted "B3's rows end in May 2026"). Outcomes and MEX run to 2026-11-10.
- Part 2's NBE chance files, which A14 scores on, still hold contracts sold after that date: the "latest archived run" is then the 2026-05-05 run, which covers no window day, so part 2 gave them E0.
- Counted on forecast and contract columns only (no outcome read): 107,575 of 846,923 scored rows on the 15% line (12.7%) have a sale after 2026-05-05 01Z.

### Why it matters
- On those rows, A14 as written makes M3 quote E0 (the climate quote M0), and M3e becomes M2 (only piece (c), MEX, is left). B4 still reads MEX there.
- So 12.7% of M3's rows are not a Blend-fed quote at all. A13 already showed that a guidance reader beats the climate quote at every lead inside 10 days. These rows can turn K1 for M3 into "fails" for a reason that is a gap in the archive, not the Blend price. The same rows also enter K2, K3 and K4.

### Smallest change
- **Proposed:** leave out of every A14 maker, buyer and mark each contract x lead whose sale time is after the station's last archived NBE run (2026-05-05 01Z at all 20 stations). Count them and show the count in the report. F4's fit is not touched: label 2026 rows never enter any fit.
- **Alternative:** run as written, and show the count of these rows in the report. The seat then reads K1 to K4 knowing 12.7% of the rows are climate quotes for M3.

## 2. The no-edge rehearsal fails for B4 (A14: "a fault in the reading ... fixed in writing before any real score")

### What
- On A13's no-edge fake data (forecasts that know nothing about the day), run through the whole A14 pipeline with the fill reading in A14-NOTES.md (a guidance that covers no window day gets the fitting mean of its **statistic**; the feature is then that mean minus the line):
  - Pooled, 15% line, YES side, all stations: **B4 against M3e at lead 7: 293 taken, loss ratio 129%, interval 117% to 148%, picked-off +11.0 points.** That is "maker lost" on data with no forecast edge. Against M3 at lead 7: 1,033 taken, 105% (98% to 115%), +6.2 points (passes the bound, fails the "under 5 points" mark used by A13's no-edge test).
  - Every other pooled B4 cell (M3 and M3e, leads 1 to 14) passes. B2 passes everywhere (largest lower bound 97%).
  - The M3e lead-7 cell is almost all 7-day rain (268 of 293 taken; 123%, 113% lower bound) and 3-day rain (24 taken).
  - Results: `results/a14_fake/noedge/score.json`, log `results/a14_fake/noedge.log`.
- All checks passed on the fake data, including parity (1,901,592 rows) and the shuffled control (28 cells, largest 0.72 points).

### Why (my reading of the cause; no real data looked at)
- In the no-edge fake data the rain "forecast" is another day's rain: no information at all. Yet the fitted F4 rain weights on "statistic minus line" are 0.2 to 0.45 (standardised). The weight is earned by the **line** inside that feature: the line is a climate number, and it carries some information beyond E0 (the fake world rewards a better climate estimate: B0, the wider-season history, also beats M3 at every lead there).
- Model F (M3) has one such feature, so the line and the useless statistic share one weight. F4 has two. Where MEX covers no day (rain at lead 7 and beyond: MEX's 12Z rain stops at day 5), the A14-NOTES fill turns MEX's feature into "constant minus line", a **pure line feature** with its own weight. B4 then holds a climate recalibration M3 cannot match. It is not forecast skill.

### Smallest changes (the seat picks; nothing is chosen here)
- **(a)** Read A14's fill as filling the **feature** (statistic minus line) with its fitting mean, so a missing guidance adds a constant, not the line. Code ready: `A14_F4_FILL=feature`. Its no-edge rehearsal result: see "State while this waits" below.
- **(b)** Keep the fill as written and accept that the no-edge test shows a climate (line) edge, not a forecast edge, at that one cell: this contradicts A14's own rule, so it needs the seat's words.
- **(c)** Something else the seat writes.

## State while this waits (2026-11-13 about 00:37Z)
- Code done (`a14_*.py`, `a14_driver.sh`, `a14_launch.py`). No-edge fake rehearsal run once, as written: every check passed; B4 failed as in section 2.
- Since about 23:52Z the laptop gate has refused every new heavy step (other Claude and Codex processes hold about 7.6 GB, over the gate's 6.5 GB line). A queue is waiting on the gate, in this order: the section 2 alternative on the no-edge data (`a14_fake.py feature`, log `results/a14_fake/feature.log`), the edge rehearsal, the planted clock leak, then the real driver (features, pre checks, F4 fit with the A14-NOTES fill, post checks) which stops before scoring by design (log `results/a14.log`, marker `results/a14/A14-FINISHED`).
- The scorer has run 0 times on real data. To score once the seat has decided: `A14_SCORE=1 [A14B_NBE_LIVE=1] [A14_F4_FILL=feature] /opt/anaconda3/bin/python3 a14_launch.py` (a changed F4 fill needs the fit and post checks again, so do not set `A14_FROM=score` then).
