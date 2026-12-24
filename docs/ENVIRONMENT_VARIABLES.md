# Environment variables

This is the canonical environment-variable reference for CSWAP RWA - Catalyst. Start local development by copying `.env.example` to `.env.local` and setting only the values needed for your workflows. `.env.local` and `.env.mainnet.local` are ignored by Git.

Variables beginning with `NEXT_PUBLIC_` are embedded in browser JavaScript at build time. They must contain public identifiers only. Never store recovery phrases, signing keys, payment keys, API credentials, or other secrets in them.

## Application configuration

| Variable | Required | Visibility | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_CARDANO_NETWORK` | Yes | Browser | Cardano network used by the UI and server routes: `mainnet` or `preprod`. |
| `BLOCKFROST_API_URL` | Required on Mainnet; recommended on Preprod | Server only | Blockfrost-compatible Cardano API base URL including `/api/v0` (e.g. `https://cardano-mainnet.blockfrost-m1.dmtr.host/api/v0` or `https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0`). |
| `BLOCKFROST_PROJECT_ID` | For chain access | Server only | Network-matched Demeter/Blockfrost `project_id` header for reads, submission, evaluation, and deployment scripts. |
| `AWS_BRANCH` | Amplify | Server only | Dispatches branch-scoped build validation (`mainnet` vs `preprod`) and scopes hosted Preprod upload defaults. |
| `ASSET_FILES_BUCKET` | Recommended on Amplify / Lambda | Server only | Private S3 bucket storing wallet-authorized CIDv1 RWA files under `assets/<cid>` for durable serverless persistence. When unset, the server falls back to local disk (`ASSET_FILES_DIR`). |
| `ASSET_FILES_REGION` | Optional (with `ASSET_FILES_BUCKET`) | Server only | AWS region for `ASSET_FILES_BUCKET` (falls back to `AWS_REGION`, then `us-west-1`). |
| `ASSET_FILES_DIR` | Optional (self-hosted disk mode) | Server only | Persistent local directory for CIDv1 asset files when `ASSET_FILES_BUCKET` is unset. Defaults to `.data/asset-files` (or `/tmp/cswap-asset-files` on Lambda). |
| `ASSET_FILES_ALLOWED_ORIGIN` | Required in production | Server only | Comma-separated exact public application origin(s) with no trailing slash (e.g. `https://catalyst.cswap.fi,https://mainnet.d1g3uigoyq3hsb.amplifyapp.com`) used to validate the browser `Origin` header on `/api/asset-files/upload`. |
| `WALLET_MEMORY_TABLE_NAME` | Optional (backend wallet history) | Server only | Separate DynamoDB table used by `/api/wallet-memory`. The wallet picker works without it. See [recent wallet memory](WALLET_MEMORY.md). |
| `WALLET_MEMORY_COOKIE_SECRET` | Optional (backend wallet history) | Server only | Stable random secret of at least 32 characters signing anonymous browser cookies. Never use a `NEXT_PUBLIC_` prefix. |
| `AWS_REGION` | Optional | Server only | AWS region for DynamoDB / S3 when running locally with AWS credentials. Hosted AWS runtimes supply this automatically. |
| `PREPROD_BATCHER_KEY_HASH` | For Preprod redeploy CLI | Preprod CLI | Public 56-character hex payment key hash, distinct from the administrator. |
| `NEXT_PUBLIC_TEAM_KEY_HASH` | No | Browser | Optional Preprod local override; committed deployment manifests supply production defaults. |
| `NEXT_PUBLIC_SIMPLE_ORDERBOOK_ADDRESS` | No | Browser | Optional Preprod local override; ignored on Mainnet and overridden by `build:preprod`. |
| `NEXT_PUBLIC_QUOTE_POOL_ADDRESS` | No | Browser | Optional Preprod local override; ignored on Mainnet and overridden by `build:preprod`. |
| `NEXT_PUBLIC_ASSET_REGISTRY_TOKEN` | No | Browser | Optional Preprod local override; ignored on Mainnet and overridden by `build:preprod`. |
| `NEXT_PUBLIC_ASSET_REGISTRY_ISSUER` | No | Browser | Optional Preprod local override; ignored on Mainnet and overridden by `build:preprod`. |
| `NEXT_PUBLIC_USDCX_UNIT` | No | Browser | Optional default policy ID + asset-name hex for the USDCx side of a DEX bootstrap offer. |

For ordinary local Preprod development, a minimal `.env.local` is:

```dotenv
NEXT_PUBLIC_CARDANO_NETWORK=preprod
BLOCKFROST_API_URL=https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0
BLOCKFROST_PROJECT_ID=
ASSET_FILES_DIR=
ASSET_FILES_ALLOWED_ORIGIN=
```

Restart the development server after changing a `NEXT_PUBLIC_` value, and rebuild production artifacts since `NEXT_PUBLIC_` values are inlined at build time.

### Demeter Blockfrost notes

- **Mainnet base URL:** `https://cardano-mainnet.blockfrost-m1.dmtr.host/api/v0`
- **Preprod base URL:** `https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0`
- Keep keys separate per network and server-only; never embed a key in a URL or `NEXT_PUBLIC_` variable.
- Demeter does not serve `/txs/{hash}/mints` directly, so `/api/blockfrost/[...path]` reconstructs mint history from transaction CBOR returned by the same port.
- Demeter has no IPFS routes; RWA files are uploaded via `/api/asset-files/upload` using standards-compliant CIDv1 (`ipfs://bafkrei...`) naming, stored in S3 (`ASSET_FILES_BUCKET`) or local disk (`ASSET_FILES_DIR`), and served via `/api/ipfs/gateway/[cid]` (with public IPFS gateway fallback for legacy pinned assets).

## Deployment and acceptance scripts

| Variable | Required | Purpose |
| --- | --- | --- |
| `CARDANO_WALLET_SEED` | Only during explicit CLI contract deployments or Preprod acceptance scripts | Local-only recovery phrase for signing deployment transactions. Keep only in ignored local config (`.env.local` / `.env.mainnet.local`) during execution and remove immediately afterward; never upload to Amplify or expose to the browser. |

Mainnet deployment CLIs (`npm run marketplace:mainnet`, `npm run dex:mainnet`) load `.env.mainnet.local` and public role addresses from ignored `.data/mainnet-wallets.json`, verify Mainnet genesis magic (`764824073`), and require explicit `--confirm-mainnet` for any write action.

## Build and test tooling

| Variable | Required | Purpose |
| --- | --- | --- |
| `CSWAP_NEXT_DIST_DIR` | No | Overrides Next.js's output directory (e.g. `.next-review`) when running a verification build alongside an active dev server. |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE` | No | Path to a specific Chromium/Chrome executable for Playwright browser tests. |

## Amplify Hosting

Configure branch-scoped environment variables for each Amplify branch (`mainnet` and `preprod`):

- `NEXT_PUBLIC_CARDANO_NETWORK` (`mainnet` or `preprod`)
- `BLOCKFROST_API_URL` and matching `BLOCKFROST_PROJECT_ID`
- `ASSET_FILES_BUCKET`, `ASSET_FILES_REGION`, and `ASSET_FILES_ALLOWED_ORIGIN`
- `WALLET_MEMORY_TABLE_NAME` and `WALLET_MEMORY_COOKIE_SECRET` *(optional, only when the DynamoDB table and IAM policy are attached)*
- `NEXT_PUBLIC_USDCX_UNIT` *(optional)*

Builds always load script addresses, policy IDs, and role hashes from the committed network manifests (`marketplace-deployment.<network>.json` and `dex-deployment.<network>.json`). Never upload `CARDANO_WALLET_SEED` to Amplify.

## Deferred off-chain stack

The optional projection/indexer stack under `infra/offchain` is deferred. CloudFormation manages its Lambda environment (`TABLE_NAME`, `CARDANO_NETWORK`, `WATCHED_ADDRESSES`, `BLOCKFROST_SECRET_ARN`); these do not belong in the web app's `.env.local`.

## Removed variables

Do not restore these retired settings:

- `NEXT_PUBLIC_OFFCHAIN_API_URL`, `PRICE_BOOK_BUCKET`, `PRICE_BOOK_KEY`: retired when Instant Sell pricing moved on-chain and indexer deployment was deferred.
- `BLOCKFROST_IPFS_PROJECT_ID`: retired in favor of CIDv1 S3/local storage via `/api/asset-files/upload`.
- `NEXT_PUBLIC_VAULT_ADDRESS`, `NEXT_PUBLIC_ISSUER_WALLET`, `NEXT_PUBLIC_CUSTODY_WALLET`, `NEXT_PUBLIC_TREASURY_WALLET`, `NEXT_PUBLIC_SETTLEMENT_WALLET`: belonged to the retired four-wallet directory.

For related setup details, see [public RWA metadata storage](ASSET_METADATA_STORAGE.md), [asset registry operations](ASSET_REGISTRY.md), [Amplify deployment](AMPLIFY_DEPLOYMENT.md), and [off-chain deployment status](OFFCHAIN_DEPLOYMENT.md).
