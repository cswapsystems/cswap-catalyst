# Public RWA metadata and evidence

New assets store their public image, proof-of-authenticity PDF, and `cswap.rwa-manifest/v2` JSON directly on the Next.js server's local filesystem using standards-compliant **IPFS CIDv1 (`raw` codec + `sha2-256`, base32lower `bafkrei...`)** naming. Cardano CIP-25 mint metadata records the `ipfs://<cid>` URI and `rwaManifestSha256` digest without requiring an external S3 bucket or paid IPFS pinning service.

## How local CIDv1 storage works

1. **Upload (`/api/asset-files/upload`)**:
   - Uploads require a CIP-8 signature from the connected payment-key wallet binding the network, public app origin, wallet address, file kind (`image`, `proof`, or `metadata`), SHA-256 digest, and a five-minute expiry.
   - The server enforces `Content-Length`, a 5 MB per-file limit, allowed fields, and magic-byte validation (`PNG`/`JPEG`/`WebP`, `PDF`, or `cswap.rwa-manifest/v2` JSON whose `documents.image.uri` and `documents.authenticityProof.uri` match the derived `ipfs://bafkrei...` CIDs for their SHA-256 hashes).
   - Bytes are written atomically to `<ASSET_FILES_DIR>/<cid>` (default: `.data/asset-files/<cid>`). Content-addressed writes are idempotent.
2. **Serving (`/api/ipfs/gateway/[cid]`)**:
   - Asset views resolve `ipfs://<cid>` to `/api/ipfs/gateway/<cid>`.
   - The gateway checks the local `<ASSET_FILES_DIR>/<cid>` store first, sniffs the content type from the bytes, and serves images, PDFs, and JSON inline with `Content-Security-Policy: default-src 'none'; sandbox`, `X-Content-Type-Options: nosniff`, and `Cache-Control: public, max-age=31536000, immutable`.
   - If a CID is not found locally (for example, legacy Preprod NFTs previously pinned on IPFS), the gateway falls back to public IPFS gateways (`gateway.pinata.cloud`, `ipfs.io`, `dweb.link`). Existing `https://` asset URIs also remain readable.

## Deployment & persistence notes

- **Persistent volume required**: Local filesystem storage requires a persistent host disk or mounted container volume (for example, a VPS, EC2 instance, or Docker host with `ASSET_FILES_DIR=/var/lib/cswap/asset-files`). Serverless / ephemeral hosting such as AWS Amplify `WEB_COMPUTE` does **not** persist local disk writes across cold starts, scaling, or deployments.
- **External wallet & explorer visibility**: Because files are hosted locally on this Next.js server using `ipfs://` naming without pinning to the public IPFS network, they render inside this application via `/api/ipfs/gateway/[cid]` but will not resolve in external Cardano wallets or explorers unless you also pin the files to IPFS. Because every filename is a genuine CIDv1 (`raw`, `sha2-256`), pinning the directory later produces identical `ipfs://<cid>` identifiers with zero metadata migration.
- **Production origin validation**: Set `ASSET_FILES_ALLOWED_ORIGIN` to the exact public application origin (e.g. `https://app.example.com`, no trailing slash) in production.

## Configuration

```dotenv
ASSET_FILES_DIR=/var/lib/cswap/asset-files
ASSET_FILES_ALLOWED_ORIGIN=https://app.example.com
```
