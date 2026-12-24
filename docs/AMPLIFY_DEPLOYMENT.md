# Amplify Hosting deployment

## Hosting targets and branches

CSWAP RWA - Catalyst runs on AWS Amplify Hosting (Next.js 15.5.29 SSR, `us-west-1`, CLI profile `cswap-catalyst`, app `d1g3uigoyq3hsb`):

| Git Branch | Network | Primary URL | Amplify Mirror | Auto-build |
| --- | --- | --- | --- | :---: |
| `mainnet` | Cardano Mainnet | https://catalyst.cswap.fi | https://mainnet.d1g3uigoyq3hsb.amplifyapp.com | Enabled |
| `preprod` | Cardano Preprod | https://preprod.catalyst.cswap.fi | https://preprod.d1g3uigoyq3hsb.amplifyapp.com | Enabled |
| `main` | Development | — | — | Not hosted |

Develop on `main`, verify locally, then merge `main` into `mainnet` or `preprod` for release. `next.config.ts` enables asynchronous WebAssembly for Lucid Evolution, and `amplify.yml` builds the `.next` SSR artifact.

## Runtime configuration

See the canonical [environment-variable reference](ENVIRONMENT_VARIABLES.md) for all hosted variables, visibility rules, and secret-handling boundaries.

For **each hosted branch** (`mainnet` and `preprod`), set branch-scoped environment variables (never rely on shared app-level chain secrets):

- `NEXT_PUBLIC_CARDANO_NETWORK` — `mainnet` on `mainnet`, `preprod` on `preprod`
- `BLOCKFROST_API_URL` — network-matched Demeter Blockfrost URL including `/api/v0`
- `BLOCKFROST_PROJECT_ID` — server-only Demeter port key (never `NEXT_PUBLIC_`)
- `ASSET_FILES_BUCKET` & `ASSET_FILES_REGION` — private S3 bucket and AWS region for durable CIDv1 RWA uploads (`assets/<cid>`)
- `ASSET_FILES_ALLOWED_ORIGIN` — exact allowed public origin(s), comma-separated, no trailing slashes (e.g. `https://catalyst.cswap.fi,https://mainnet.d1g3uigoyq3hsb.amplifyapp.com`)
- `NEXT_PUBLIC_USDCX_UNIT` *(optional)* — default USDCx unit for DEX bootstrap offers

### S3 Compute Role (`infra/asset-metadata/template.yaml`)

Attach the branch-scoped Amplify Compute Role (`UploadComputeRole`) granting `s3:PutObject` and `s3:GetObject` on `arn:aws:s3:::<bucket>/assets/*`. Because Amplify SSR Lambdas have ephemeral `/tmp`, `ASSET_FILES_BUCKET` is required for durable RWA media/evidence storage on Amplify.

`amplify.yml` copies only the allowlisted application variables into `.env.production` for SSR. Never upload `CARDANO_WALLET_SEED`, signing keys, or deployment journals to Amplify; browser wallets sign all user and operator transactions.

Marketplace Instant Sell prices live on-chain in the shared reserve pool (the legacy S3 price-book service has been removed). Off-chain indexer deployment remains deferred; see [off-chain deployment status](OFFCHAIN_DEPLOYMENT.md).

## Publication and test gate

`amplify.yml` and `scripts/amplify-build.mjs` enforce strict gates before publishing any branch:

1. **Branch-to-network isolation (`scripts/lib/amplify-target.mjs`):** `mainnet` requires `NEXT_PUBLIC_CARDANO_NETWORK=mainnet`; `main` and `preprod` require `preprod`. Unknown branches fail closed.
2. **Unit & emulator test gate:** Runs `NEXT_PUBLIC_CARDANO_NETWORK=preprod node --experimental-strip-types --test tests/*.test.mjs` (`122/122` tests). Any failure stops deployment.
3. **Manifest & blueprint digest verification (`scripts/amplify-build.mjs`):**
   - Verifies `marketplace-deployment.<network>.json` matches `contracts/marketplace/plutus.json` (`blueprintDigest`) and enforces distinct `team !== batcher` keys.
   - For `mainnet`, verifies `dex-deployment.mainnet.json` matches `contracts/dex/plutus.json` (`blueprintDigest`).
4. **Network-specific Next.js build & route verification:**
   - `scripts/build-mainnet.mjs` verifies Mainnet `addr1...` addresses across both manifests, runs `next build`, and confirms all expected full-app and API routes were emitted.
   - `scripts/build-preprod.mjs` binds Marketplace addresses from `marketplace-deployment.preprod.json` and runs `next build`.

### Local pre-release check

```sh
NEXT_PUBLIC_CARDANO_NETWORK=preprod node --experimental-strip-types --test tests/*.test.mjs
npx tsc --noEmit
npm run lint
AWS_BRANCH=mainnet NEXT_PUBLIC_CARDANO_NETWORK=mainnet node scripts/amplify-build.mjs
```

After pushing to `mainnet` or `preprod`, verify the Amplify job completes (`BUILD`, `DEPLOY`, `VERIFY` all `SUCCEED`) and inspect `/protocol`, `/marketplace`, and `/dex/pools` on the live URL.
