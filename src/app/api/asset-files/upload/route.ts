import { createHash } from "node:crypto";
import { chain, networkId } from "@/lib/cardano-network";
import { detectMediaType, hasAllowedUploadFields, ipfsGatewayPath, ipfsUriFromSha256, isUploadKind, MAX_FILE_BYTES, sha256ToIpfsCid, uploadAuthorizationPayload, uploadDefaults, uploadLengthError, uploadOriginIsAllowed } from "@/lib/asset-upload";
import { writeLocalAsset } from "@/lib/local-asset-store";
import { isRwaManifestDocument } from "@/lib/rwa-metadata";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const defaults = uploadDefaults(chain, process.env.AWS_BRANCH);
  const allowedOrigin = process.env.ASSET_FILES_ALLOWED_ORIGIN || defaults?.origin;
  if (process.env.NODE_ENV === "production" && !allowedOrigin) return Response.json({ error: "Public upload origin is not configured." }, { status: 503 });

  const origin = request.headers.get("origin");
  if (!origin || !uploadOriginIsAllowed(origin, request.url, process.env.NODE_ENV === "production", allowedOrigin)) return Response.json({ error: "Invalid upload origin." }, { status: 403 });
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
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mediaType = detectMediaType(kind, bytes, isRwaManifestDocument);
  if (!mediaType) {
    const expected = kind === "image" ? "a valid PNG, JPEG, or WebP image" : kind === "proof" ? "a valid PDF document" : "a valid cswap.rwa-manifest/v2 JSON document";
    return Response.json({ error: `Provide ${expected}.` }, { status: 415 });
  }
  if (kind === "metadata") {
    const manifest = JSON.parse(new TextDecoder().decode(bytes)) as { documents: { image: { uri: string; mediaType: "image/png" | "image/jpeg" | "image/webp"; sha256: string }; authenticityProof: { uri: string; mediaType: "application/pdf"; sha256: string } } };
    const { image, authenticityProof } = manifest.documents;
    if (image.uri !== ipfsUriFromSha256(image.sha256) ||
        authenticityProof.uri !== ipfsUriFromSha256(authenticityProof.sha256)) {
      return Response.json({ error: "Manifest evidence must use this server's ipfs:// CIDs with matching hashes." }, { status: 415 });
    }
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const payload = uploadAuthorizationPayload(chain, origin, address, kind, sha256, expires);
  const { verifyWalletUpload } = await import("@/lib/asset-upload-auth");
  const authorized = verifyWalletUpload({ address, networkId, payload, signature, key });
  if (!authorized) return Response.json({ error: "Wallet upload signature is invalid." }, { status: 401 });

  const cid = sha256ToIpfsCid(sha256);
  try {
    await writeLocalAsset(cid, bytes, { contentType: mediaType });
  } catch (error) {
    console.error("Asset storage write failed:", error instanceof Error ? error.name : "unknown");
    return Response.json({ error: "Unable to store the public asset file. Retry shortly." }, { status: 502 });
  }
  return Response.json({ uri: `ipfs://${cid}`, cid, gatewayUrl: ipfsGatewayPath(cid), mediaType, sha256 }, { headers: { "Cache-Control": "no-store" } });
}
