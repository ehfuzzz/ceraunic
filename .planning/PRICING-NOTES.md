# Pricing walk-forward: progress notes
- 02:45 ET read brief. 02:48 ET Open-Meteo returns 429 "daily limit" on this address, resets 00:00Z 11-04 (quota was used by something else before this lane). No AWS IP used to dodge it. Primary arm switched to NASA POWER, the demo's own fallback, 45 years per point. ERA5 pull queued for after reset (pid in shell, log data/cache/wxprice/era5/pull.log).
- 02:52 governor restarted. POWER and GHCN pulls queued.
- 03:16 F3 caught a real look-ahead in estimator E6: its pooled 10y vs 20y gap read label Y-1 windows that can end after an early sale in label Y. Fixed (labels up to Y-2) before any outcome or dev score was read. Book rebuilt. F4 found 5 of 5,760 gaps, all at the series' first days (label 1991, Jan 1); fixed by treating days before the series as missing, as the engine does.
- F1 result to keep: even with no trend at all, picking a line from the same 10 years gives a +1.4 point hit-vs-price gap. That is the selection effect, not climate.
- ~03:32 Dev: E0 worst of 18 on log loss, E9b best simple, M2 best overall. Held-out one pass done (A3, A4). Monsoon LR > 100% in every candidate on held-out. Long history alone (E9b) got worse in the recent block on heat and cold: warming, as feared. E3 (wider season, no new data) holds up on both.
- Book H: 59.5% warned, 10.7% moved for cost, per-day YES hedges loss ratio 43%: per-day cover is grossly overpriced by the flat half-spread.
- ~04:04 Report written. F6 passed on demo and patched engine. Arm E waits for the Open-Meteo reset (pull at 2026-11-04 00:01Z, then run_arm_e.sh).
- 18:14 ET: the first arm E wait (pids 13695, 26268) died when the app restarted. Relaunched fully detached: arm_e_launch.py -> arm_e_driver.sh, starts 2026-11-04 00:01Z, lapgov before each heavy step and each pull request, rsswatch stops any process over 1400 MB. Units now persist in era5/units.json, limit 9,500. q1.py lightened after a dry run on arm S passed 1.4 GB: now peaks 1,196 MB on 2.77M rows (arm E about 1.15M), and results/q1_S.json is byte-identical. Daily conversion checked against the demo's London table: all 8 fields match. Old run_arm_e.sh is replaced.

## NCEI re-pull (coordinator request, 11-03 late)
- A7 written and hashed before any score on the new data. Arm SN = same stations, NCEI copy. Files: pull_ghcn_ncei.py, sn_gain.py, run_book_sn.py, sn_wrap.py, sn_compare.py, sn_driver.sh, sn_score.sh, sn_launch.py. Relaunch after a kill: `/opt/anaconda3/bin/python3 ~/Desktop/weather-insurance/.planning/pricing/sn_launch.py`. Finished files are skipped.
- Pull finished 23:48:47Z, before the owner's cellular window. Download about 29.5 MB. Nothing more to download.
- Gain is much smaller than the request assumed. Temp station-days after 2025-02: 10,922 old, 14,405 new. Only 7 of 58 cities changed at all (denver, houston, losangeles, miami, newyork, phoenix, seattle, all US); 51 are byte-identical after rounding. NCEI does not rescue the rest: 35 of 58 temp stations last report before 2026 on NCEI too, and only 17 reach 2026-10.
- Rebuilt accra from the new file: frame equals the old book exactly, so code and inputs line up.
- Gate failing on swap (3,237 MB vs 3,000) at 23:52Z, so the book step is waiting.
- 23:59Z: gate stuck on swap (about 3,200 MB vs 3,000) with battery at 10%, so per the coordinator's rule the re-score moved to spot box i-01e8375a7c5c50602 (m8g.xlarge, us-east-2c, $0.072/h, project=wxprice, Name=wxprice-sn, self-shutdown 120 min, ledger row written). Input was a 7.5 MB upload. Results go to s3://hlmm-use2-5325/autoresearch/wxprice/sn. Local sn_driver stopped (my own process). The box rebuilds old S and S21 too, then checks them against the laptop's q1_S.json.

## After the laptop reboot (02:40Z)
- Box i-01e8375a7c5c50602 finished before the reboot, 23:59 to 00:09:47Z, about $0.013, self-terminated, no volume left. Results copied to results/box_sn. The box's own check step failed on Apple "._" tar files only; the file-by-file comparison was done from S3 ETags instead: 51 identical, 7 differ.
- Report corrected. TRIALS total 940 after this addition. A7 hashed.
- Scratch left in s3://hlmm-use2-5325/autoresearch/wxprice/sn: 441 MB, about $0.01 a month. Rebuild is about $0.02. Waiting on an owner OK to delete it (rule 9).
- Arm E: driver pid 3955, relaunched by the coordinator 02:36Z, pull running. I did not start a second one.
- 02:42Z: arm_e_watch.py running (pid in era5/watch.pid, log results/arm_e_watch.log). Over 15 min of "lapgov wait" at a step after the pull: writes ledger row and rate, uploads, launches spot box (wxprice-e), stops the local driver, relaunches the box if it dies, copies results back and stamps the end marker into arm_e.log. A stall at the pull only gets a note, because the units stay on this address. Dead driver with no end marker: relaunched, up to 5 times. Neither the driver nor the watchdog survives a laptop reboot.

## Arm E landed (05:05Z)
- ARM-E-DONE 04:55Z on the laptop; the watchdog never had to move it and exited. Budget stop at 9,441: 33 of 64 cities, no partial files.
- Gate failing on swap (about 5.7 GB), so A8 reads ran on spot box i-0eaa91b1d153eb970 (m8g.xlarge, $0.065/h, 05:01-05:05Z, about $0.005). Results in results/box_eread. Report section "Arm E: the demo's real source" written. TRIALS total 1134.
- Scratch in s3://hlmm-use2-5325/autoresearch/wxprice: 581 MB (sn 441, eread 140; e never created). Left for an owner OK to delete.

## Pinned era5 armed (05:19Z)
- Owner: pin models=era5, skip the other 31 default-model cities, leave S3 scratch alone. A9 hashed before any pinned data. Measured cost from X-RateLimit-Cost: 14 days 1.0, one year 13.04, same on default and era5, so a whole city is about 350 units. Tests used about 28 units today.
- Parity passed: London 2016-07..2017-06 through the new puller equals the earlier cmp era5 file on all 8 fields. E's series through run_book_ep rebuilt E's book exactly (houston, london). ep_read on E against E gives EP-E of 0.0 everywhere. Reset seen at 00:00:36Z.
- Driver pid in data/cache/wxprice/era5p.pid, log results/arm_ep.log, details results/ep/. Relaunch: /opt/anaconda3/bin/python3 ~/Desktop/weather-insurance/.planning/pricing/ep_launch.py. Doesn't survive a reboot; finished cities and steps are skipped on relaunch. No login item or scheduled entry.

## Maker-tier stress with a selective buyer (07:23Z), PROVISIONAL
- A10 frozen with sha bc80ac94fbe4093d before any result. Its shuffled-signal control failed closed (-1.6 to -1.9 points), nothing read. A10b (sha 208ab6459ada16a7) added a 2-cent ask band to the match; control then -0.02 to -0.15. Results: results/mt_current.txt and results/mt_current/. Rerun after EP33-DONE: python3 mt_rerun.py (path tested with E books standing in for EP).
- No Open-Meteo calls. Didn't touch the EP driver, era5p or arm_ep.log. Nothing published, demo unchanged.

## Defended maker against an unseen buyer (07:38Z), PROVISIONAL
- A11 frozen, sha c7173a789b68ea67, before any defended price was scored. Results: results/dm_current.txt, results/mt_dm_current/. Rerun after EP33-DONE: python3 dm_rerun.py, which runs the A10 rerun first if needed. Check path tested with E books standing in for EP.
- Correction to A10: the patch M2 row on POWER is invalid. M2 was scored on demo lines, and patch lines differ on about 45% of rows. mt_run.py now uses M2 on demo rows only. results/mt_current keeps the old run unchanged.
- No Open-Meteo calls. Didn't touch the EP driver, era5p or arm_ep.log. Nothing published, demo unchanged.

## Contract design against selective buyers (08:21Z), PROVISIONAL
- A12 frozen, sha 2eb15b0d4bfa916a, before any design was scored. The first run stopped on the pack shuffled control (POWER patch, HRS, Zrec), with no result read. Diagnosis and amended control in A12b, sha in PREREG.sha256. All pack blocks reran; the earlier pack files stay unread in results/pd_current/pre_A12b_unread/.
- Results: results/pd_current.txt, results/pd_current/. Rerun after EP33-DONE: python3 dm_rerun.py, which runs A10 if needed, then A11, then A12.
- Lead 30 reproduces A11's undefended rows exactly on all four books. z at lead reproduces the book's z30 on all 262,831 rows at lead 30. Leads 60, 90 and 180 pass the book-support checks. M2 past 30 days and on packs is left out; only a labelled look-ahead row runs.
- No Open-Meteo calls. Didn't touch the EP driver, era5p or arm_ep.log. Nothing published, demo unchanged.
