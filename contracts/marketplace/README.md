# ebecca marketplace contracts

## Current contract status

The currently supported Marketplace is the registry-free shared reserve-pool path plus the separate asset-admission registry. Its active validator sources are `asset_registry`, `asset_registry_request`, `one_shot`, `shared_reserve_pool`, `pool_share_policy`, `pool_inventory_receipt_policy`, and `marketplace_listing_escrow`. The legacy `pool_sell_request` source is archived; pre-existing request UTxOs are cancelled through the pinned script in `legacy-request-recovery.json`. See the repository-wide [validator inventory](../../docs/VALIDATOR_INVENTORY.md) before deriving any script.

The legacy oracle/registry and sharded validator families have been moved to `retired-validators/*.ak.disabled`. They are source history only: Aiken does not build them and the application does not load them for new transactions.

For current operations, start with [Shared-pool operations](../../docs/SHARED_POOL_OPERATIONS.md) and the committed deployment manifests (`marketplace-deployment.mainnet.json` and `marketplace-deployment.preprod.json`). The current 14-field reserve supports LP actions with inventory and final exit using its burn-capable identity. The archived designs below are not setup instructions for this deployment.

## Archived registry sharding (V2)

The former V1 `registry` and `marketplace` validators and V2 sharded path are archived. The following notes describe the retired design only; do not deploy it:

- `registry_root` authenticates the small global root: admin, root NFT, version, pause state, quote assets, and the two shard-policy IDs.
- `policy_shard` stores one `PolicyConfig` per policy ID; `asset_shard` stores an optional, exact-asset `AssetConfig`. Each update consumes only that shard.
- `policy_shard_policy` and `asset_shard_policy` mint one identity-derived NFT only when the admin supplies the authenticated root as a reference input and creates the correctly-bound shard at its validator address. Asset shard names are `blake2b_256(policy_id <> asset_name)`; policy shard names are their policy IDs.
- `marketplace_sharded` uses `ShardedVaultDatum` and requires the root plus matching Policy shard as reference inputs. It accepts an Asset shard only when the caller elects to apply that exact override; all supplied identities, NFT policies, and root bindings are verified on-chain.

Shard updates and shard creation require only a reference input to the root, so unrelated policy updates do not contend. Retiring a shard requires the root admin and burns its state NFT; after retirement the V2 marketplace cannot find that policy/asset shard.


The archived oracle pool was not a constant-product AMM. It used authenticated oracle prices and registry-controlled asset permissions. These are historical design notes; the current reserve uses posted on-chain prices instead.

## Archived oracle/registry contract set

### `validators/pool_identity.ak`

New pools require distinct administrator and batcher payment keys. Issuance requires the administrator signature and the initial pool output. Final closure burns the identity under the pool spending rules.

### `validators/one_shot.ak`

Generic one-shot NFT minting policy.

Use it to create unique authentication tokens for:

- pool UTxO
- oracle UTxO
- registry UTxO
- admin or deployment control NFTs

The mint branch requires a configured seed `OutputReference` to be spent and mints exactly one token with the configured name. The current policy also supports burning; the fresh pool's manifest records its public identity seed so the UI can reconstruct and authenticate this policy. Previously minted non-burning identities do not gain that capability.

### Archived `registry.ak`

Maintains the asset registry and risk controls.

The registry datum contains:

- `admin`: key hash allowed to update the registry
- `registry_token`: unique NFT identifying the authentic registry UTxO
- `sequence`: monotonically increasing update sequence
- `policies`: policy-level configs with bucket metadata, trade flags, max exposure, max trade, risk tier, and KYC flag
- `asset_configs`: stricter asset-level controls with frozen/defaulted/redeemed flags and optional caps
- `quote_assets`: settlement assets accepted by pools, such as ADA, USDM, or DJED
- `paused`: global registry pause flag

Registry updates require the admin signature, preserve the registry NFT, recreate a continuing output, and increase `sequence`.

### Archived `oracle.ak`

Maintains authenticated bid/ask/NAV pricing.

The oracle datum contains:

- `oracle_token`: unique NFT identifying the authentic oracle UTxO
- `quote`: settlement asset for all quotes in the oracle datum
- `sequence`: monotonically increasing update sequence
- `valid_until`: POSIX-time expiry
- `policy_quotes`: default prices by policy
- `asset_quotes`: asset-level overrides

The pool resolves prices by checking an active asset override first, then the policy default. Oracle updates require the operator signature, preserve the oracle NFT and quote asset, increase `sequence`, set a future `valid_until`, and pass sanity checks: positive denominators, positive bid/ask/NAV, and `bid <= nav <= ask`.

### Archived `marketplace.ak`

Main pool validator.

The pool datum contains:

- authentication NFTs: `vault_token`, `registry_token`, `oracle_token`
- LP token identity and settlement asset
- `total_lp_supply`
- tracked total, policy, and asset RWA exposure values
- LP fee and protocol fee basis points
- minimum cash reserve and global RWA exposure cap
- treasury address
- pool pause flag

Supported actions:

- `AddLiquidity`: deposits the settlement asset and mints LP shares.
- `RemoveLiquidity`: burns LP shares and withdraws settlement liquidity while preserving minimum cash reserve.
- `SellRwa`: seller deposits an approved RWA and receives bid-price payout less LP/protocol fees.
- `BuyRwa`: buyer pays ask price plus fees and receives RWA inventory.
- `OperatorSettle`: admin/operator removes RWA inventory only by depositing NAV settlement value.
- `AdminUpdate`: admin-only pool parameter and pause update.
- `AdminClose`: admin-only close path.

For trade actions, the pool requires authentic registry and oracle reference inputs, active permissions, unexpired oracle prices, treasury payment when protocol fees are enabled, correct continuing pool value, and updated exposure accounting. Sell actions enforce policy, asset, and global exposure caps plus minimum cash reserve.

### `validators/pool_share_policy.ak`

LP token minting policy.

The policy allows LP minting or burning only when a pool input containing the configured `vault_token` participates in the transaction. The pool validator then checks the exact LP mint or burn amount for liquidity actions.

### Archived `p2p_listing.ak`

Fixed-price orderbook validator for one asset class and any positive quantity.

- `Buy`: consumes the listing only when the configured proceeds address receives the demanded payment and the buyer receives the listed asset.
- `Cancel`: requires the listing management key and returns the escrowed asset and ADA to the proceeds address.
- `Update`: requires the listing management key and recreates the listing at the same script address with updated quantity, price, price asset, or proceeds address.
- Listing UTxOs must contain exactly the listed asset quantity plus locked ADA; unrelated native assets are rejected.
- The validator is parameterized by the registry script address and requires an active exact `AssetConfig` for fills. The registry reference must contain the matching registry identity NFT and datum identity.

### `validators/marketplace_listing_escrow.ak`

Registry-free fixed-price orderbook variant. It keeps the same exact escrow, buy, cancel, and update behavior, but has no registry datum, registry NFT, registry reference input, or asset allowlist. The requested payment asset is accepted directly from the listing datum.

## Archived pricing model

Quotes use integer ratios:

```text
amount = quantity * numerator / denominator
```

Sell-to-pool uses `bid`:

```text
gross_value = quantity * bid
seller_payout = gross_value - lp_fee - protocol_fee
```

Buy-from-pool uses `ask`:

```text
buyer_payment = quantity * ask + lp_fee + protocol_fee
```

Operator inventory settlement and exposure accounting use `nav`.

## Pokémon Pack Model

The implemented registry supports the recommended model from the requirements:

- policy per product bucket
- asset name per physical item
- policy-level default pricing
- asset-level price overrides for individually appraised, damaged, frozen, or special-provenance items

Bucket metadata can be stored in `PolicyConfig.bucket_id`, for example `SV_JOURNEY_TOGETHER_EN_SLEEVED_PACK`.

## Current verification and operations

From the repository root:

```sh
npm run test:marketplace
npm run test:registry
(cd contracts/marketplace && aiken check --deny)
```

With local Preprod provider configuration, these commands do not sign or submit:

```sh
npm run marketplace:preprod -- status
npm run marketplace:preprod -- plan-redeploy
```

Rebuild `plutus.json` with `aiken build` from this contract directory only when
intentionally rebuilding artifacts; review script hashes and deployment
compatibility afterward. A rebuilt blueprint does not update deployed scripts.

For approved deployment, journal recovery and reference-script publication,
follow [Shared-pool operations](../../docs/SHARED_POOL_OPERATIONS.md).
The older [OPERATOR_RUNBOOK.md](OPERATOR_RUNBOOK.md) and its oracle/registry
commands are historical, not the current deployment workflow. Live acceptance
suites spend test ADA and require separate approval; emulator tests do not.


### Registry-free shared quote pool

The supported path uses `marketplace_listing_escrow` for direct listings and the
parameterized `shared_reserve_pool` validator for one reserve per quote asset. Pool
prices are stored in the reserve datum by exact RWA asset identity as buy and
sell ratios. The administrator can update these posted prices on-chain; the contracts
do not impose a minimum spread. Price updates apply to future acquisitions,
while each open inventory listing retains its own ask until the administrator reprices
it.

A direct P2P listing is marked `Direct`: its escrow contains only the listed
asset and locked ADA. An instant-sell listing is marked `InstantSell` and
includes the reserve token plus the seller's minimum acceptable total payout.
The batcher can buy it only when the reserve's posted buy price meets that
minimum and enough quote cash remains above the protected reserve. The same
transaction pays the seller, creates the pool-owned listing at the posted sell
price, mints its one-unit inventory receipt, and updates reserve accounting.
The seller can cancel or edit an unfilled instant-sell listing.

Pool-owned listings are marked `QuotePool` and hold the RWA, locked ADA, and
one inventory receipt. Their datum records the pool identity, receipt identity,
and acquisition cost. Buyers must purchase atomically with the reserve update;
the payment returns to that reserve and the receipt is burned. The reserve
datum tracks open listing acquisition cost, current asking value, and listing
count. The asking value is for reporting; it is not cash or guaranteed revenue.
The administrator can reprice an open listing on-chain, atomically updating the
listing and aggregate asking value while preserving acquisition cost.

LP deposits mint shares against reserve cash plus open inventory acquisition
cost. LPs can burn shares at any time; the validator pays their pro-rata share of
cash above the protected reserve (which can be zero), even while inventory
remains open. The final LP starts a reserve wind-down by burning all remaining shares and
withdrawing available cash. While wind-down is active, each receipt-backed
inventory listing is consumed in a separate transaction and its unsold RWA is
returned to that LP. The LP then closes the empty reserve. A permissionless
reserve top-up adds quote cash without minting LP shares. Existing
legacy request UTxOs can only be cancelled (via the pinned recovery script);
Instant Sell uses `InstantSell` orderbook listings.

## Current application workflows

Portfolio (`/my-assets`) > Sell / List exposes both seller paths; `/portfolio/orders` manages owned listings and `/marketplace` is the buying surface:

- **List at my price** creates a public `Direct` listing.
- **Instant sell to pool** creates an `InstantSell` P2P listing with a seller
  minimum payout; it remains escrowed until the batcher settles it or the seller
  cancels.

The `/team` console should read shared-pool cash, protected reserve, posted
buy/sell prices, inventory cost and ask totals, and LP supply before presenting
instant-sell and reserve controls. The quote-pool validators admit assets with
an on-chain price entry; direct listings remain registry-free. Batcher settlement still requires the configured batcher
signer. An operator may connect that authorized wallet through the console or
use a separate signing service, but the private key must never appear in
browser storage, a client bundle, or a `NEXT_PUBLIC_` variable.

See [Shared-pool Marketplace operations](../../docs/SHARED_POOL_OPERATIONS.md)
for the operational sequence, reconciliation checks, and failure handling.
