# Preprod Dolos migration

The Preprod application uses `https://preprod.cardano.cswap.fi` as its default
Mini Blockfrost upstream. The browser still calls `/api/blockfrost`; the server
proxy selects the upstream and does not send a Blockfrost project ID to Dolos.
Set server-only `DOLOS_MINIBF_URL` to override the default endpoint.

The current instance returns HTTP 404 for the following MiniBF routes, so the
proxy keeps them on hosted Preprod Blockfrost:

- `POST /utils/txs/evaluate` and `/utils/txs/evaluate/utxos`, used by Lucid to
  evaluate Plutus transactions before signing.
- `GET /assets/{asset}/metadata`, used by the asset browser.
- `GET /txs/{hash}/mints`, used by wallet history.

Keep `BLOCKFROST_PROJECT_ID` configured in Amplify until these routes are
replaced. `BLOCKFROST_IPFS_PROJECT_ID` continues to handle mint uploads; Dolos
does not provide IPFS pinning. The manually run Preprod deployment/acceptance
scripts and the deferred `infra/offchain` indexer still use hosted Blockfrost.

Before relying on a deployed change, check `/api/blockfrost/network`, connect a
Preprod wallet, inspect the registry and Marketplace listings, and complete a
test transaction. This verifies Dolos reads and submission plus the remaining
Blockfrost evaluation call. The current migration does not remove the hosted
Blockfrost dependency.
