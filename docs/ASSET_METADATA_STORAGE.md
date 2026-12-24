# Public RWA metadata and evidence

New assets store their public image, proof-of-authenticity PDF, and `cswap.rwa-manifest/v2` JSON using standards-compliant **IPFS CIDv1 (`raw` codec + `sha2-256`, base32lower `bafkrei...`)** naming — backed by private **Amazon S3 (`ASSET_FILES_BUCKET`, `assets/<cid>`)** on AWS Amplify / Lambda, or local filesystem (`ASSET_FILES_DIR`) when self-hosted. Cardano CIP-25 mint metadata records the `ipfs://<cid>` URI and `rwaManifestSha256` digest without requiring a paid third-party IPFS pinning service.

## How CIDv1 storage works

1. **Upload (`/api/asset-files/upload`)**:
   - Uploads require a CIP-8 signature from the connected payment-key wallet binding the network, public app origin, wallet address, file kind (`image`, `proof`, or `metadata`), SHA-256 digest, and a short-lived expiry.
   - The server enforces `Content-Length`, a 5 MB per-file limit, allowed fields, and magic-byte validation (`PNG`/`JPEG`/`WebP`, `PDF`, or `cswap.rwa-manifest/v2` JSON whose `documents.image.uri` and `documents.authenticityProof.uri` match the derived `ipfs://bafkrei...` CIDs for their SHA-256 hashes).
   - Bytes are written idempotently to S3 (`s3://<ASSET_FILES_BUCKET>/assets/<cid>` with `IfNoneMatch: "*"` and `ChecksumSHA256`) when `ASSET_FILES_BUCKET` is configured, or atomically to `<ASSET_FILES_DIR>/<cid>` (default: `.data/asset-files/<cid>`) otherwise.
2. **Serving (`/api/ipfs/gateway/[cid]`)**:
   - Asset views resolve `ipfs://<cid>` to `/api/ipfs/gateway/<cid>`.
   - The gateway checks the configured S3/local store first, sniffs the content type from the bytes, and serves images, PDFs, and JSON inline with `Content-Security-Policy: default-src 'none'; sandbox`, `X-Content-Type-Options: nosniff`, and `Cache-Control: public, max-age=31536000, immutable`.
   - If a CID is not found in the app store (for example, legacy NFTs previously pinned on IPFS), the gateway falls back to public IPFS gateways (`gateway.pinata.cloud`, `ipfs.io`, `dweb.link`). Existing `https://` asset URIs also remain readable.

## Deployment & persistence notes

- **AWS Amplify / Lambda (recommended S3 mode):** Set `ASSET_FILES_BUCKET` (and `ASSET_FILES_REGION` or `AWS_REGION`) and attach an Amplify Compute Role with `s3:PutObject` and `s3:GetObject` on `arn:aws:s3:::<bucket>/assets/*` (see `infra/asset-metadata/template.yaml`). Uploads write content-addressed `assets/<cid>` objects with `IfNoneMatch: "*"` and `ChecksumSHA256`, and `/api/ipfs/gateway/[cid]` serves them directly from S3 with zero cold-start data loss.
- **Self-hosted persistent volume (local mode):** Leave `ASSET_FILES_BUCKET` unset and mount a persistent host disk or container volume at `ASSET_FILES_DIR` (for example `/var/lib/cswap/asset-files`). Serverless / ephemeral hosting without `ASSET_FILES_BUCKET` writes to `/tmp`, which does **not** persist across cold starts, scaling, or deployments.
- **External wallet & explorer visibility**: Because files are stored using genuine CIDv1 (`raw`, `sha2-256`) naming, they render inside this application via `/api/ipfs/gateway/[cid]` and can later be pinned to public IPFS to produce identical `ipfs://<cid>` identifiers with zero metadata migration.
- **Production origin validation**: Set `ASSET_FILES_ALLOWED_ORIGIN` to the exact public application origin (e.g. `https://mainnet.d1g3uigoyq3hsb.amplifyapp.com`, no trailing slash) in production.

## Configuration

```dotenv
# S3 mode (AWS Amplify / Lambda)
ASSET_FILES_BUCKET=<your-private-s3-bucket>
ASSET_FILES_REGION=us-west-1
ASSET_FILES_ALLOWED_ORIGIN=https://catalyst.cswap.fi

# Local disk mode (leave ASSET_FILES_BUCKET unset)
ASSET_FILES_DIR=/var/lib/cswap/asset-files
```
