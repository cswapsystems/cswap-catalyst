# Remaining issues

Recorded: 2026-09-25. Updated after the hardened Preprod redeployments recorded in
[PREPROD_REDEPLOYMENT_2026-09-25.md](PREPROD_REDEPLOYMENT_2026-09-25.md) (`6f5cc94`).

This picks up from [DEVELOPER_HANDOFF_REVIEW.md](DEVELOPER_HANDOFF_REVIEW.md)
(findings R01–R11) and the follow-up review and fix work in `a2d0d2e` and
`58527a9`. Items fixed in those commits are summarised at the end for context.

## 1. Deployment status

Marketplace and DEX were freshly redeployed on Preprod from the fixed
validators (Marketplace bootstrap `4c73fe17…fdb`, DEX factory `fb56ba30…e49`;
exact identities in the two committed manifests). The new Marketplace pool uses
the burn-capable identity, so final LP exit and closure can complete.

| # | Item | Status / what to do |
| --- | --- | --- |
| D1 | Marketplace exploits (1-lovelace inventory theft, one payment for several direct listings). | **Resolved.** The new deployment runs the fixed validators. A read-only check on 2026-09-25 found the superseded deployment with no inventory, no LP supply and an empty orderbook, so its old scripts have nothing exposed. |
| D2 | DEX bootstrap-offer owner cancel (R04). | **Deployed** in the new DEX factory (no pools or offers yet). Offers under older DEX factories keep the old cancel rule. |
| D3 | No automatic migration. Outputs under superseded scripts keep their old rules. | Open. The superseded Marketplace pool still holds its 20 tADA protected reserve; its original `one_shot` identity cannot burn, so that pool can never close and the reserve is stranded. Older DEX factories still hold funds (see E1). Do not send new funds to superseded addresses. |
| D4 | Historical operator price-book endpoint returned 503. | Superseded by the on-chain-only Instant Sell workflow. The off-chain endpoint and S3 requirement were removed in the current source; verify the hosted build serves the change before treating the live 503 as retired. |
| D5 | Indexer registry authentication (R03 fix). | **Prepared, deployment deferred by the owner.** `infra/offchain/watched-addresses.preprod.json` holds the six watched addresses and the registry `token`; `node scripts/indexer-config-preprod.mjs` prints it for review. Apply it as the stack's `WatchedAddresses` only when rollout is approved, then verify `/v1/status` and `/v1/registry/assets` report `synced`. |
| D6 | Hosted site publication. | Open. Confirm the Amplify branch, deployed commit and successful job before claiming `https://preprod.d1g3uigoyq3hsb.amplifyapp.com` serves the new manifests. |
| D7 | Three-stage FT DEX bootstrap migration. | **Preprod validator deployed; real-wallet acceptance and hosted UI publication remain.** The self-funding revision confirmed in factory transaction `345f7feb4e0a2141d52cc27824d6228cb5bbe937cf7a990a0be90cb28148e395`; `verify-deployment` matched the on-chain factory NFT and datum to the compiled scripts and updated manifest. The immediately superseded factory had no offers or pools. Exercise both owner-funded and split-funded offers with real wallets, then publish the UI. |

## 2. Decisions needed

| # | Item | Notes |
| --- | --- | --- |
| X1 | **LP value transfer on early exit.** Shares are minted against `cash + inventory_cost`, but `RemoveLiquidity` pays only `lp_burned × (cash − reserve) / supply`. Early leavers forfeit their share of inventory and reserve to remaining LPs. | `shared_reserve_pool.ak` LP math. Documented in the contract README, but a real economic effect. Changing it is a validator + deployment change. |
| X2 | **Batcher trust (R05, partly fixed).** The reserve floor is now enforced on-chain. Still trusted: `UpdatePrices` has no bands/spread/buy≤sell rule; the admin can set any `min_cash_reserve`; Team and batcher are the same key in the manifest. | Either enforce more on-chain or document the trusted-operator model, monitoring and incident response. |
| X3 | **Future multi-quote Marketplace pools.** Preprod is intentionally one tADA-quoted shared pool; tUSDC/tBTC are DEX pairs, not reserve quotes. | Defer until separate pool identities/state, quote-aware routing, per-pool LP/inventory accounting, deployment and migration plans are designed; see [architecture plan](PRODUCTION_ARCHITECTURE.md#future-multiple-shared-pool-quote-assets). |

## 3. Open engineering work

| # | Item | Notes |
| --- | --- | --- |
| E1 | **R01: legacy deployments are not discoverable.** DEX and Portfolio scan only the current deployment. At the last check an old DEX pool (`67e44c32…933b#1`, 100 tADA + 1,000 FT) was still unspent. The old Marketplace deployment and the upcoming redeploys add more legacy state. | Archive every deployment with its blueprint revision; discover authenticated legacy positions and offer labelled withdraw/close routes with the matching historical scripts. |
| E2 | **R08: pending-transaction recovery is partial.** Shared Marketplace hook submissions now persist a Preprod wallet/operation/hash/timestamp record in browser storage, restore a pending lock after reload, and clear it only after confirmation. DEX and Portfolio listing pending hashes and operator receipts remain page-local; no input-aware retry or server-side audit trail exists. The FT bootstrap no longer uses a CBOR/witness handoff. | Extend the journal to all transaction flows with input references, confirmation reconciliation and a reviewed dropped-transaction recovery path. Do not automatically retry an unknown hash. |
| E3 | **R10: deployment gate is partial.** `.github/workflows/verify.yml` now runs app lint/unit/build/browser checks, off-chain tests, and strict Aiken checks using each project's pinned compiler. It has not yet run in GitHub for this change. Amplify still runs only the Node unit tests before building, and Preprod transaction suites are deliberately not automatic. | Verify the first GitHub workflow run, then configure required status checks/branch protection or hosting integration so failures actually block publication. Keep on-chain acceptance separately authorized. |
| E4 | Minter strict check fails locally because `contracts/minter/aiken.toml` pins v1.1.19 while the installed compiler is v1.1.21. The new CI matrix requests v1.1.19 for minter without changing deployed bytecode or blueprint identity. | Verify the first pinned-compiler CI result; install v1.1.19 locally when strict minter checks are needed. |
| E5 | **R11: indexer target remains unconfirmed.** The active Preprod Amplify app and public asset storage are in the `cswap-catalyst` account in `us-west-1`; the upload WAF is in `us-east-1`. The old indexer account/stack instructions are not a confirmed target. | Identify the active indexer stack/API URL before revisiting its deployment. Do not create a replacement indexer by guesswork. |
| E6 | Quota abuse is only reduced. The Blockfrost proxy has an endpoint allowlist and body caps but no rate limit. Preprod asset uploads require a wallet signature, have file caps, and are limited by WAF to 30 POSTs per IP in five minutes. Attackers can still use many IPs. Mainnet storage and edge rules are not provisioned. | Monitor WAF and S3 usage; define stronger quotas or issuer gating, retention and incident procedures before Mainnet. |
| E7 | Legacy request cancellation still needs exact value. Old `pool_sell_request` outputs (source archived, pinned script in `legacy-request-recovery.json`) can only be cancelled if the UTxO value equals its datum. Mismatched outputs are unrecoverable under that script. | Cannot be changed for existing outputs. Optionally scan the legacy request address to confirm none are affected. |
| E8 | New RWA metadata declares the issuer's off-chain register as the legal ownership record, but the mint form accepts any payment-key wallet and does not write or verify that register. A signed public upload proves control of a wallet key, not issuer authority, document authenticity or a legal title transfer. | Define issuer onboarding, register synchronization/attestation, document review and user disclosure before representing token trades as legally effective ownership changes. Test a complete image/PDF/manifest mint with real CIP-30 wallets. |

## 4. Minor (P3)

| # | Item |
| --- | --- |
| M1 | Orderbook `Reprice` does not check which redeemer the pool is spent with, so the batcher can let `inventory_value` (reporting only) drift. |
| M2 | `pool_inventory_receipt_policy` accepts any negative burn; harmless today because every pool path requires exactly −1. |
| M3 | Async refreshes in `reserves-workbench`, `team-workbench` and `legacy-request-recovery` have no cancellation guard, so a slow read can show a previous wallet's data (signing is protected by the wallet guard). |
| M4 | Retired with the off-chain price-book service; no local `.lock` or storage API remains in the current source. |
| M5 | The operator console gate is client-side only. Acceptable because no secrets sit behind it, but docs must not describe it as a security boundary. |

## 5. Manual verification still needed

- **Eternl account switch mid-flow.** The wallet-session guard is unit-tested but has not been exercised with a real extension switching accounts between build and sign.
- **Real three-wallet bootstrap in the browser.** The Preprod suite drives the same transactions from scripts, not through the UI.

## How to re-verify

```sh
node --experimental-strip-types --test tests/*.test.mjs
npm --prefix infra/offchain test
(cd contracts/marketplace && aiken check --deny)
(cd contracts/dex && aiken check --deny)
npm run build && npm run test:browser

# Preprod acceptance with the demo wallets (isolated deployments; the committed
# manifests are never modified). Progress is journaled under test-results/;
# delete the journal file to start a fresh run.
npm run e2e:marketplace:preprod   # last run: 38 steps, 6/6 attacks rejected
npm run e2e:dex:preprod           # last run: 24 steps, 13/13 attacks rejected
node --test tests/indexer-deployment.test.mjs   # watched-address config matches the manifests
```

The Preprod suites fund the four demo wallets from `CARDANO_WALLET_SEED` (300
tADA each on the first run); the remaining test funds stay in those wallets.

## Fixed in `a2d0d2e` / `58527a9` (for context)

- Pool inventory theft via `AddFunds`, listing piggybacking, and direct-listing
  double satisfaction (Marketplace validators).
- Single-listing enforcement for `BatcherAcquire`, `InventorySale`, `Reprice`,
  `ReturnClosingInventory`; whole-escrow seller cancel.
- Burnable `one_shot` identity, so final LP exit and pool closure complete (R06).
- DEX owner cancel of malformed bootstrap escrows (R04).
- Legacy IPFS gateway stored XSS; Blockfrost proxy allowlist; signed S3 upload limits.
- Shared pre-build/pre-sign wallet guard (R07); shared chain provider for all
  readers (R09); ADA pool reserve ≥ 2 ADA; Amplify unit-test gate (R10, partial).
- Indexer registry authentication and fail-safe sync status (R03).
- Legacy `pool_sell_request` source archived.
- Hardened Marketplace and DEX redeployed on Preprod (`6f5cc94`).
