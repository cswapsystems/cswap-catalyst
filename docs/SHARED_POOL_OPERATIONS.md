# Shared-pool Marketplace operations

This guide covers the 14-field shared quote pool and orderbook settlement workflow implemented by `contracts/marketplace`. It supersedes the earlier ten-field pool / separate request workflow. The legacy oracle/USDM runbook is not this deployment.

## Deployment gate

The Preprod manifest records a fresh 14-field marketplace deployment. UI signing requires matching orderbook/pool addresses and matching LP/inventory policies derived from the supplied blueprint. Incompatible state is reported as unavailable, never as zero balances. Do not replace addresses without a reviewed deployment and asset migration plan. The previous deployment is preserved in `supersedes`; its listings, pool funds, registry and requests were not consumed or migrated.

Combined pool/listing transactions need reference scripts to fit ledger limits. The manifest's `referenceScripts` array contains exact output references for orderbook, quote pool, LP policy and inventory policy. Readers require all four distinct hashes. References live at the separate `referenceCustody` native-script address, recoverable by the Team signature; ordinary wallet coin selection cannot consume them. Do not recover these outputs while this deployment is in use.

The new `pool_identity` policy binds the pool address and both signing roles at issuance and supports burning at closure. The fresh deployment records `pool.identitySeed` (a public UTxO reference, not a wallet secret), allowing the UI to reconstruct the policy and verify its hash before enabling final exit. Compiled-validator emulator tests exercise deposit, final withdrawal and identity burning with this policy. Older identities minted by the non-burning policy, or manifests without a matching seed/policy, remain gated. This is not proof of live Eternl closure or production readiness.

## Deployment and recovery commands

Amplify publication is blocked until the manifest matches the compiled scripts and the two roles differ. Set `PREPROD_BATCHER_KEY_HASH` to a separate Preprod payment key hash before planning the new deployment. Verify both displayed hashes. The previous same-key deployment is incompatible. Keep the old client available for existing positions. Regenerate the watched addresses after deployment.

1. Run `npm run marketplace:preprod -- plan-redeploy` for a read-only plan. It builds/evaluates the bootstrap without signing, reports public override mismatches and estimates required test ADA. The current registry already matches the blueprint and is reused. Add `--replace-registry` only when a registry mismatch requires a separately approved replacement.
2. After explicit approval to spend test ADA and leave old positions untouched, run `npm run marketplace:preprod -- redeploy --confirm-fresh-testnet`. If registry replacement was approved, also pass `--replace-registry`: it copies the exact approved list/version and issuer from the authenticated prior output. That output is referenced by the bootstrap so a concurrent registry update invalidates the transaction instead of copying stale state.
3. The ignored `marketplace-deployment.preprod.pending.json` records signed transactions **before** submission. Rerun the same command after a timeout; never delete the journal or manually create a new identity to resolve ambiguous confirmation. A signed reference transaction is rebuilt only when another confirmed journal transaction provably consumed its input; rejected attempts remain in the journal. A leftover `.lock` after a killed process needs inspection before removal; never run concurrent deployers.
4. The public manifest is atomically replaced only after pool, registry, identities and all four references verify on-chain. Run `npm run marketplace:preprod -- status` to recheck it. `fund <lovelace>` uses the same 14-field transaction builder as the UI and refuses incompatible state. Deployment itself supplies only the 20 tADA protected reserve; it does not create liquidity-provider shares or post prices.
5. Rebuild/publish the application. Amplify uses `npm run build:preprod`, which takes all marketplace addresses/registry identities from the committed manifest, overriding stale hosting values as one coherent set. Ordinary local `npm run build` still supports explicit `.env.local` overrides; remove stale values or copy the manifest's public values. Never copy the admin seed or the entire local environment into hosting.

For a later blueprint upgrade, an already-published journal is not a new deployment plan. Verify its transaction confirmations and exact correspondence to the old manifest, then archive it under ignored `.data/deployment-journals/` before starting the approved replacement. Preserve incomplete or ambiguous journals in place; do not archive them to bypass recovery checks.

The current request-enabled registry was reused unchanged. Any future replacement would not discover or migrate requests against previous registries. Old requests and old pool funds require their original validators and a separate recovery plan. Publishing new prices and adding LP liquidity are subsequent operator actions, not part of deployment.

The Operator Console menu, `/registry`, and every `/team/...` route require an eligible connected operator/Team wallet, including the configured registry issuer. Account changes/disconnection revoke UI access. This is a navigation guard; transaction validators and API signature checks remain the authorization boundary. Owners create, view, and cancel their pending registry requests from Portfolio → Asset support (`/portfolio/asset-requests`).

### Verified deployment records

Mainnet bootstrap transaction (`2026-12-22`): `aa18e880a5cf52e5709e25718d5b8d686ae6100daeda150bb5fb0424d85b20db` (exact Mainnet identities, 4 reference scripts, and verified lifecycle transactions are recorded in [marketplace-deployment.mainnet.json](../marketplace-deployment.mainnet.json) and [CATALYST_FINAL_COMPLETION_REPORT.md](CATALYST_FINAL_COMPLETION_REPORT.md)). Preprod identities and superseded history remain in [marketplace-deployment.preprod.json](../marketplace-deployment.preprod.json).

Post-deployment checks found 20 tADA cash/protected reserve, zero LP supply, no posted prices, and four matching reference scripts. The current registry was reused unchanged (one approved asset). The immediately superseded pool still held 20 tADA; still older deployments remain in `supersedes`. No listings, LP balances or old requests were migrated. Current reference-script deposits total 90.026450 tADA at the Team-controlled native-script address. These are deployment-time observations, not a live balance feed.

The preceding deployment exposed a Blockfrost indexing delay: confirmation preceded updates to wallet/address UTxO listings. Its rejected reference transaction and proven-conflict replacement are preserved in the archived journal. The deployment tooling excludes journaled spent inputs and waits for reference-output indexing; it never treats an ambiguous timeout alone as permission to create another identity.

## Roles and pricing

- Sellers create Direct or InstantSell listings from Portfolio. Both can be edited/cancelled before settlement. InstantSell is a seller-owned marketplace listing, not publicly buyable.
- Buyers purchase Direct or QuotePool inventory listings.
- The batcher acquires InstantSell listings using the administrator-approved prices.
- The administrator posts prices, reprices inventory and controls the reserve floor and pause state.
- LPs deposit, withdraw cash, or recover inventory during an already-started closing sequence.

On-chain price entries contain an exact asset plus positive integer buy and sell ratios. For quantity Q, bid and ask are respectively `floor(Q * numerator / denominator)` in quote-asset base units. Zero-rounded results are rejected. At most 50 unique assets may be priced. The operator UI selects exact IDs from the authenticated issuer registry, but current pool validators do **not** enforce registry membership. The quote asset belongs to the pool's identity/state and is unchanged by price updates; changing it requires a separate reviewed pool deployment, not a per-entry selector. The UI asks for a quote amount **for a specified number of asset base units**, converting ADA amounts exactly to lovelace. This preserves ratios below one quote base unit per asset unit without exposing numerator/denominator as the primary form labels. Removing an entry disables new acquisitions for that asset on-chain; existing inventory remains independently priced.

There is no separate off-chain price book, active switch or quantity cap. Removing an on-chain entry disables new acquisitions for that asset; it does not cancel existing requests or reprice existing inventory. Pending listings reserve no capacity.

## Operator workflow

1. Connect the administrator at `/team/inventory`. Review pool identity, quote unit and current state.
2. Select an issuer-approved exact asset and stage seller payout and buyer ask amounts for specified asset quantities. Review the fixed pool quote asset and any integer rounding, then sign the on-chain price update. Updates are allowed while paused, but not during closing. The UI rechecks registry approval for newly added or edited entries before signing; this is not an on-chain admission rule.
3. At `/team`, review pending listings, exact units, minimum payout, current bid/ask and cash. Enter an approval reference. Neither the registry nor an oracle determines executable prices.
4. Sign acquisition. The transaction consumes the seller listing and pool, pays the bid plus the old listing deposit to the seller, mints a receipt and creates inventory with stored acquisition cost. The operator funds the new inventory ADA deposit; pool quote cash falls by the bid only.
5. Confirm and archive the downloadable approval receipt. It records the pool/listing references, prices and transaction hash; downloading alone does not prove confirmation.
6. Reconnect the administrator to reprice existing inventory at `/team/inventory`. This atomically changes its ask and aggregate pool ask value, preserving acquisition cost.

Prices and the acquisition reserve floor are enforced on-chain. There is no on-chain or off-chain quantity cap: the batcher must review requested quantity, inventory exposure and available cash before signing. The queue remains visible if a request cannot currently be acquired.

## LP accounting

The 14-field pool tracks cash, protected reserve, LP supply, inventory **cost**, inventory **ask**, inventory **count**, posted prices and optional closing recipient.

The current Preprod shared pool is quoted only in tADA. At `/portfolio/reserves`, LP deposits and reserve top-ups are entered in **ADA** (up to six decimals); the app converts them to lovelace before building the transaction. Cash balances and withdrawal payouts are displayed in ADA. LP withdrawals instead ask for a whole number of **LP units to burn**, not an ADA amount; the payout is calculated from the pool state. For example, entering `1.5` for a deposit means 1.5 tADA (1,500,000 lovelace), while entering `1` for a withdrawal burns one LP unit. Future non-ADA Marketplace quote pools are only an [architecture plan](PRODUCTION_ARCHITECTURE.md#future-multiple-shared-pool-quote-assets), not a Preprod feature.

- Deposits mint against cash plus acquisition cost, not resale asks; deposits can proceed with open inventory but not while paused/closing.
- Partial withdrawals pay only the burned fraction of cash above the reserve floor. They can proceed with open inventory or while paused. Burning shares gives up their inventory exposure.
- A rounded-zero cash withdrawal requires explicit acknowledgment.
- Permissionless top-ups add quote funds without LP shares; allowed while paused, not closing.
- A final LP exit burns all LP shares, pays available cash and records the exiting LP. Each remaining inventory listing is then returned with its ADA deposit to that LP, decrementing cost/ask/count and burning its receipt. The final transaction burns pool identity and returns remaining assets, including the reserve floor. The current deployment supplies the matching burn-capable identity; older or unverifiable identities remain blocked.

Inventory return requires the exiting LP, not the batcher. Public inventory sales add ask payment and the inventory deposit to the pool and decrement all inventory accounting.

## Recovery and reconciliation

`/portfolio/orders` independently scans historical request escrows using the archived exact validator from revision `aadedf5`. It offers owner cancellation only, even when new deployment checks fail. This does not migrate old pool inventory or discover every historical deployment.

After confirmation verify pool identity, all three inventory counters, supply, seller/LP payments, receipt mint/burn and exact asset units. Rebuild if any referenced state changes. The Marketplace transaction hook saves submitted hashes in browser storage by Preprod wallet and restores a pending lock after reload; checking confirmation clears it. This is not a complete durable audit trail or an input-aware retry mechanism. The local FT DEX bootstrap blueprint uses separate on-chain owner, LP, and Team transactions, so it has no CBOR or witness handoff once redeployed. Other receipts remain page-local.

Run `npm run test:marketplace` for compiled-validator emulator checks. Real wallet-signed Preprod acceptance and independent review remain necessary before operational use.

Projection indexer deployment is deferred by the owner. The prepared watched-address JSON is not an active AWS update; see [off-chain deployment status](OFFCHAIN_DEPLOYMENT.md).
