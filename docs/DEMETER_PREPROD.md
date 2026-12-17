# Preprod Demeter chain provider

The Preprod app sends its allowed Cardano chain calls through the same-origin
`/api/blockfrost` route. That server route forwards reads, transaction
submission, and transaction evaluation to the configured Demeter
Blockfrost-compatible port. The self-hosted Dolos upstream and
`DOLOS_MINIBF_URL` setting are no longer used.

Set server-only `BLOCKFROST_API_URL` to
`https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0` and
`BLOCKFROST_PROJECT_ID` to its matching Preprod port key. The key is sent in
the `project_id` header, never in the URL or browser. The Preprod key was
checked against `/genesis` (network magic `1`) and Lucid protocol and registry
reads before deployment. The Mainnet port has a separate key and network magic
`764824073`; the application Mainnet build and signing paths remain gated.

Demeter does not serve `/txs/{hash}/mints` directly (HTTP 400). For wallet
History, the proxy fetches `/txs/{hash}/cbor` from the **same Demeter port**
and derives the mint list locally. The asset browser reads on-chain metadata
from the transaction metadata route. Demeter's Blockfrost port also has no
IPFS routes. New mints use the separate wallet-authorized S3 asset-file route;
the IPFS gateway remains available to display previously minted assets.

The manually run Preprod deployment and acceptance scripts use the same
optional URL and key. The deferred `infra/offchain` indexer can use a
`baseUrl` field in its secret when resumed; this change does not deploy it.

After publishing, check `/api/blockfrost/network`, connect a Preprod wallet,
inspect the registry and Marketplace, and complete a small reviewed test
transaction. Keep submitted hashes: Demeter may not return a transaction from
its confirmed index until it reaches a block. A timeout alone is not reason to
build or sign a replacement.
