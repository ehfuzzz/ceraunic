# Venue contracts on the HyperEVM test network: owner runbook

Puts the venue's four contracts (`VenueOracle`, `ClpVault`, `VenueEscrow`, `VenueLens`, plus a `MockUSDC`) on
**HyperEVM testnet, chain 998**. Test money only. You run every step that signs. Agents hold no keys, and no key
is written in any file of this repo. About 30 minutes. Not run yet by anyone: it was rehearsed on a local anvil only.

Run everything from `contracts/`. Needs Foundry 1.8.x and `uv` (for the big-blocks switch).

## 0. Rehearse locally first (2 minutes, no keys)

```
forge test --match-path "test/venue/*"          # unit tests, invariants, parity with the JS engine
cd ../apps/venue && node server.js --chain anvil # starts its own local chain; then open /api/chain
```

## 1. Keys you create (addresses only go into commands)

- **A**: your browser wallet that has deposited on Hyperliquid mainnet (the testnet faucet needs that). Browser only.
- **B**: the deployer and owner of the contracts. Reuse the `wi-deployer` keystore from `RUNBOOK.md`, or make one:
  ```
  cast wallet new                                      # note the address and the private key, keep the key yourself
  cast wallet import venue-deployer --interactive      # paste the key, set a password
  cast wallet address --account venue-deployer         # prints B
  ```
- **Role keys** (optional; each defaults to B). Make each with `cast wallet new`, keep the keys, pass only addresses:
  `QUOTER` signs house quotes and posts the vault mark; `MATCH_OPERATOR` signs matches between two takers;
  `REPORTER` signs weather results; `TREASURY` receives the treasury's fee share.

## 2. Gas for B

As in `RUNBOOK.md` steps 2 to 4: claim the faucet with A, move about 0.5 testnet HYPE to B on chain 998, and send B
about 5 USDC on HyperCore so B can switch big blocks on.

## 3. Check before sending (read-only)

```
export RPC=https://rpc.hyperliquid-testnet.xyz/evm
export B=0x...                                    # the deployer address
cast chain-id --rpc-url $RPC                      # must print 998
cast balance $B --ether --rpc-url $RPC            # at least 0.05
HYPEREVM_TESTNET_RPC=$RPC FOUNDRY_PROFILE=hyperevm_testnet forge script script/venue/DeployVenue.s.sol \
  --rpc-url $RPC --sender $B --disable-block-gas-limit        # a dry run: prints gas, sends nothing
```

The dry run writes a draft `deployments/venue-998.json`; the real run in step 4 overwrites it.

Gas measured on anvil: MockUSDC 0.51M, VenueOracle 1.42M, ClpVault 1.85M, **VenueEscrow 3.72M**, VenueLens 0.70M,
then 3 small wiring calls (about 0.05M each) plus one per depositor and per maker. The escrow is too big for a 3M
small block, so the deploy runs in big blocks.

## 4. Deploy (signs; you type the keystore password)

```
export DEPLOYER_KEYSTORE=~/.foundry/keystores/venue-deployer   # leave out if you reuse wi-deployer
make bigblocks-on                                  # asks for the keystore password; expect "usingBigBlocks now: True"

QUOTER=0x... MATCH_OPERATOR=0x... REPORTER=0x... TREASURY=0x... \
DEPOSITORS=0x...,0x... \
HYPEREVM_TESTNET_RPC=$RPC FOUNDRY_PROFILE=hyperevm_testnet forge script script/venue/DeployVenue.s.sol \
  --rpc-url $RPC --sender $B --account venue-deployer --broadcast --slow --disable-block-gas-limit \
  --with-gas-price $(( $(cast to-dec $(cast rpc eth_bigBlockGasPrice --rpc-url $RPC | tr -d '"')) * 3 )) --timeout 300

make bigblocks-off                                 # expect "usingBigBlocks now: False"
```

Each big-block transaction takes about a minute; there are 8 or more. If it stops half way, run the same `forge
script` line again with `--resume`. It writes `deployments/venue-998.json` (addresses and roles, no keys).

Other settings, all optional, as environment variables on the same line: `USDC=0x...` to use an existing 6-decimal
test token in place of a new MockUSDC; `DISPUTE_WINDOW_S` (default 86400); `VOID_GRACE_S` (default 259200);
`VAULT_CAP` in token units (default 2,000,000 test dollars); `PUBLIC_DEPOSITS=true`; `MAKERS=0x..,0x..` with
`MAKER_QUOTERS=0x..,0x..` (the key address that signs each maker's quotes).

## 5. Check what is there (read-only)

```
V=$(python3 -c "import json;print(json.load(open('deployments/venue-998.json'))['vault'])")
E=$(python3 -c "import json;print(json.load(open('deployments/venue-998.json'))['escrow'])")
cast call $V "escrow()(address)" --rpc-url $RPC          # must print the escrow address
cast call $V "houseQuoter()(address)" --rpc-url $RPC     # must print QUOTER
cast call $E "matchOperator()(address)" --rpc-url $RPC   # must print MATCH_OPERATOR
cast call $E "owner()(address)" --rpc-url $RPC           # must print B
```

## 6. What to send back to the seat

`contracts/deployments/venue-998.json` and the four lines printed in step 5.

## Not in this runbook yet

- Seeding the vault and running the venue server against chain 998. The bridge in `apps/venue/chain/` works on a
  local anvil only (it uses anvil's own accounts and impersonation). On a test network, quotes, marks and reports
  must be signed by owner-run processes holding the role keys, and takers sign in their own wallets; that signer
  service is not built.
- Source verification (`--verify --verifier sourcify`) was not rehearsed for these contracts.
