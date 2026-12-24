# CSWAP RWA - Catalyst

CSWAP RWA - Catalyst is an open-source Cardano application for minting, trustlessly fractionalizing, listing, and trading real-world assets (RWAs) using **Plutus V3 (Aiken)** and **Next.js 15 / React 19 / Lucid Evolution**. Users connect any installed CIP-30 Cardano browser wallet; all transactions are built and signed locally in the browser, and server code never holds signing credentials.

- **Live Cardano Mainnet:** https://catalyst.cswap.fi *(Closeout showcase & videos: https://catalyst.cswap.fi/catalyst-closeout)*
- **Live Cardano Preprod:** https://preprod.catalyst.cswap.fi
- **Project Catalyst Final Completion Report (Proposal `#1300075`):** [docs/CATALYST_FINAL_COMPLETION_REPORT.md](docs/CATALYST_FINAL_COMPLETION_REPORT.md)

## License

All 17 active Plutus V3 smart contracts (`contracts/minter`, `contracts/marketplace`, `contracts/dex`), compiled blueprints, deployment manifests, and web application source are open-sourced under the [Apache License 2.0](LICENSE).

## Product surfaces

Primary navigation is **Marketplace**, **Swap**, **Portfolio**, and **Create**, with public **Protocol** statistics, **Catalyst Closeout**, and the operator-gated **Team** console in More. See [UI modules](docs/UI_MODULES.md) for route ownership, execution previews, operator controls, and known boundaries.

- **Create & Vault** (`/mint`, `/fractionalize`, `/vault`) — CIP-25 RWA NFT issuance with CIP-8 wallet-signed CIDv1 (`ipfs://bafkrei...`) images, redacted PDF proofs, and `cswap.rwa-manifest/v2` manifests, plus trustless Plutus V3 vault fractionalization (Split) and 100% full-burn redemption (Combine) with zero administrator override.
- **Marketplace** (`/marketplace`) — direct peer-to-peer fixed-price listings, seller-initiated Instant Sell requests, and shared-pool inventory listings settled via on-chain reference scripts.
- **Shared Reserve Pool & Team Console** (`/portfolio/reserves`, `/team`, `/team/inventory`, `/team/controls`) — 14-field shared quote pool supporting ADA liquidity deposits, cash-only partial withdrawals, final-LP wind-down/exit, on-chain Admin buy/sell quotes, and distinct Batcher Instant Sell acquisition.
- **Fraction AMM DEX** (`/dex`, `/dex/pools`, `/dex/launch`, `/dex/liquidity`) — shared-address constant-product AMM supporting admin pool creation and three-stage trustless FT bootstrap offers (self-funded or split-LP, ADA or USDCx quote).
- **Asset Registry** (`/asset-registry`, `/portfolio/asset-requests`, `/registry`) — issuer-curated exact-asset approval list with permissionless on-chain admission requests (`RegisterMany`).

## Deployments

Both **Cardano Mainnet** and **Cardano Preprod** deployments are verified against the compiled Plutus V3 blueprints and recorded in committed public manifests (never containing private keys or seeds):

- **Mainnet:** [marketplace-deployment.mainnet.json](marketplace-deployment.mainnet.json) · [dex-deployment.mainnet.json](dex-deployment.mainnet.json) — 3 distinct payment keys (Admin, Batcher, Treasury), 4 Marketplace reference scripts, and 38 confirmed lifecycle transactions documented in the [Final Completion Report](docs/CATALYST_FINAL_COMPLETION_REPORT.md).
- **Preprod:** [marketplace-deployment.preprod.json](marketplace-deployment.preprod.json) · [dex-deployment.preprod.json](dex-deployment.preprod.json).
- **Off-chain Indexer:** Deferred by the owner. Authenticated watched-address configuration is prepared under `infra/offchain`; see [off-chain deployment status](docs/OFFCHAIN_DEPLOYMENT.md).

## Documentation

### Launch & Governance
- [Final Completion Report](docs/CATALYST_FINAL_COMPLETION_REPORT.md) — Milestone 6 deliverables, all 17 active Plutus V3 validator hashes, Mainnet addresses, and full 38-transaction on-chain proof ledger.
- [Milestone 6 PoA](docs/MILESTONE_6_POA.md) — concise reviewer Proof of Achievement summary.
- [Mainnet governance](docs/MAINNET_GOVERNANCE.md) — role separation, signing boundaries, and operational disclosures.
- [Remaining issues](docs/REMAINING_ISSUES.md) — maintained engineering backlog and Preprod adversarial attack-rejection records (`19/19` rejected).

### Architecture & Operations
- [Production architecture](docs/PRODUCTION_ARCHITECTURE.md) — protocol boundaries, RWA metadata model, shared pool, DEX, and deployment manifests.
- [Environment variables](docs/ENVIRONMENT_VARIABLES.md) — canonical local, Amplify hosting, S3/local asset storage, and script configuration reference.
- [Amplify deployment](docs/AMPLIFY_DEPLOYMENT.md) — AWS Amplify Hosting build gates, branch-to-network isolation, and publication checklist.
- [Public RWA metadata storage](docs/ASSET_METADATA_STORAGE.md) — CIP-8 signed CIDv1 uploads (`S3` on Amplify / local disk self-hosted) and `/api/ipfs/gateway/[cid]`.
- [Shared-pool operations](docs/SHARED_POOL_OPERATIONS.md) — Marketplace and Team-console operating procedure.
- [End-to-end flow map](docs/END_TO_END_FLOW.md) — protocol transaction diagrams across minting, fractionalization, Marketplace, and DEX.
- [Recent wallet memory](docs/WALLET_MEMORY.md) — optional browser-scoped DynamoDB wallet history.
- [Off-chain deployment status](docs/OFFCHAIN_DEPLOYMENT.md) and [Demeter provider notes](docs/DEMETER_PREPROD.md).

### Smart Contracts & Testing
- [Validator inventory](docs/VALIDATOR_INVENTORY.md) and [Contract guide](docs/CONTRACTS_GUIDE.md) — active validator catalog, datum/redeemer state transitions, and verification checklist.
- [Minter contracts](contracts/minter/README.md) · [Marketplace contracts](contracts/marketplace/README.md) · [DEX contracts](contracts/dex/README.md) & [DEX architecture](contracts/dex/docs/ARCHITECTURE.md).
- [Asset registry architecture](docs/ASSET_REGISTRY_ARCHITECTURE.md), [registry operations](docs/ASSET_REGISTRY.md), and [future sharded registry proposal](docs/FUTURE_SHARDED_REGISTRY.md).
- [UI modules](docs/UI_MODULES.md), [UI regression checks](docs/UI_TESTING.md), and [Manual browser test plan](docs/MANUAL_BROWSER_TEST_PLAN.md).

## Local development

Requires **Node.js 22+**. Install dependencies, copy `.env.example` to `.env.local`, and start the dev server:

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Configure `NEXT_PUBLIC_CARDANO_NETWORK` (`preprod` or `mainnet`) and server-only Demeter/Blockfrost access in `.env.local`; see [docs/ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md). Never place wallet seeds, signing keys, or API keys in any `NEXT_PUBLIC_` variable.

## Verification

The read-only GitHub Actions workflow at `.github/workflows/verify.yml` and the Amplify build gate (`amplify.yml` + `scripts/amplify-build.mjs`) enforce automated checks before publishing:

```sh
npm run lint
NEXT_PUBLIC_CARDANO_NETWORK=preprod node --experimental-strip-types --test tests/*.test.mjs
npm run test:offchain
npx tsc --noEmit
NEXT_PUBLIC_CARDANO_NETWORK=preprod npm run build:preprod
NEXT_PUBLIC_CARDANO_NETWORK=mainnet npm run build:mainnet
npm run test:browser

# Run inside contracts/minter, contracts/marketplace, and contracts/dex:
aiken check
```

To run a verification build alongside an active dev server, set `CSWAP_NEXT_DIST_DIR=.next-review` for both build and start so processes do not overwrite `.next`.

## Security & audit boundary

While all 17 validators passed `122/122` automated unit/Plutus V3 emulator tests and `19/19` on-chain attack simulations on Preprod, an independent third-party smart-contract security audit has not yet been performed and is recommended prior to onboarding high-value institutional TVL. On-chain tokens and `cswap.rwa-manifest/v2` records serve as public references; the issuer's off-chain register remains the authoritative legal ownership record.
