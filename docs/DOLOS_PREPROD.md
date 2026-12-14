# Preprod Dolos migration

The Preprod application uses `https://preprod.cardano.cswap.fi` as its default
Mini Blockfrost upstream. The browser still calls `/api/blockfrost`; the server
proxy selects the upstream and does not send a Blockfrost project ID to Dolos.
Set server-only `DOLOS_MINIBF_URL` to override the default endpoint.

The current instance returns HTTP 404 for transaction evaluation, so the proxy
sends these calls to the configured Demeter Blockfrost-compatible Preprod port:

- `POST /utils/txs/evaluate` and `/utils/txs/evaluate/utxos`, used by Lucid to
  evaluate Plutus transactions before signing.

The asset browser now reads transaction and asset metadata from Dolos without
calling `/assets/{asset}/metadata`. The proxy serves `/txs/{hash}/mints` from
Dolos transaction CBOR, preserving the response shape used by wallet History.

Set server-only `BLOCKFROST_API_URL` to
`https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0` and
`BLOCKFROST_PROJECT_ID` to the matching Demeter port key. The key stays in the
`project_id` header, never in the URL or browser. `BLOCKFROST_IPFS_PROJECT_ID`
continues to handle mint uploads; neither Dolos nor Demeter Blockfrost provides
IPFS pinning. The manually run Preprod deployment/acceptance scripts use the
same optional Demeter URL and key. The deferred `infra/offchain` indexer can
use a `baseUrl` field in its secret when resumed; no indexer deployment is part
of this change. Demeter Mainnet has a separate port and key, but the app's
Mainnet build and signing paths remain gated.

Before relying on a deployed change, check `/api/blockfrost/network`, connect a
Preprod wallet, inspect the registry and Marketplace listings, and complete a
small reviewed test transaction. This verifies Dolos reads and submission plus
Demeter evaluation. A submitted hash may take time to appear in Demeter's
confirmed-transaction index; do not rebuild or sign a replacement from a
timeout alone.
