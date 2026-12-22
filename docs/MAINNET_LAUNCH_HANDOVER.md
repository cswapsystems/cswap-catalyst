# CSWAP RWA - Catalyst · Mainnet Launch Handover

**Prepared:** 22 December 2026  
**Status:** Preprod live & verified · Mainnet deployment tooling complete & tested on `main` · Waiting on Mainnet wallet funding & deployment execution

This document contains everything needed to pick up the Cardano Mainnet launch and Project Catalyst Final Completion Report on another machine. It contains **no secrets, API keys, or seed phrases**.

---

## 1. Repository & Branch State

| Branch | Latest Pushed Commit | Purpose & Hosting |
| --- | --- | --- |
| `origin/main` | `afc52a2` | Main development branch — includes all UI/UX polish, local CIDv1 metadata store, enterprise density pass, `"CSWAP RWA - Catalyst"` branding, and Mainnet Marketplace + DEX deployment CLIs & emulator tests |
| `origin/preprod` | `f42c611` | Connected to AWS Amplify `preprod` (`https://preprod.d1g3uigoyq3hsb.amplifyapp.com/`, auto-build **enabled**) |
| `origin/mainnet` | `353c9f8` | Connected to AWS Amplify `mainnet` (`https://mainnet.d1g3uigoyq3hsb.amplifyapp.com/`, auto-build **disabled**, currently locked to the read-only preview) |

- **AWS Amplify App:** `cswap-catalyst` (`app-id: d1g3uigoyq3hsb`, region `us-west-1`, AWS account `515048575435`, CLI profile `cswap-catalyst`).
- **Amplify `mainnet` branch environment:** Already configured with `NEXT_PUBLIC_CARDANO_NETWORK=mainnet` and the Mainnet Demeter Blockfrost endpoint/key.
- **Verification baseline on `main`:** `121/121` Node unit tests passing (including `tests/mainnet-deployment.test.mjs`), `tsc --noEmit` passing (`0` errors), `eslint` passing (`0` errors).

---

## 2. Mainnet Wallets & Funding Plan

All three public addresses below passed `npm run wallets:mainnet:check` (three valid Mainnet Base `addr1...` addresses with three distinct payment keys):

| Role | Public Mainnet Address | Payment Key Hash | Purpose | Recommended Funding |
| --- | --- | --- | --- | --- |
| **Admin** (`marketplace.team`, `registry.issuer`, `dex.admin`) | `addr1q8ktkkculgs8swy4cqs6h49nadt6j7whe4j0vlw6kajej4wzwru40tmkndx9grk7frnhagdwz2f99a79m5rds84hdkusrff9ad` | `ecbb5b1cfa20783895c021abd4b3eb57a979d7cd64f67ddab7659955` | Contract deployment, Asset Registry issuer, Admin pricing, reference-script custody, DEX admin | **150 ADA** *(send as 2 ADA-only UTxOs: `125 ADA` + `25 ADA`)* |
| **Batcher** (`marketplace.batcher`) | `addr1qxdeuh480hzd6jfdj737xyxlkta5yaypxqrz2ewry64w734ru8p0gm6jvgv263lp4r3u9232zp40wtdrcvjy58e04f6s4g08h8` | `9b9e5ea77dc4dd492d97a3e310dfb2fb42748130062565c326aaef46` | Manual Instant Sell execution via `/team` in the browser | **25–30 ADA** *(ADA-only)* |
| **Treasury** | `addr1qxyygx07lq0meaty2ytavqpyygz0j74jfs3ysen580r3242pzw2n5gtnnqp0pzsl393az4tp54fy9ya59gjuuas4v5ssu53sv8` | `884419fef81fbcf5645117d600242204f97ab24c224866743bc71555` | Protocol funds / treasury custody | **0 ADA** *(none needed for launch)* |

### Exact Live Mainnet Deposits (`coinsPerUtxoByte = 4310`)
- Marketplace shared pool protected reserve: `20.000000 ADA`
- Asset registry NFT deposit: `5.000000 ADA`
- Marketplace 4 reference scripts (at Admin reference custody): `90.155750 ADA`
  - `orderbook`: `30.244140 ADA`
  - `pool`: `52.638900 ADA`
  - `lp`: `3.401460 ADA`
  - `inventory`: `3.871250 ADA`
- DEX factory NFT deposit: `5.000000 ADA`
- **Combined locked deposits (before fees):** `120.155750 ADA`
- **Why 150 ADA for Admin:** Covers all locked deposits (`120.155750 ADA`), ~`2–3 ADA` in tx fees, and the required `10 ADA` fee/collateral buffer. Any initial shared-pool liquidity you choose to deposit later is separate.
- **Why 2 separate UTxOs (`125 ADA` + `25 ADA`):** Lets you run both `marketplace:mainnet:plan` (requires an ADA-only UTxO ≥ 30 ADA) and `dex:mainnet:plan` (requires an ADA-only UTxO ≥ 20 ADA) immediately before spending anything.

> **Batcher note:** There is no background bot/daemon. The Batcher operates manually in the browser via `/team` (**Instant-sell queue**) with the Batcher CIP-30 wallet connected.

---

## 3. Setup on the New Machine

### Step 1: Clone / pull and install
Requires **Node.js 22 or 24+** (for `--experimental-strip-types`).

```bash
git clone git@github.com:cswapsystems/cswap-catalyst.git
cd cswap-catalyst
git checkout main
npm ci
```

*(On Windows PowerShell, use `npm.cmd` and `npx.cmd` if ExecutionPolicy blocks `npm`.)*

### Step 2: Recreate the 2 gitignored local config files
Neither file is committed to Git. Create them locally on the new machine:

1. **`.data/mainnet-wallets.json`**:
   ```json
   {
     "network": "mainnet",
     "admin": "addr1q8ktkkculgs8swy4cqs6h49nadt6j7whe4j0vlw6kajej4wzwru40tmkndx9grk7frnhagdwz2f99a79m5rds84hdkusrff9ad",
     "batcher": "addr1qxdeuh480hzd6jfdj737xyxlkta5yaypxqrz2ewry64w734ru8p0gm6jvgv263lp4r3u9232zp40wtdrcvjy58e04f6s4g08h8",
     "treasury": "addr1qxyygx07lq0meaty2ytavqpyygz0j74jfs3ysen580r3242pzw2n5gtnnqp0pzsl393az4tp54fy9ya59gjuuas4v5ssu53sv8"
   }
   ```
2. **`.env.mainnet.local`**:
   ```dotenv
   BLOCKFROST_API_URL=https://cardano-mainnet.blockfrost-m1.dmtr.host/api/v0
   BLOCKFROST_PROJECT_ID=<paste-your-demeter-mainnet-project-id-here>
   ```
   *(Do **not** add `CARDANO_WALLET_SEED` until Step 6.)*

### Step 3: Verify wallets locally
```bash
npm run wallets:mainnet:check
```

---

## 4. Mainnet Contract Deployment Runbook

### Step 4: Check live confirmed Admin UTxOs (after funding)
Run this read-only check to get the exact `<txHash>#<outputIndex>` references for your two Admin ADA-only UTxOs:

```bash
node --input-type=module -e "import { loadMainnetWallets, loadMainnetProvider } from './scripts/lib/mainnet-env.mjs'; const { wallets } = await loadMainnetWallets(); const { lucid } = await loadMainnetProvider(); for (const role of ['admin', 'batcher', 'treasury']) { const utxos = await lucid.utxosAt(wallets[role]); const total = utxos.reduce((s, u) => s + u.assets.lovelace, 0n); console.log(role, (Number(total)/1e6).toFixed(6), 'ADA', utxos.map(u => u.txHash + '#' + u.outputIndex + ' (' + (Number(u.assets.lovelace)/1e6).toFixed(2) + ' ADA, assets=' + Object.keys(u.assets).length + ')')); }"
```

### Step 5: Run both read-only planners (no signing key needed)
Review every derived Mainnet address (`addr1...`), policy ID, and deposit before spending any ADA:

```bash
npm run marketplace:mainnet:plan -- <125-ada-utxo-txhash>#<index>
npm run dex:mainnet:plan -- <25-ada-utxo-txhash>#<index>
```

### Step 6: Execute Mainnet deployments (explicit `--confirm-mainnet`)
1. Temporarily add `CARDANO_WALLET_SEED="..."` (your **Admin** wallet recovery phrase) to `.env.mainnet.local`. Both scripts verify that the derived address equals `wallets.admin` in `.data/mainnet-wallets.json` before building any transaction.
2. Deploy Marketplace (5 journaled transactions: bootstrap + 4 reference scripts):
   ```bash
   npm run marketplace:mainnet -- deploy <125-ada-utxo-txhash>#<index> --confirm-mainnet
   ```
   - Progress is persisted to `marketplace-deployment.mainnet.pending.json`. If interrupted, re-run the exact same command on the same machine to resume without creating duplicate identities.
   - Produces verified `marketplace-deployment.mainnet.json`.
3. Deploy DEX factory (1 journaled transaction):
   ```bash
   npm run dex:mainnet -- deploy <25-ada-utxo-txhash>#<index> --confirm-mainnet
   ```
   - If confirmation times out after submission, recover with `npm run dex:mainnet -- confirm-deployment` (do not deploy a second factory).
   - Produces verified `dex-deployment.mainnet.json`.
4. **Immediately remove `CARDANO_WALLET_SEED` from `.env.mainnet.local`.**

### Step 7: Independent read-only verification (no seed required)
```bash
npm run marketplace:mainnet -- status
npm run dex:mainnet -- verify-deployment
```
Confirm both report verified live Mainnet state, `4` reference scripts, and matching roles.

---

## 5. Unlock Full Mainnet App & Hosting Decision

### Critical Hosting Decision (`ASSET_FILES_DIR`)
RWA image, PDF, and manifest uploads are stored on the local Next.js server filesystem (`ASSET_FILES_DIR`, default `.data/asset-files`) and served via `/api/ipfs/gateway/<cid>` using CIDv1 `ipfs://` URIs.
- **AWS Amplify SSR runs on ephemeral Lambda (`/tmp`)**, so uploaded RWA files would be lost across cold starts or redeploys if left on default Amplify storage.
- **Production uploads also require `ASSET_FILES_ALLOWED_ORIGIN`** to be set to the exact Mainnet origin (e.g. `https://mainnet.d1g3uigoyq3hsb.amplifyapp.com` or your custom domain); otherwise `/api/asset-files/upload` returns `503`.
- **Decision needed before go-live:** Host Mainnet on a **persistent Node.js / Docker / EC2 server** with a mounted disk volume for `ASSET_FILES_DIR` (recommended for the local file store), **or** configure persistent storage if staying on Amplify.

### Code Changes to Unlock Mainnet UI (only AFTER Step 7 passes)
Once `marketplace-deployment.mainnet.json` and `dex-deployment.mainnet.json` are generated and verified:

1. **`src/lib/deployments.ts`** — import and register `mainnet: { market: mainnetMarket, dex: mainnetDex }`.
2. **`next.config.ts`** — remove the `NEXT_PUBLIC_CARDANO_NETWORK === "mainnet"` `pageExtensions: ["preview.tsx", "preview.jsx"]` / `tsconfig.preview.json` override so Mainnet builds the full application.
3. **`scripts/build-mainnet.mjs`** — replace the read-only preview route assertion with a full Mainnet build verification (confirming `NEXT_PUBLIC_CARDANO_NETWORK=mainnet`, non-preview routes, and verified manifests).
4. **`scripts/amplify-build.mjs`** — verify `marketplace-deployment.mainnet.json` (distinct `team !== batcher` and matching `blueprintDigest`) and `dex-deployment.mainnet.json` (`blueprintDigest` match) when `target === "mainnet"`.
5. **`amplify.yml`** — allow writing `.env.production` for `AWS_BRANCH == "mainnet"` (including `BLOCKFROST_API_URL`, `BLOCKFROST_PROJECT_ID`, `ASSET_FILES_DIR`, `ASSET_FILES_ALLOWED_ORIGIN`, `NEXT_PUBLIC_CARDANO_NETWORK`, `NEXT_PUBLIC_USDCX_UNIT`), and run the test gate cleanly.
6. **`tests/cardano-network.test.mjs`** — update the assertion that previously expected `deployments.ts` to throw `"No reviewed deployment manifests for mainnet"` so it asserts that Mainnet loads the reviewed Mainnet manifests (never Preprod).
7. **Verify locally before publishing:**
   ```bash
   NEXT_PUBLIC_CARDANO_NETWORK=preprod node --experimental-strip-types --test tests/*.test.mjs
   npx tsc --noEmit
   npm run lint
   NEXT_PUBLIC_CARDANO_NETWORK=mainnet npm run build:mainnet
   ```
8. **Commit & publish:**
   - Commit `marketplace-deployment.mainnet.json`, `dex-deployment.mainnet.json`, and the unlock edits to `main`.
   - Sync/merge `main` → `mainnet` (and `preprod` if applicable), push, and deploy the Mainnet host / trigger the Amplify `mainnet` build.

---

## 6. Post-Launch Smoke Test & Project Catalyst Final Completion Report

After Mainnet is live, record the following verifiable evidence for the **Project Catalyst Final Completion Report**:

1. **On-chain Mainnet deployment records:**
   - Marketplace bootstrap + 4 reference-script transaction hashes & block heights (`marketplace-deployment.mainnet.json`).
   - DEX factory bootstrap transaction hash & block height (`dex-deployment.mainnet.json`).
   - Verified Mainnet script addresses & policy IDs (Orderbook, Shared Pool, Asset Registry, Reference Custody, DEX Factory, AMM Pool, Bootstrap Offer, LP & Pool NFT policies).
   - Live Cardanoscan / Cexplorer links for all deployed contracts and public role addresses.
2. **Optional initial live operations to demonstrate end-to-end Mainnet activity:**
   - Deposit initial ADA liquidity into the Mainnet shared pool (`marketplace:mainnet -- fund <lovelace> --confirm-mainnet` or via `/reserves`).
   - Mint a real RWA NFT (using `/mint` with local CIDv1 `ipfs://` metadata), fractionalize via `/fractionalize`, register via Admin, and verify on `/marketplace` and `/dex/pools`.
3. **Codebase & testing evidence:**
   - GitHub repository URL (`https://github.com/cswapsystems/cswap-catalyst`) & final release commit hash.
   - Automated test results (`121+` Node unit/emulator tests, Aiken validator checks, Playwright browser tests, and Preprod E2E attack-rejection results documented in `docs/REMAINING_ISSUES.md`).
   - Live Mainnet URL and Preprod URL (`https://preprod.d1g3uigoyq3hsb.amplifyapp.com/`).

---

## 7. Files Remaining Only on the Original Machine
The following local-only items were intentionally left untracked / uncommitted on the original Windows PC (copy only if needed):
- `.data/mainnet-wallets.json` & `.env.mainnet.local` (recreatable from Section 3 above)
- `.env.local` (Preprod local dev config)
- `catalyst-preprod-wallets.zip` (Preprod test wallets archive)
- Three prior uncommitted doc edits (`docs/AMPLIFY_DEPLOYMENT.md`, `docs/OFFCHAIN_DEPLOYMENT.md`, `infra/offchain/README.md`)
- AWS CLI profile `cswap-catalyst` (only needed if running `aws amplify` CLI commands; Amplify can also be managed from the AWS Web Console)
