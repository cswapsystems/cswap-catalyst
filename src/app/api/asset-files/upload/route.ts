import { createHash } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { detectMediaType, hasAllowedUploadFields, isUploadKind, MAX_FILE_BYTES, storageBaseUrl, storageObjectKey, uploadAuthorizationPayload, uploadLengthError, uploadOriginIsAllowed } from "@/lib/asset-upload";
import { isRwaManifestDocument } from "@/lib/rwa-metadata";

export const runtime = "nodejs";
const chain = "preprod" as const;
const hostedOrigin = "https://preprod.d1g3uigoyq3hsb.amplifyapp.com";

export async function POST(request: Request) {
  // Preprod's public storage identifiers are committed so the branch can use its
  // existing Amplify environment without replacing unrelated secret variables.
  const bucket = process.env.ASSET_FILES_BUCKET || "cswap-rwa-assets-preprod-515048575435";
  const region = process.env.ASSET_FILES_REGION || "us-west-1";
  let publicBase: string;
  try { publicBase = storageBaseUrl(process.env.ASSET_FILES_PUBLIC_BASE_URL || "https://d28l3jttcey18e.cloudfront.net"); }
  catch { return Response.json({ error: "Public asset storage is not configured." }, { status: 503 }); }
  if (!bucket || !region) return Response.json({ error: "Public asset storage is not configured." }, { status: 503 });

  const origin = request.headers.get("origin");
  if (!origin || !uploadOriginIsAllowed(origin, request.url, process.env.NODE_ENV === "production", hostedOrigin)) return Response.json({ error: "Invalid upload origin." }, { status: 403 });
  const lengthError = uploadLengthError(request.headers.get("content-length"));
  if (lengthError) return Response.json({ error: lengthError.error }, { status: lengthError.status });
  const form = await request.formData().catch(() => null);
  if (form && !hasAllowedUploadFields(form)) return Response.json({ error: "Upload exactly one file and its authorization." }, { status: 400 });
  const file = form?.get("file"), kind = form?.get("kind") ?? null;
  const address = form?.get("address"), expiresText = form?.get("expires");
  const signature = form?.get("signature"), key = form?.get("key");
  if (!(file instanceof File) || !isUploadKind(kind)) return Response.json({ error: "Provide an image, proof, or metadata file." }, { status: 400 });
  if (file.size === 0 || file.size > MAX_FILE_BYTES) return Response.json({ error: "Each file must be between 1 byte and 5 MB." }, { status: 413 });
  if (typeof address !== "string" || typeof expiresText !== "string" || typeof signature !== "string" || typeof key !== "string" ||
      !/^\d{13}$/.test(expiresText) || !/^[0-9a-f]{2,8192}$/.test(signature) || !/^[0-9a-f]{2,1024}$/.test(key)) {
    return Response.json({ error: "A wallet upload signature is required." }, { status: 401 });
  }
  const expires = Number(expiresText), now = Date.now();
  if (expires < now || expires > now + 5 * 60_000) return Response.json({ error: "Upload authorization has expired." }, { status: 401 });
  const { getAddressDetails, verifyData } = await import("@lucid-evolution/lucid");
  let details: ReturnType<typeof getAddressDetails>;
  try { details = getAddressDetails(address); }
  catch { return Response.json({ error: "Invalid wallet address." }, { status: 401 }); }
  if (details.networkId !== 0 || details.paymentCredential?.type !== "Key" || details.address.bech32 !== address) {
    return Response.json({ error: "A payment-key wallet on this network is required." }, { status: 401 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mediaType = detectMediaType(kind, bytes, isRwaManifestDocument);
  if (!mediaType) {
    const expected = kind === "image" ? "a valid PNG, JPEG, or WebP image" : kind === "proof" ? "a valid PDF document" : "a valid cswap.rwa-manifest/v2 JSON document";
    return Response.json({ error: `Provide ${expected}.` }, { status: 415 });
  }
  if (kind === "metadata") {
    const manifest = JSON.parse(new TextDecoder().decode(bytes)) as { documents: { image: { uri: string; mediaType: "image/png" | "image/jpeg" | "image/webp"; sha256: string }; authenticityProof: { uri: string; mediaType: "application/pdf"; sha256: string } } };
    const { image, authenticityProof } = manifest.documents;
    if (image.uri !== `${publicBase}/${storageObjectKey("image", image.sha256, image.mediaType)}` ||
        authenticityProof.uri !== `${publicBase}/${storageObjectKey("proof", authenticityProof.sha256, authenticityProof.mediaType)}`) {
      return Response.json({ error: "Manifest evidence must use this asset storage with matching hashes." }, { status: 415 });
    }
  }
  const digest = createHash("sha256").update(bytes).digest();
  const sha256 = digest.toString("hex");
  const payload = uploadAuthorizationPayload(chain, origin, address, kind, sha256, expires);
  let authorized = false;
  try { authorized = verifyData(details.address.hex, details.paymentCredential.hash, payload, { signature, key }); }
  catch { /* Invalid COSE signature. */ }
  if (!authorized) return Response.json({ error: "Wallet upload signature is invalid." }, { status: 401 });

  const objectKey = storageObjectKey(kind, sha256, mediaType);
  try {
    await new S3Client({ region }).send(new PutObjectCommand({
      Bucket: bucket, Key: objectKey, Body: bytes, ContentType: mediaType,
      CacheControl: "public, max-age=31536000, immutable",
      ChecksumSHA256: digest.toString("base64"), IfNoneMatch: "*",
    }));
  } catch (error) {
    if (!(error instanceof Error && error.name === "PreconditionFailed" && (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 412)) {
      console.error("Asset storage upload failed:", error instanceof Error ? error.name : "unknown");
      return Response.json({ error: "Unable to store the public asset file. Retry shortly." }, { status: 502 });
    }
  }
  return Response.json({ uri: `${publicBase}/${objectKey}`, mediaType, sha256 }, { headers: { "Cache-Control": "no-store" } });
}
