# CSWAP Mainnet governance at launch

**Decision record · 17 December 2026 · Marketplace verified on Preprod, Mainnet pending**

One administrator controls protocol decisions and treasury spending. A separate
batcher executes Instant Sell orders at approved prices. No administrator can
release an NFT against a partial burn. These decisions define the Mainnet
release requirements. They do not change the existing Preprod deployment.

## Who can do what

| Action | Authority | Enforced boundary for launch |
| --- | --- | --- |
| Admit or remove assets and decide registry requests | Administrator | Anyone can request support. Requesters retain cancellation rights under the escrow rules. |
| Publish or remove Instant Sell buy and sell prices | Administrator | Approve the exact asset unit, quote asset and price ratios on chain. A registry approval alone creates no quote. |
| Acquire inventory from sellers | Batcher | Use the current approved quote, satisfy the seller minimum, respect reserve checks and create the matching inventory receipt and ask. |
| Change an existing inventory ask | Administrator | Sign the exact revised ask. Preserve the asset, quantity, custody, acquisition cost and pool accounting. |
| Change reserve floor, pause or resume the shared pool | Administrator | Keep identity and balances intact. Closure requires zero LP supply and no inventory under the validator rules. |
| Create DEX pools, pause or resume the factory, authorize closure | Administrator | Preserve owner and LP consent requirements. Closing requires the pool NFT and full LP supply burn and reserve payout checks. |
| Spend treasury funds or move reference scripts | Administrator | Sign explicitly. The batcher has no access to these credentials. |
| P2P trade, cancel own listing, swap or manage liquidity | Users | Standard validator conditions apply. No administrator signature on routine trades or LP operations. |
| Redeem a fractionalized NFT | Holder or cooperating holders | Burn 100% of the original fraction supply for that vault in the redemption transaction. No issuer, administrator or batcher override. |

This is a single-administrator system. One person can decide listings for the
registry, pricing, treasury transfers and protocol availability. A batcher can
delay, omit or reorder eligible fills. Users should understand both dependencies.

## Public metadata and the legal register

New original RWA NFTs use CIP-25 metadata with an `ipfs://<cidv1>` `rwaManifest`
pointer and `rwaManifestSha256` commitment. The `cswap.rwa-manifest/v2` document
declares the issuer's off-chain register as the legal ownership record and the
token as a public reference. Public image, redacted proof and manifest files are
stored by content-addressed CIDv1 filename on the Next.js server (`ASSET_FILES_DIR`,
default `.data/asset-files`) and served through `/api/ipfs/gateway/<cid>`.
Before launching on Mainnet, set `ASSET_FILES_ALLOWED_ORIGIN` to the exact
public Mainnet origin and ensure `ASSET_FILES_DIR` points to persistent storage
(not an ephemeral serverless `/tmp` directory). See [metadata architecture](ASSET_METADATA_STORAGE.md).

The current mint form accepts any connected payment-key wallet. Its CIP-8 upload
signature proves control of that key and file digest; it does not authenticate
the named issuer, validate the evidence, write the legal register or establish
that a token transfer changes legal ownership. Before Mainnet issuance or
trading is presented as an ownership transfer, define issuer onboarding,
document approval, register reconciliation, transfer terms and the responsible
operator. Registry approval remains a separate exact-token decision.

## Wallet setup

Use two independent signing identities at minimum. The recommended setup uses
three fresh Mainnet wallets under the following custody arrangement.

| Wallet | Custody | Purpose |
| --- | --- | --- |
| Admin | Offline or hardware-backed, controlled by the administrator | Marketplace admin, registry issuer, DEX admin, pricing and reference script custody |
| Batcher | Separate operational signer | Approved acquisitions and transaction fees only |
| Treasury | Separate offline wallet controlled by the same administrator | Protocol funds and spending |

A separate treasury key limits exposure while retaining one decision maker.
No recovery wallet is required. Keep signing secrets outside the repository,
browser build and Amplify. Record only public addresses and payment key hashes
in deployment records. Verify the admin and batcher hashes differ before
initialization. Confirm the configured roles from live on-chain state.

## Mainnet deployment planning, execution and verification

All Mainnet scripts require the three public Base payment-key addresses in
ignored `.data/mainnet-wallets.json` (`admin`, `batcher`, `treasury`, verified
distinct by `npm run wallets:mainnet:check`) and the Mainnet Blockfrost URL +
API key in ignored `.env.mainnet.local`. Every command verifies Mainnet genesis
(`network_magic === 764824073`) before reading or building transactions.

1. **Read-only plans (no signing key required):**
   - Marketplace: `npm run marketplace:mainnet:plan -- <admin-tx-hash>#<output-index>`
     (or `npm run marketplace:mainnet -- plan <tx-hash>#<output-index>`).
     Requires a confirmed, ADA-only Admin UTxO with at least 30 ADA. Derives
     the registry, shared-pool identity, policy IDs and live four reference-script
     min-UTxO deposits.
   - DEX: `npm run dex:mainnet:plan -- <admin-tx-hash>#<output-index>`.
     Requires a confirmed, ADA-only Admin UTxO with at least 20 ADA. Derives
     the factory NFT, factory address, bootstrap-offer address, AMM address, LP
     policy ID and pool policy ID.
2. **Journaled Mainnet deployment (explicit `--confirm-mainnet` required):**
   - Temporarily provide `CARDANO_WALLET_SEED` for the reviewed Admin wallet in
     ignored `.env.mainnet.local` (the scripts verify the derived address equals
     `wallets.admin` before building any transaction).
   - Marketplace: `npm run marketplace:mainnet -- deploy <tx-hash>#<output-index> --confirm-mainnet`
     writes `marketplace-deployment.mainnet.pending.json` before submitting each
     transaction (resumable on interruption) and records `marketplace-deployment.mainnet.json`
     only after all 5 transactions confirm and pass on-chain verification.
   - DEX: `npm run dex:mainnet -- deploy <tx-hash>#<output-index> --confirm-mainnet`
     writes `dex-deployment.mainnet.pending.json` before submitting, awaits
     confirmation, verifies the live factory UTxO and datum, and records
     `dex-deployment.mainnet.json`. Use `npm run dex:mainnet -- confirm-deployment`
     to recover if confirmation timed out after submission.
   - Remove `CARDANO_WALLET_SEED` from `.env.mainnet.local` immediately after
     deployment completes.
3. **Read-only on-chain verification (no signing key required):**
   - `npm run marketplace:mainnet -- status`
   - `npm run dex:mainnet -- verify-deployment`
4. **Unlock full Mainnet UI only after both manifests are verified:**
   - Register `marketplace-deployment.mainnet.json` and `dex-deployment.mainnet.json`
     in `src/lib/deployments.ts`, update `next.config.ts`, `scripts/build-mainnet.mjs`,
     `scripts/amplify-build.mjs` and `amplify.yml`, run `npm run build:mainnet`,
     and complete acceptance tests before publishing.

## Implementation and release checks

The baseline is integration commit `a5e100c`. The Marketplace was initialized on Preprod. End-to-end acceptance with real wallets remains pending.

1. **Remove partial recovery.** Remove `EmergencyRecover` from
   [vault.ak](../contracts/minter/validators/vault.ak) and retire the recovery
   authority in the vault datum, mint policy, blueprint API, builders and UI.
   In [ft_policy.ak](../contracts/minter/validators/ft_policy.ak), bind burns
   to the matching vault redemption and exact full supply. The previous policy
   permitted standalone negative minting. Reject partial or unrelated
   burns and additional mint entries. Warn users before fractionalization
   that one inaccessible fraction can permanently lock the NFT. Prior vaults
   retain their original rules and must be identified separately.
2. **Separate pricing and execution.** Require the pool admin for
   `UpdatePrices` and `Reprice` in
   [shared_reserve_pool.ak](../contracts/marketplace/validators/shared_reserve_pool.ak)
   and the matching `Reprice` action in
   [marketplace_listing_escrow.ak](../contracts/marketplace/validators/marketplace_listing_escrow.ak).
   Keep acquisition and receipt minting with the batcher. Preserve the
   inventory seller binding. The [pool identity policy](../contracts/marketplace/validators/pool_identity.ak)
   enforces distinct keys at issuance and binds them to the pool address. Match these rules in builders and operator screens.
3. **Verify the complete release.** Rebuild the validators and dependent
   policies. Deploy fresh identities on Preprod first. Verify script hashes,
   role assignments, reference UTxOs and wallet signing flows independently
   before approving Mainnet manifests. Keep publication blocked until then.

## Acceptance tests

- A full, matching burn releases the NFT without an administrator signature.
  A partial burn fails even with the administrator, issuer and owner signing.
  A standalone burn, wrong unit, wrong vault or remint fails.
- An admin can publish a quote and reprice pool inventory without a batcher
  signature. A batcher alone cannot do either, change reserves, approve an
  asset, pause a pool or spend treasury funds.
- A batcher can execute a valid fill without an admin co-signature. Reject a
  missing or removed quote, an altered payout or ask, a seller minimum breach,
  a reserve violation and a fill against superseded pool state.
- Reject identical admin and batcher credentials. Verify normal P2P fills,
  owner cancellation, swaps, LP exits and registry request refunds with
  independent wallets. Test the validators directly as well as the UI.

## Incident handling and disclosure

Stop the batcher and pause affected operations if a signing key or price feed
is suspect. Remove stale quotes before resuming. The current shared pool allows
LP withdrawal while paused. A DEX factory pause also blocks ordinary LP
withdrawals under the current AMM and LP policies. Disclose this distinction
before deposits and test it before launch.

Record the reason, affected assets, transaction hashes and resumption decision
for each intervention. Publish the role addresses and relevant transaction
hashes so users can verify administrative actions. Rehearse key loss before
funding. Current role bindings can require a new deployment and migration.
A lost administrator key may prevent administrative actions entirely.
No incident procedure may bypass the full-burn redemption rule.

## Preprod verification on 17 December 2026

The [deployment manifest](../marketplace-deployment.preprod.json) records
the new pool identity, both operator hashes and four confirmed reference
outputs. The previous deployment remains in `supersedes`. The original site
still uses that previous deployment. Both deployments share the same registry.

| Transaction | Preprod block | Hash |
| --- | ---: | --- |
| bootstrap | 5539178 | [60128acf9504](https://preprod.cardanoscan.io/transaction/60128acf95040bb279f3f8dcc5dc1c56dfcc590c5b04224a862592c345157fac) |
| reference-orderbook | 5539180 | [bd17de9ad253](https://preprod.cardanoscan.io/transaction/bd17de9ad253689c6eab0271e3aef6bfff2ed230600c729c97a87cde83062f6e) |
| reference-pool | 5539182 | [d407f2254954](https://preprod.cardanoscan.io/transaction/d407f225495471b1169af2733b9db8d4ec585f227f42dc8a055e4401269537ad) |
| reference-lp | 5539184 | [c47f79d6610d](https://preprod.cardanoscan.io/transaction/c47f79d6610d6668329f2f75f53b251dbbf3b2f91f7aedd977fe49c6e480647e) |
| reference-inventory | 5539187 | [69722c9185c3](https://preprod.cardanoscan.io/transaction/69722c9185c3156982ccf472f62ec325fde11f0792aa72dbe167e48533fe8231) |

The deployment locked 20 tADA in the reserve and 90.15575 tADA in script
references. Fees totaled 1.85175 tADA. The new pool started with no LP shares,
prices or inventory.

The new vault script is used on the first split. It has no global bootstrap
transaction. Existing vaults retain their original contract. Before publishing,
test a separate client with the new addresses and arrange access to legacy
positions. Do not direct users with existing positions to the new validators.

## Preprod funding on 18 December 2026

The Team wallet [funded the batcher and pool](https://preprod.cardanoscan.io/transaction/40cd394c1ca729939fddd1e8ab28fa9e502331eada2ac5ef06fb712ec1e58eb1)
in block 5543127. The batcher received 30 tADA and the pool received 100 tADA.
The fee was 0.572402 tADA.

The first deposit issued 120,000,000 LP units to the Team wallet. The pool
held 120 tADA including the 20 tADA protected reserve. No prices were posted.
The original pool still held 5,020 tADA.
