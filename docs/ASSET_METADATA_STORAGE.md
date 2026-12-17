# Public RWA metadata and evidence

New assets use the pattern described in the [Solana token metadata guide](https://solana.com/developers/docs/tokens/metaplex): concise token metadata contains an HTTPS URI for a larger public JSON record. Cardano expresses that pointer in CIP-25 mint metadata under `rwaManifest`. The `rwaManifestSha256` field commits to the exact JSON bytes. The on-chain record also includes the image URI, category, description and public evidence links. Solana's [securities guide](https://solana.com/developers/docs/tokenization/securities) separates token reference data from the legal ownership register. For this release, the issuer's off-chain register is the legal record; a token and its public metadata are references to the issuer-declared asset. Registry approval is a separate issuer action.

## Public and private records

The public `cswap.rwa-manifest/v2` JSON includes asset and issuer descriptions, valuation context, an `ownership` declaration, and HTTPS image and authenticity-proof URLs with SHA-256 hashes. The mint transaction records the manifest URL and hash. The JSON, image and redacted proof are accessible to anyone. KYC, holder identity, confidential contracts and the issuer's ownership register belong in a separate access-controlled system and are never uploaded through this mint form.

The server stores each public file at `assets/<kind>/<sha256>.<extension>` in S3. The upload uses a checksum, a conditional create, and an immutable cache header. A private S3 bucket can serve those objects through CloudFront origin access control. Give the application runtime role only `s3:PutObject` on that bucket's `assets/*` prefix. Give CloudFront read access through its origin access control; keep S3 Block Public Access enabled. Enable bucket versioning and consider Object Lock retention appropriate to the issuer's record policy. Use separate bucket and CloudFront settings for Preprod and Mainnet. The deployment variables are `ASSET_FILES_BUCKET`, `ASSET_FILES_REGION`, and `ASSET_FILES_PUBLIC_BASE_URL`.

Uploads require a CIP-8 signature from the connected payment-key wallet. The signed payload binds the network, app origin, wallet address, file kind, SHA-256 digest and a five-minute expiry. The server verifies that signature and the file type and size before writing. A repeated upload of the same bytes points to the same object. Hosting must also enforce an upload rate and size policy at its edge; a wallet signature alone does not prevent an attacker from creating many wallets. Do not enable the upload variables until the bucket, CloudFront access and edge limits are reviewed.

## Provisioning a network

The reviewed stack is in `infra/asset-metadata/template.yaml`. Deploy it separately in each AWS account with a unique bucket name and the matching `Environment` parameter. For example, after choosing a globally unique bucket name:

```sh
aws cloudformation deploy --profile cswap-catalyst --region us-west-1 \
  --stack-name cswap-asset-metadata-preprod \
  --template-file infra/asset-metadata/template.yaml \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides Environment=preprod BucketName=YOUR_UNIQUE_PREPROD_BUCKET
aws cloudformation describe-stacks --profile cswap-catalyst --region us-west-1 \
  --stack-name cswap-asset-metadata-preprod --query 'Stacks[0].Outputs'
```

Attach `ComputeRoleArn` to the Preprod Amplify branch as its SSR compute role. The Preprod WAF template at `infra/asset-metadata/preprod-waf.yaml` limits POST requests to `/api/asset-files/upload` to 30 per IP in five minutes. Deploy it in `us-east-1` with the Preprod Amplify app ARN before enabling uploads. WAF attachment adds a recurring charge. Then redeploy the branch and run the browser checks below. Mainnet needs its own stack, role, environment values, edge limits, and review; do not reuse the Preprod bucket or URL. The stack retains the S3 bucket on deletion, so removing the stack does not delete published evidence.

Preprod uses the committed public identifiers for stack `cswap-asset-metadata-preprod` in the `cswap-catalyst` AWS account: bucket `cswap-rwa-assets-preprod-515048575435`, region `us-west-1`, and CDN `https://d28l3jttcey18e.cloudfront.net`. The branch's existing environment variables are preserved; explicit `ASSET_FILES_*` variables override these defaults for local or future deployments. The upload IAM role is attached separately. The Preprod WAF stack is `cswap-preprod-upload-waf` in `us-east-1`.

## Mint and read sequence

1. The minter confirms that all entered fields and both files may be public. The wallet authorizes upload of the image and redacted proof PDF.
2. The client builds the v2 manifest with their HTTPS URIs and hashes. The wallet authorizes the manifest upload.
3. The one-shot Cardano mint records the manifest URI and its SHA-256 digest in CIP-25 metadata. The user signs the transaction separately.
4. Asset views use HTTPS links for new assets and retain the read-only IPFS gateway for previously minted assets. Existing CIP-25 records are not rewritten.

File uploads happen before transaction submission. If signing is cancelled, the public files may remain in S3 without an NFT. Store by digest so a retry reuses those exact objects. If an issuer changes a record, publish a new document with a new digest and preserve the old document; the original CIP-25 pointer stays fixed. Legal register changes happen in the issuer's controlled system and are outside this public metadata upload flow.

Before enabling mint uploads, test an authorized and rejected signature, wrong-network wallet, changed file after signing, expired authorization, oversized file, malformed manifest, CDN read, and digest verification in a real browser. Test supported CIP-30 wallets' `signData` behavior; a wallet that lacks it cannot use this mint upload flow.
