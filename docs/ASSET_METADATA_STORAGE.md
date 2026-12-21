# Public RWA metadata and evidence

New assets use the pattern described in the [Solana token metadata guide](https://solana.com/developers/docs/tokens/metaplex): concise token metadata contains an HTTPS URI for a larger public JSON record. Cardano expresses that pointer in CIP-25 mint metadata under `rwaManifest`. The `rwaManifestSha256` field commits to the exact JSON bytes. The on-chain record also includes the image URI, category, description and public evidence links. Solana's [securities guide](https://solana.com/developers/docs/tokenization/securities) separates token reference data from the legal ownership register. For this release, the issuer's off-chain register is the legal record; a token and its public metadata are references to the issuer-declared asset. Registry approval is a separate issuer action.

## Public and private records

The public `cswap.rwa-manifest/v2` JSON includes asset and issuer descriptions, valuation context, an `ownership` declaration, and HTTPS image and authenticity-proof URLs with SHA-256 hashes. The mint transaction records the manifest URL and hash. The JSON, image and redacted proof are accessible to anyone. KYC, holder identity, confidential contracts and the issuer's ownership register belong in a separate access-controlled system and are never uploaded through this mint form.

The server stores each public file at `assets/<kind>/<sha256>.<extension>` in S3. The upload uses a checksum, a conditional create, and an immutable cache header. In Preprod, S3 Block Public Access is enabled; CloudFront origin access control reads only the `assets/*` prefix. The Amplify compute role has only `s3:PutObject` for that prefix. The bucket is versioned; Object Lock retention is **not** configured. A digest-named URL commits to content identity, but S3 versioning alone does not prevent an administrator from deleting or replacing the current object. Mainnet needs separate bucket, CDN, role and edge settings.

Uploads require a CIP-8 signature from the connected payment-key wallet. The signed payload binds the network, app origin, wallet address, file kind, SHA-256 digest and a five-minute expiry. The server checks the public Origin against the configured host, verifies the payment-key address and COSE signature with the CML and `sign_data` libraries, and checks file type and size before writing. An identical retry points to the same object. Any valid payment-key wallet can upload; this authorization is **not** issuer approval, document review, or a storage quota. The endpoint requires a Content-Length, caps a file at 5 MB, and accepts one of PNG/JPEG/WebP, PDF, or a valid v2 JSON manifest. For a manifest, its image and proof URLs must match the configured CDN and digest-derived keys. The server does not independently fetch those evidence objects or verify their contents at manifest upload time.

## Deployment status and configuration

| Environment | Public file service | Upload origin and edge guard | Status |
| --- | --- | --- | --- |
| Preprod | Private versioned bucket `cswap-rwa-assets-preprod-515048575435` in `us-west-1`; CloudFront `https://d28l3jttcey18e.cloudfront.net` | The `preprod` branch accepts only `https://preprod.d1g3uigoyq3hsb.amplifyapp.com`; AWS WAF limits upload POSTs to 30 per IP in five minutes | Deployed; Amplify job 32 at `edd837b` succeeded. Signed synthetic PNG upload and CDN read returned 200 with a matching SHA-256 digest. |
| Mainnet | Separate bucket, CDN and scoped runtime role are required | Set `ASSET_FILES_ALLOWED_ORIGIN` to the exact public Mainnet app origin and provision an edge rule | Not provisioned. The upload route returns 503 until storage and origin settings exist. |

Preprod's public bucket, region and CDN identifiers are committed as fallback values **only on the `preprod` branch**, so the existing Amplify environment variables were preserved. Explicit `ASSET_FILES_*` values can override them. The scoped compute role is attached to that branch. The WAF template is `infra/asset-metadata/preprod-waf.yaml`. The WAF stack is `cswap-preprod-upload-waf` in `us-east-1` and protects the whole Amplify app with a rule scoped to this POST path. WAF attachment has a recurring cost. The Mainnet branch has no such fallback and requires `ASSET_FILES_BUCKET`, `ASSET_FILES_REGION`, `ASSET_FILES_PUBLIC_BASE_URL`, and `ASSET_FILES_ALLOWED_ORIGIN` in its hosted environment, plus the separate role and edge policy. The allowed origin must match the browser's public origin exactly, without a trailing slash; Amplify's internal request URL is not used as the production trust anchor.

## Provisioning a new network

The storage template is in `infra/asset-metadata/template.yaml`. Deploy Mainnet only after the account, region, public app origin and retention policy are reviewed. Choose a globally unique Mainnet bucket name:

```sh
aws cloudformation deploy --profile YOUR_MAINNET_PROFILE --region YOUR_MAINNET_REGION \
  --stack-name cswap-asset-metadata-mainnet \
  --template-file infra/asset-metadata/template.yaml \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides Environment=mainnet BucketName=YOUR_UNIQUE_MAINNET_BUCKET
aws cloudformation describe-stacks --profile YOUR_MAINNET_PROFILE --region YOUR_MAINNET_REGION \
  --stack-name cswap-asset-metadata-mainnet --query 'Stacks[0].Outputs'
```

Attach only that stack's `ComputeRoleArn` to the Mainnet Amplify branch, and configure its branch variables and rate limit before enabling uploads. Do not reuse Preprod's bucket or URL. CloudFormation retains the S3 bucket on stack deletion, so removing the stack does not delete published evidence.

## Mint and read sequence

1. The minter confirms that all entered fields and both files may be public. The wallet authorizes upload of the image and redacted proof PDF.
2. The client builds the v2 manifest with their HTTPS URIs and hashes. The wallet authorizes the manifest upload.
3. The one-shot Cardano mint records the manifest URI and its SHA-256 digest in CIP-25 metadata. The user signs the transaction separately.
4. Asset views use HTTPS links for new assets and retain the read-only IPFS gateway for previously minted assets. Existing CIP-25 records are not rewritten.

File uploads happen before transaction submission. If signing is cancelled, the public files may remain in S3 without an NFT. Store by digest so a retry reuses those exact objects. If an issuer changes a record, publish a new document with a new digest and preserve the old document; the original CIP-25 pointer stays fixed. Legal register changes happen in the issuer's controlled system and are outside this public metadata upload flow.

The Preprod API was checked with a generated payment-key account: an unsigned request returned 401; a signed PNG upload returned 200; CloudFront returned the same bytes and SHA-256 digest. Unit tests cover signature binding to network, hash and expiry, address/network rejection, media validation and origin matching. A complete real-browser mint still needs acceptance with supported CIP-30 wallets, including image, redacted PDF, manifest, transaction signing, chain confirmation and displayed links. Test changed files after signing, expired authorization, oversized files, malformed manifests and wallet account switching before treating the full workflow as accepted. A wallet without `signData` cannot use this mint upload flow.

## Verified Mainnet infrastructure (2026-12-19)

Stack `cswap-asset-metadata-mainnet` in us-west-1 completed. Amplify app `d1g3uigoyq3hsb`, branch `mainnet`, uses compute role `cswap-asset-upload-mainnet-us-west-1` with PutObject under `assets/*`. Automatic builds remain disabled. The read-only Mainnet preview excludes the upload route. This storage configuration is reserved for a future release.

```text
ASSET_FILES_BUCKET=cswap-rwa-assets-mainnet-515048575435
ASSET_FILES_REGION=us-west-1
ASSET_FILES_PUBLIC_BASE_URL=https://d10uvxr85iwg2l.cloudfront.net
ASSET_FILES_ALLOWED_ORIGIN=https://mainnet.d1g3uigoyq3hsb.amplifyapp.com
```
