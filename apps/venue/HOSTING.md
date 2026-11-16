# Hosting the live testnet: prepared, not done

Nothing here is deployed. No login, deploy or publish command has been run. Today the live testnet runs on one machine: `node server.js --mode live`, on 127.0.0.1 only.

## Update, round 5 (Job H): public mode and a deploy kit are built, still nothing deployed

`node server.js --mode live --public` adds what path A lacked: limits per visitor, the maker desk and vault deposits closed, strict headers, `/healthz`, a request log, fewer state writes with dated copies (API.md, version 4.1). `deploy/` holds `pack.mjs`, the systemd unit and `install.sh` for an Amazon Linux 2023 arm64 box behind a tunnel. The lists below are as written before that; "Not prepared" items 2 and 3 are now covered for path A, HTTPS by the tunnel.

## What a public testnet needs

One always-on process that owns the state, a public HTTPS address in front of it, and outbound access to `power.larc.nasa.gov` and nothing else. Two ways to get that.

**A. A small always-on host (works with the code as it is).**
1. Any small Linux machine with Node 22: 1 CPU and 1 GB of memory is plenty (the server used 59 MB with three cell records loaded; its record cache is capped at 48 daily and 12 hourly records in memory, under 200 MB).
2. A reverse proxy or tunnel in front for HTTPS and per-address rate limits (the server itself listens on 127.0.0.1 and has no HTTPS and no per-visitor limit).
3. A supervisor that restarts the process, and a disk that survives restarts for `var/` (the state file and the weather records). A restart loses nothing: the state file is rewritten after every change.
4. A copy of `var/live-state.json` somewhere else now and then, if the testnet's balances should outlive the machine.
5. Leave these out of what is copied to the host: `src/forecast.js`, `data/forecast/`, `data/hourly/` (not cleared; live mode does not read them even if present), `dist-demo/`, `test/`, `contracts/`.

**B. A Cloudflare Worker with a Durable Object (the target; needs a build job first).**
1. One Durable Object holds the engine, as the Node process does now: one thread, one state. The engine files are already free of Node-only code (the public demo runs them in a browser).
2. To write, about one job: a Worker entry in place of `server.js` and `src/live/live.js` (state in the object's storage instead of a file; cell records in an R2 bucket instead of `var/cache`; an alarm every 15 minutes instead of the timer; Web Crypto instead of `node:crypto`), and a wrangler file under a new project name. Suggested name: `ceraunic-testnet`. It does not exist; nothing was created.
3. Needs the paid Workers plan: loading a new cell parses a 1 to 4 MB answer, more CPU than the free plan allows per request. Memory per object is 128 MB, so the in-memory record cap must drop to about 20 daily and 6 hourly records.
4. The screens are static files and can be served by the same Worker, as the public demo is.

## What is prepared

1. Live mode as one Node process with a state file (`--state`) and a record folder (`--cache`), restored at start; stop with SIGTERM and it saves first.
2. Accounts with bearer tokens; the state file holds token hashes only. A cap of 50,000 accounts.
3. Brakes on the data source: one request at a time, 2 seconds apart, one request per new cell ever, at most 4 new records per call and 120 new cells an hour, small daily refreshes only for cells with open positions.
4. The forecast method and the uncleared station and forecast files are never loaded by a live start.
5. Tests that run the live server end to end on a fake data source, including a restart from the state file.

## Not prepared

1. No Worker code and no wrangler file for the testnet.
2. No HTTPS, no per-visitor rate limit, no monitoring or alerting, no log of who did what beyond the venue's own activity log.
3. The state is one JSON file rewritten whole after every change. Fine for hundreds of accounts; slow past a few thousand active ones.
4. No wallet sign-in and no chain. Balances are numbers in the state file.

## The owner must approve, before anything goes public

1. Going public at all, on A or B, and the monthly cost of that choice.
2. The public address (domain or subdomain) and the project name.
3. That the forecast-priced close-in method is off in the live build until a cleared live forecast feed exists. Contracts that start within 14 days are priced from past weather with the small tier B limits, and anyone reading a forecast can beat them (test tokens only).
4. Calling NASA POWER from a public service on visitors' demand (one request per new grid cell, the brakes above), and the NASA credit line on the site.
5. The market list as it stands: `CLOUD` and `CLOUD-JUMP` settle about 11 weeks after their window (the source's delay); `SNOW` and `SNOW-1DMAX` settle on whole-cell snowfall, not the backtested land-only column; `HAIL`, `LIGHTNING` and `LIGHTNING-RATE` are removed.
6. Open sign-up: anyone can open a test account and take 10,000 tUSDC a day. The rate limits to put in front (suggested: 10 new accounts and 600 calls per address per hour).
7. The maker desk in public: today any test account can quote as the shared maker "Your desk" and top up a maker's collateral with new test tokens. Approve leaving it open, or have it hidden and closed for the public testnet.
8. Vault deposits stay closed to the public (only the two seed depositors, which nobody can sign in as).
9. The words on the page: "Testnet. Test tokens have no value.", and whether a terms and privacy page is needed (the server stores no personal data: an account is a random address and a token kept in the visitor's browser; a proxy would see addresses).
10. Who runs the deploy and holds the hosting login (agents ship the files and stop), and whether the testnet's balances may be wiped on an upgrade.

## Live since 2026-11-12 01:19Z (owner's go; Trading seat agreed the box)

- Public address: https://testnet.ceraunic.com (unlisted; search engines told not to list it).
- Box: since 2026-11-12 11:48Z the shared Tokyo box `i-0f508e144c5c06b09` (the recorder box; moved there by the Trading seat with Comparand, owner's ruling; dark 11:40 to 11:48Z; state copied across). Before that `analogmcp-host` (i-085756c93d98f87a8), now disabled and kept 48 hours as the way back: never deploy to it. The box is shared with about 30 recorder services: keep the caps. Own user `ceraunic`, unit `ceraunic-testnet.service` on 127.0.0.1:8796, `MemoryMax=400M`, `CPUQuota=50%`, strict sandbox. No inbound port. No new AWS cost.
- Path: Cloudflare Worker `ceraunic-testnet` (custom domain) -> Workers VPC service `ceraunic-testnet` (01a1cd4b-56f9-7ad1-bb20-c5da51837d49) -> tunnel `analogmcp-tokyo` -> the unit. The Worker marks pages `no-transform` so Cloudflare does not add its analytics script.
- Release: `ceraunic-testnet-7d95653.tar.gz`, sha256 595dbbb6f59210de41ca7d51724d71ee75359b840c6a7a47e409ada8ecd59a8c (upgraded 2026-11-12 02:14Z from c1d1bea; accounts and positions kept). State and weather cache in `/var/lib/ceraunic-testnet`.
- Upgrade: `node deploy/pack.mjs`, then `deploy/remote-install.sh dist-testnet/<tarball>` (the owner runs it; the seat's app blocks remote shell writes). Worker: `wrangler deploy --config deploy/edge/wrangler.testnet.jsonc`.
- Remove: on the box `systemctl disable --now ceraunic-testnet && rm -rf /opt/ceraunic /var/lib/ceraunic-testnet /etc/systemd/system/ceraunic-testnet.service && userdel ceraunic`; then `wrangler delete --config deploy/edge/wrangler.testnet.jsonc` and `wrangler vpc service delete 01a1cd4b-56f9-7ad1-bb20-c5da51837d49`.
- Moved with the Comparand tenant to the unified Tokyo box on 2026-11-12 (pareto-prime `work/ops/tokyo-unified/`). Checked from outside after the move: 14 accounts and the open position kept, a quote at a new coordinate (fresh NASA fetch from the new box) in 2.9 s, the 11th new account refused, maker desk and vault deposits closed.
- Checked from outside at launch: coordinate quote and take on the page; the 11th new account from one address refused (forged visitor headers ignored); maker desk, vault deposits and clock closed; phone width; no console errors.

## Added 2026-11-16: outside makers by key, and an ops kit (built, not deployed)

- **Outside makers.** `--makers /var/lib/ceraunic-testnet/makers.json` (now in the unit). Each admitted maker quotes by API with its own key. The shared maker desk and top-ups stay closed. API.md version 4.4, `MAKERS.md` for the makers. If the file is missing, there are no outside makers, so the upgrade is safe before any are admitted. To admit one: `node tools/new-maker.mjs --id <id> --name "<name>" --collateral <tUSDC>` on your machine, append the printed entry to the file on the box, then `systemctl restart ceraunic-testnet`. The unit line changed, so the upgrade has to go through `install.sh`.
- **Ops kit.** `deploy/ops/`: a nightly state backup (optionally to S3) and a 5-minute health check with a webhook alert. Install steps in `deploy/ops/README.md`. It is not part of the release tarball.
- **Owner decisions:** which firms to admit and their starting collateral; the S3 prefix for backups; the alert webhook.

## Public launch changes, 2026-11-16 (built, deployed with the next ship.sh)

- Limit per visitor raised from 600 to 2,400 calls an hour. The page polls for quotes every 4 s instead of 2 s.
- Footer: "Balances carry over when the testnet is upgraded" (owner ruling 2026-11-16), plus a link to the feedback form (`docs/FEEDBACK-FORM.md`).
- `/healthz` gains `usage`: requests, quotes, outsideQuotes, fills, positions, makers. The daily backup adds one line of it to `/var/lib/ceraunic-testnet/ops/usage.jsonl`, so usage over time is on record.
