# Amplify Hosting deployment

## Current target and verification boundary

The owner-confirmed Preprod URL is `https://preprod.d1g3uigoyq3hsb.amplifyapp.com`. The owner also confirmed a different AWS account is now in use. The active account, CLI profile, region, branch mapping, automatic-build settings and runtime IAM role have not been verified in that account.

Older instructions naming account `515048575435`, profile `catalyst` or app `d2r4qj82rav2zq` are historical, not deployment targets. Confirm the actual Amplify app and connected branch before administering hosting. Use an assumed deployment role or IAM Identity Center, not root credentials.

The repository pins Next.js 15.5.25. `next.config.ts` enables asynchronous WebAssembly for Lucid, and `amplify.yml` builds the `.next` SSR artifact. Confirm the target app is configured for Next.js SSR; do not infer its live settings from this repository.

## Runtime configuration

The canonical [environment-variable reference](ENVIRONMENT_VARIABLES.md) lists
the hosted values, their visibility, and secret-handling rules. For Preprod,
configure `NEXT_PUBLIC_CARDANO_NETWORK=preprod` and the appropriate server-side
`BLOCKFROST_PROJECT_ID` / `BLOCKFROST_IPFS_PROJECT_ID` values.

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

### Separate mainnet branch

The remote `mainnet` branch previously pointed to an obsolete September 2026
snapshot. New mainnet preparation starts from the current `main` source, not
from that older code. Amplify must connect `preprod` to the Preprod website and
`mainnet` to a **separate** mainnet website/branch. Do not repoint the existing
Preprod app or domain at `mainnet`. The `main` branch may continue to build for
Preprod, but it is not the mainnet publication branch.

The repository buildspec dispatches on Amplify's `AWS_BRANCH`. A `mainnet`
build requires `NEXT_PUBLIC_CARDANO_NETWORK=mainnet`; `main` and `preprod`
require `preprod`. Unknown branches fail rather than silently publishing a
Preprod or Mainnet bundle. Set the Cardano network and a **network-matched**
server-side Blockfrost project ID as branch overrides in the confirmed Amplify
application; app-level variables can otherwise be inherited by both branches.
The project ID must never be prefixed `NEXT_PUBLIC_`.

For now, `npm run build:mainnet` intentionally fails even with the network set.
There are no reviewed mainnet Marketplace/DEX manifests, and wallet, signing,
registry, vault, explorer and transaction code still contains Preprod-only
paths. That failure prevents a mainnet branch push from publishing the current
testnet identities. Do not remove it until the following are complete:

1. Audit and approve the intended contracts and economic/authority model.
2. Deploy fresh mainnet Marketplace and DEX identities using protected mainnet
   signing keys; record and independently verify their manifests and reference
   UTxOs. Never copy Preprod token IDs or addresses into mainnet config.
3. Make every browser and server chain path use the same explicit network;
   reject mismatched wallet network IDs and addresses before build and sign.
4. Add mainnet-specific unit, browser, on-chain and deployment-verification
   acceptance tests, including real extension and account-switch checks.
5. Verify the Amplify account, branch mapping, branch overrides, build logs,
   hosted commit, domain, and rollback procedure before enabling publication.

No mainnet contract deployment, AWS branch configuration, or website publication
is performed by creating or pushing the Git branch.
