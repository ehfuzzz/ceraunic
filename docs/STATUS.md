# Status, 2026-11-16

One page. Read this first; `.planning/` holds the history behind it.

## What Ceraunic is now

An RFQ venue for local weather risk. A buyer asks for a price on a contract (place, weather type, dates, line, side), makers answer with firm quotes, the best is taken, and a named weather reading settles it. A community vault (like Hyperliquid's HLP) quotes when no maker does. Test tokens only. Spec: `docs/RFQ-SPEC.md`. Code: `apps/venue/`.

The first idea, hedging businesses with Kalshi station ladders plus an on-chain residual pool, is research now, not the product. It is the source of the paper's numbers.

## Live

- **Public testnet:** https://testnet.ceraunic.com, live since 2026-11-12 01:19Z, unlisted. It runs on the shared Tokyo box behind a Cloudflare tunnel and settles on NASA POWER grid data. There are limits per visitor; the maker desk and vault deposits are closed. 25 accounts and 1 open position on 2026-11-16 (14 at the 2026-11-12 move). Health ok. The forecast server last failed at 15:06 UTC that day (HTTP 504). Details: `apps/venue/HOSTING.md`.
- **Landing page:** ceraunic.com (`apps/site/`).

## Evidence (all simulated or historical, no real trades)

- **Pricing:** method H-2.0 has been the default since 2026-11-11. It passed a frozen walk-forward backtest over 21 markets, both sides, against an ordinary buyer and a selective buyer with no forecast (`apps/venue/data/backtest/REPORT-v2.md`). 20 of 21 markets hold. **COLD NO does not hold:** 100.4% loss ratio (98.5–102.2), so the house keeps no margin there. PR #1 moved it to tier B.
- **Close-in prices:** close-in dates (under 14 days) lose to forecast readers, so they are tier B with small limits.
- **Hedge research (paper):** Kalshi station ladders track a heat payout about 0.95 of the way at the station. A local rain contract adds +0.229 [0.119, 0.318] of hedge quality on 26 pairs. No heat design passed the +0.10 bar (best +0.06).
- **Settlement source:** grid data and the nearest station disagree on 49% (heat) to 66% (wet day) of the days either one pays. So each contract names exactly one source (`docs/RFQ-SPEC.md` §3). Rain bursts can't settle on grid data.

## Open pull requests

- **#1:** COLD NO as tier B.
- **#2:** outside makers quote by key on the public testnet, plus a nightly backup and a health alert kit. Makers' guide: `apps/venue/MAKERS.md`.

## Not done

| Item | Who | Notes |
|---|---|---|
| Merge and deploy #1 and #2 | Owner | `node deploy/pack.mjs`, then `deploy/remote-install.sh`. Install `deploy/ops/` |
| Admit the first outside makers | Owner | `tools/new-maker.mjs`. None has signed on |
| Real users on the testnet | Owner | Accounts and positions are in `/healthz` and `/api/state` |
| Wallet sign-in, on-chain settlement | Build | Balances live in the state file. Contracts (`contracts/`) are tested on anvil only |
| HyperEVM testnet deploy | Owner | The script exists. The owner holds the key |
| Hourly and velocity readings, CLOUD, SNOW | Build | Tier B. No backtest has passed. CLOUD settles about 11 weeks late |
| Legal | Owner + counsel | No company formed. Offshore, non-US first is the plan. Counsel before any real money (`reports/pitch/15-*`) |
| Pitch decks | Owner | They tell the first (Kalshi-hedge) story and live under another login. They need a rewrite for the RFQ venue |
| Paper: deviation 6 | Owner's laptop | PRISM tmax 2026-08-01 for the discs. PRISM can't be reached from the cloud workspace and the raw cache is on the laptop. Commands in `.planning/HANDOFF.md`, 2026-11-16 |
| Paper: Kalshi settlement source | Done 2026-11-16 | Central Park's settled high matches the NWS report on 88 of 88 days since the change. `.planning/settlement-source-check/SUMMARY.md` |

## Ground rules

Testnet only, free data only, pre-register before any new number, never claim trading made money, owner runs every deploy. See `AGENTS.md` and `.planning/OWNER-RULINGS.md`.
