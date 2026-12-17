# Amplify Hosting deployment

## Current target and verification boundary

The owner-confirmed Preprod URL is `https://preprod.d1g3uigoyq3hsb.amplifyapp.com`. The app was found in AWS account `515048575435`, region `us-west-1`, using CLI profile `cswap-catalyst`. Its `preprod` branch has automatic builds enabled; its `mainnet` branch does not. Check current settings before each deployment.

Older instructions naming profile `catalyst` or app `d2r4qj82rav2zq` are historical, not deployment targets. Confirm the actual Amplify app and connected branch before administering hosting. Use an assumed deployment role or IAM Identity Center, not root credentials.

The repository pins Next.js 15.5.25. `next.config.ts` enables asynchronous WebAssembly for Lucid, and `amplify.yml` builds the `.next` SSR artifact. Confirm the target app is configured for Next.js SSR; do not infer its live settings from this repository.

## Runtime configuration

The canonical [environment-variable reference](ENVIRONMENT_VARIABLES.md) lists
the hosted values, their visibility, and secret-handling rules. For Preprod,
configure `NEXT_PUBLIC_CARDANO_NETWORK=preprod`, a server-side
`BLOCKFROST_API_URL=https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0`,
and the matching Demeter port key in `BLOCKFROST_PROJECT_ID`. The separate
`ASSET_FILES_BUCKET`, `ASSET_FILES_REGION`, and `ASSET_FILES_PUBLIC_BASE_URL`
can override the Preprod branch's committed public S3/CloudFront identifiers. New mint uploads also require the scoped SSR compute role and the Preprod upload WAF rule. Set the chain URL and key together on the `preprod`
branch, preserving its other environment variables. Never place the key in
the URL or a `NEXT_PUBLIC_` variable.

The Preprod asset stack is `cswap-asset-metadata-preprod` in `us-west-1`; its upload role is attached to the `preprod` branch. The upload WAF stack is `cswap-preprod-upload-waf` in `us-east-1` and is associated with the Amplify app. See [public asset storage](ASSET_METADATA_STORAGE.md) for the architecture and browser checks. The indexer deployment remains deferred.

Marketplace Instant Sell prices are stored in the on-chain shared pool. The separate S3 operator price book has been removed; no `PRICE_BOOK_BUCKET` or `PRICE_BOOK_KEY` is needed.

The buildspec copies only the application variables listed in the canonical
reference into `.env.production` for SSR. Never upload `CARDANO_WALLET_SEED`,
signing keys or deployment journals. Browser wallets sign application
transactions; deployment credentials stay local.

Indexer deployment is explicitly deferred. The frontend does not currently
consume its API, so do not configure historical API URLs; follow
[the deferred indexer runbook](OFFCHAIN_DEPLOYMENT.md) when that work resumes.

## Publication and test gate

1. Confirm the intended app, Git branch and commit. A push triggers a build only if that branch is connected with automatic builds enabled.
2. Run `node --experimental-strip-types --test tests/*.test.mjs` and `npm run build:preprod` locally. Amplify runs this Node unit suite before the build; a failing test stops publication.
3. Review the separate `.github/workflows/verify.yml` status for Aiken, off-chain and Playwright checks. Those suites are not part of the current Amplify gate; required status checks or hosting integration must be configured before claiming they block publication.
4. Review the committed Marketplace/DEX manifests. `build:preprod` binds Marketplace configuration to the committed deployment; server APIs load the deployment artifacts. Stale hosting values must not be used to bypass script/schema compatibility checks.
5. After the authorized push, verify the Amplify job's commit and success, then check the hosted deployment status, reads and wallet guards. A successful local build or on-chain transaction is not proof the website was published.

The [2026-09-25 deployment record](PREPROD_REDEPLOYMENT_2026-09-25.md) identifies the confirmed new contracts. Old outputs were not migrated. Contract deployment and website publication are distinct operations.

## Mainnet remains gated

The application includes Preprod-only identities and wallet guards. Mainnet requires reviewed mainnet contracts, manifests, credentials, network handling and acceptance testing. Changing only `NEXT_PUBLIC_CARDANO_NETWORK` is insufficient; do not enable automatic mainnet publication on that basis.
