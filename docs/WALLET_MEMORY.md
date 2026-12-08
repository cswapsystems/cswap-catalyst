# Recent wallet memory

The header remembers recently connected CIP-30 providers and public payment addresses for this browser. These records are for convenience only. A saved address is **not** a connected wallet, proof of ownership, an authenticated user, or permission to sign. Wallet connection, network checks, live address checks, and on-chain role checks remain separate.

`/api/wallet-memory` is a same-origin Next.js Node runtime API. It uses a random, signed, HTTP-only, SameSite cookie as an anonymous browser identifier. DynamoDB records contain only the provider key, provider label, public address, last-seen timestamp, and 90-day expiry. The cookie is scoped to this API path. The API limits each browser to eight records and supports listing and forgetting them. No seed, signing key, wallet API handle, or transaction witness is stored. Browsers with different cookies have separate lists; clearing cookies loses access to the old list until DynamoDB TTL removes it.

The wallet menu remains usable when this optional backend is unconfigured or unavailable. It reports that wallet history is unavailable, while the local provider preference still works. The server never reconnects from a stored address; it always asks the chosen extension for its current account.

## Deployment configuration

The separate [table template](../infra/wallet-memory/table.yaml) does not deploy or enable the chain indexer. Apply it to the correct AWS account only after reviewing the target environment. Then configure the app's **server-side runtime** with:

- `WALLET_MEMORY_TABLE_NAME`: the template's `TableName` output.
- `WALLET_MEMORY_COOKIE_SECRET`: a stable random secret of at least 32 characters; keep it outside `NEXT_PUBLIC_*` variables. Rotating it invalidates existing browser cookies.
- AWS region and workload credentials supplied by the hosting runtime. For Amplify Hosting, attach an [SSR Compute role](https://docs.aws.amazon.com/amplify/hosting/userguide/amplify-SSR-compute-role.html) with only `dynamodb:Query`, `dynamodb:PutItem`, and `dynamodb:DeleteItem` on the wallet-memory table ARN.

Keep Preprod and Mainnet tables and cookie secrets separate. The API partitions records by the configured Cardano network and checks the address prefix. It rejects cross-origin writes and JSON with invalid fields. Add host-level rate limiting before exposing a high-traffic public deployment; an anonymous visitor can otherwise create many distinct browser identities. A future account-based sync across devices would need a separate wallet-signature challenge and verification flow.
