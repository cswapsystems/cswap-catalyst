import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { isIpfsCid } from "./asset-upload.ts";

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

export async function writeLocalAsset(cid: string, bytes: Uint8Array, storeDir?: string): Promise<string> {
  const target = localAssetPath(cid, storeDir);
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

export async function readLocalAsset(cid: string, storeDir?: string): Promise<Uint8Array | null> {
  if (!isIpfsCid(cid)) return null;
  const target = localAssetPath(cid, storeDir);
  try {
    const buffer = await readFile(target);
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return null;
    throw error;
  }
}
