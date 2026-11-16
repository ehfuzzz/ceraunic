# Ceraunic (repo: weather-insurance)

A Hyperliquid-style exchange for weather risk, so businesses can hedge it. **RFQ first, not a central limit order book.** A business asks for a price on a weather contract (place, weather type, dates, size), makers answer with firm prices, the buyer accepts the best one, and an official weather reading decides who is paid.

**CLP** is the community liquidity pool, like HLP on Hyperliquid. It stands behind the house's quotes so the venue has prices from day one. Outside makers can quote too. RFQ users never hold a balance at the venue; the vault is the only place deposits exist.

Everything here is **prototype and testnet only**. No mainnet, no real money, no real customers. Test dollars.

## Where we are going

1. Turn the current backend (a simulated-clock venue prototype) into a **live testnet** that real users can try.
2. Get users on it.
3. Use the traction to raise a pre-seed round.

The hosting plan is in `apps/venue/HOSTING.md` (what is prepared, what is missing). That file is the best starting point for the testnet work.

## Repo map

| Path | What it is |
|---|---|
| `apps/venue/` | The RFQ venue prototype: engine, pricing, makers, CLP vault, settlement, API, screens. Node 22, no build step. **Start here.** Docs: `API.md`, `DEMO.md`, `HOSTING.md` |
| `apps/site/` | The ceraunic.com landing page and request form (Cloudflare Worker + static files) |
| `apps/demo*`, `apps/portal/` | Earlier demos and the Next.js portal for the first product idea |
| `contracts/` | Solidity (Foundry) for HyperEVM testnet: policies, batch auction, pool vault, oracle adapter. See `contracts/README.md` and `RUNBOOK.md` |
| `docs/RFQ-SPEC.md` | The current spec (draft 5). Read this first to understand the product. `SPEC.md` is the older protocol spec |
| `src/`, `scripts/`, `tests/` | Python research and evaluation code (pricing, hedge tests, data pulls) |
| `paper/`, `reports/` | Research paper and evaluation reports |
| `.planning/` | Plans, decisions, status notes. `PROJECT.md`, `STATE.md` and `OWNER-RULINGS.md` explain what was decided and why |

## Run the venue locally

```bash
cd apps/venue
node server.js --port 8790     # open http://localhost:8790, press Reset first
node --test                    # tests
```

`apps/venue/DEMO.md` walks through a five-minute demo. The live-data mode is `node server.js --mode live`. Public mode, limits and the deploy kit are described in `HOSTING.md`.

Contracts: see `contracts/README.md` (needs Foundry; `make` targets, anvil for local).

## Ground rules

- **Never commit secrets.** `.env`, `.dev.vars`, private keys and API tokens are gitignored. If you need a key or token, ask Ehfaz; do not put one in a commit, an issue or a chat.
- **Testnet only.** The deployer key and mainnet are owner-only. Ship a deploy script and stop; Ehfaz runs it.
- **Free data only.** NOAA, PRISM, IEM and Kalshi keyless endpoints. Open-Meteo is non-commercial, so it is fine for research but not for the product.
- **Work on a branch and open a pull request** into `main`. Do not push straight to `main`.
- **Tests:** only write tests that catch a real failure (money errors, look-ahead in data, wrong settlement). No tests that restate the code. See `AGENTS.md`.
- `AGENTS.md` and `.planning/` also hold notes written for AI coding agents; humans can skim them for context.
