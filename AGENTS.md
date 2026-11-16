# AGENTS.md — weather-insurance

Read .planning/OWNER-RULINGS.md and .planning/PROJECT.md first, then .planning/STATE.md.

## Who does what (owner routing 2026-09-28, applied 2026-09-30)
- Fable 5.1 seat: orchestrator, planner, researcher, reviewer. Commits. Never the workhorse.
- Opus 5.5 high (`opus55-high`): hard execution — Solidity contracts, batch-auction / pool / risk / margin engines, the evaluation core, long multi-step builds.
- Opus 5.5 medium (`opus55-medium`): bounded evaluation, verdicts, research synthesis, fresh-eyes diff-vs-spec reviews, escalation target when a Sonnet worker fails once.
- Sonnet 5.5 high (`sonnet55-high`): default worker for easy/medium scoped work — data pulls, adapters, portal pages, report ports, doc edits, research shards.
- Sonnet 5.5 medium (`sonnet55-medium`): mechanical passes only (fetch/index, renames, formatting).
- Workers never commit, never create accounts or keys, never trade, never contact anyone, never touch mainnet. Detached headless runs use ~/.claude/bin/gsd-worker.sh (plan usage, never API).

## Hard rules
- Read-only against Kalshi. No orders, no keys. The order-book recorder is owned by the hl-mm session.
- Testnet only. The deployer key is the owner's; agents ship a deploy script and stop.
- Free data only (NOAA nClimGrid, PRISM, IEM ASOS, Kalshi keyless endpoints, public sales datasets). Open-Meteo is non-commercial: fine for a paper, not for the product.
- Pre-register evaluation rules (pass/fail thresholds, sample, method) in the phase's RESEARCH or PLAN before any number is produced. Record deviations.
- Point-in-time discipline: no look-ahead in joins (grid label D = calendar D+1 for nClimGrid; Kalshi Chicago closes 06:00Z; TWC vs NWS settlement source), UTC timestamps everywhere.
- Owner writing-style guide (memory `owner-writing-style`) applies to decks, memos and anything in the owner's voice.

## Testing rules (owner, 2026-09-23, inherited from defi-options)
Most auto-written unit tests restate the code or the config they follow, always pass, and break on every refactor. Do not write those.
- No test that mirrors the code: no asserting a registry equals its own YAML, a schema has the columns it declares, a function called the function it calls, or a constant is the constant.
- Before testing anything in isolation, write down how it could fail in a way that silently corrupts data or loses money; test only those. Examples that belong: look-ahead in a point-in-time join, a margin guard letting exposure exceed the cap, auction clearing that mints or burns value, settlement on a revised grid value without the stated policy, non-UTC timestamps, a hedge ratio computed on the hold-out days.
- Prefer end-to-end runs on small fixture data that produce a verifiable, repeatable artifact (a report file, a manifest, a Parquet partition with known row counts) and assert on the artifact.
- A test that must change whenever a config list changes is a mirror test; delete it or turn it into a property.
- Test count is not a metric.

## Portal (apps/portal)
Next 16: read `apps/portal/node_modules/next/dist/docs/` before writing portal code; see apps/portal/README.md.

## Worker transport (owner ruling 2026-09-30 ~23:55Z, supersedes the Agent-tool worker rows above)
Workers run as headless `claude -p` on the CLI login (Qasim Omer's account) via `scripts/qrun.sh <name> <opus|sonnet> <low|medium|high> <cwd> <brief-file>`. Model/effort mapping stays: hard → opus high, bounded eval/escalation → opus medium, default → sonnet high, mechanical → sonnet medium. Seat = orchestrate, review, commit only. Workers never commit. Brief files live in the seat scratchpad; each worker gets a file inbox it checks between steps.
