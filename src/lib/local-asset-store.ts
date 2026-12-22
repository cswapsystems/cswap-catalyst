import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { isIpfsCid } from "./asset-upload.ts";

export type S3AssetClient = Pick<S3Client, "send">;

export type AssetStoreOptions = {
  storeDir?: string;
  bucket?: string;
  region?: string;
  contentType?: string;
  s3Client?: S3AssetClient;
};

let cachedS3Client: { region: string; client: S3Client } | null = null;

export function resolveAssetS3Config(options?: Pick<AssetStoreOptions, "bucket" | "region">): { bucket: string; region: string } | null {
  const bucket = (options?.bucket ?? process.env.ASSET_FILES_BUCKET)?.trim();
  if (!bucket) return null;
  const region = (options?.region ?? process.env.ASSET_FILES_REGION ?? process.env.AWS_REGION)?.trim() || "us-west-1";
  return { bucket, region };
}

export function s3AssetKey(cid: string): string {
  if (!isIpfsCid(cid)) throw new Error("Invalid IPFS content identifier.");
  return `assets/${cid}`;
}

function getS3Client(region: string, injected?: S3AssetClient): S3AssetClient {
  if (injected) return injected;
  if (!cachedS3Client || cachedS3Client.region !== region) {
    cachedS3Client = { region, client: new S3Client({ region }) };
  }
  return cachedS3Client.client;
}

function normalizeOptions(input?: string | AssetStoreOptions): AssetStoreOptions {
  return typeof input === "string" ? { storeDir: input } : (input ?? {});
}

export function resolveAssetStoreDir(override?: string): string {
  const configured = override?.trim() || process.env.ASSET_FILES_DIR?.trim();
  if (configured) return path.resolve(configured);
  if (process.env.AWS_LAMBDA_FUNCTION_NAME) return path.join(os.tmpdir(), "cswap-asset-files");
  return path.resolve(path.join(process.cwd(), ".data", "asset-files"));
}

export function localAssetPath(cid: string, storeDir?: string): string {
  if (!isIpfsCid(cid)) throw new Error("Invalid IPFS content identifier.");
  const dir = resolveAssetStoreDir(storeDir);
  const resolved = path.resolve(dir, cid);
  if (path.dirname(resolved) !== dir) throw new Error("Invalid asset storage path.");
  return resolved;
}

export async function writeLocalAsset(cid: string, bytes: Uint8Array, options?: string | AssetStoreOptions): Promise<string> {
  if (!isIpfsCid(cid)) throw new Error("Invalid IPFS content identifier.");
  const resolved = normalizeOptions(options);
  const s3 = resolved.storeDir ? null : resolveAssetS3Config(resolved);
  if (s3) {
    const key = s3AssetKey(cid);
    const client = getS3Client(s3.region, resolved.s3Client);
    const checksumSha256 = createHash("sha256").update(bytes).digest("base64");
    try {
      await client.send(
        new PutObjectCommand({
          Bucket: s3.bucket,
          Key: key,
          Body: bytes,
          ...(resolved.contentType ? { ContentType: resolved.contentType } : {}),
          CacheControl: "public, max-age=31536000, immutable",
          ChecksumSHA256: checksumSha256,
          IfNoneMatch: "*",
        }),
      );
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
      if (!(error instanceof Error && (error.name === "PreconditionFailed" || status === 412))) {
        throw error;
      }
    }
    return `s3://${s3.bucket}/${key}`;
  }

  const target = localAssetPath(cid, resolved.storeDir);
  const dir = path.dirname(target);
  await mkdir(dir, { recursive: true });
  try {
    await stat(target);
    return target;
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") throw error;
  }
  const temp = path.join(dir, `${cid}.${randomUUID()}.tmp`);
  try {
    await writeFile(temp, bytes, { flag: "wx" });
    await rename(temp, target);
    return target;
  } catch (error) {
    await unlink(temp).catch(() => undefined);
    // If another concurrent request committed the same content-addressed CID first, keep it.
    try {
      await stat(target);
      return target;
    } catch {
      throw error;
    }
  }
}

export async function readLocalAsset(cid: string, options?: string | AssetStoreOptions): Promise<Uint8Array | null> {
  if (!isIpfsCid(cid)) return null;
  const resolved = normalizeOptions(options);
  const s3 = resolved.storeDir ? null : resolveAssetS3Config(resolved);
  if (s3) {
    const key = s3AssetKey(cid);
    const client = getS3Client(s3.region, resolved.s3Client);
    try {
      const response = await client.send(new GetObjectCommand({ Bucket: s3.bucket, Key: key }));
      if (!response.Body) return null;
      return await response.Body.transformToByteArray();
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
      if ((error instanceof Error && error.name === "NoSuchKey") || status === 404) {
        return null;
      }
      throw error;
    }
  }

  const target = localAssetPath(cid, resolved.storeDir);
  try {
    const buffer = await readFile(target);
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return null;
    throw error;
  }
}
