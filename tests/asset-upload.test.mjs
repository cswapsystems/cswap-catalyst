import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import * as lucid from "@lucid-evolution/lucid";
import { assetMediaUrl } from "../src/lib/asset-uri.ts";
import { verifyWalletUpload } from "../src/lib/asset-upload-auth.ts";
import {
  detectMediaType,
  hasAllowedUploadFields,
  ipfsGatewayPath,
  ipfsUriFromSha256,
  isIpfsCid,
  isIpfsUri,
  MAX_UPLOAD_BYTES,
  safeFilename,
  sha256ToIpfsCid,
  uploadAuthorizationPayload,
  uploadLengthError,
  uploadOriginIsAllowed,
} from "../src/lib/asset-upload.ts";
import { localAssetPath, readLocalAsset, writeLocalAsset } from "../src/lib/local-asset-store.ts";

test("hosted origin check survives a reverse proxy without trusting arbitrary origins", () => {
  const hosted = "https://preprod.example.com";
  const internalRequest = "http://127.0.0.1:3000/api/asset-files/upload";
  assert.equal(uploadOriginIsAllowed(hosted, internalRequest, true, hosted), true);
  assert.equal(uploadOriginIsAllowed("https://attacker.example", internalRequest, true, hosted), false);
  assert.equal(uploadOriginIsAllowed("http://127.0.0.1:3000", internalRequest, true, hosted), false);
  assert.equal(uploadOriginIsAllowed(null, internalRequest, true, hosted), false);
  assert.equal(uploadOriginIsAllowed("http://127.0.0.1:3000", internalRequest, false, hosted), true);
});

test("Content-Length is required and capped before parsing", () => {
  assert.equal(uploadLengthError(null)?.status, 411);
  assert.equal(uploadLengthError("abc")?.status, 411);
  assert.equal(uploadLengthError(String(MAX_UPLOAD_BYTES + 1))?.status, 413);
  assert.equal(uploadLengthError(String(MAX_UPLOAD_BYTES)), null);
});

test("form must hold only one file and its kind", () => {
  const form = new FormData();
  form.set("file", new Blob(["x"]), "a.png");
  form.set("kind", "image");
  assert.equal(hasAllowedUploadFields(form), true);
  form.append("file", new Blob(["y"]), "b.png");
  assert.equal(hasAllowedUploadFields(form), false);
  const extra = new FormData();
  extra.set("other", "1");
  assert.equal(hasAllowedUploadFields(extra), false);
  const signed = new FormData();
  for (const name of ["file", "kind", "address", "expires", "signature", "key"]) signed.set(name, name);
  assert.equal(hasAllowedUploadFields(signed), true);
  signed.append("key", "duplicate");
  assert.equal(hasAllowedUploadFields(signed), false);
});

test("content-addressed names use standards-compliant CIDv1 ipfs:// URIs", () => {
  const emptySha256 = createHash("sha256").update(new Uint8Array()).digest("hex");
  const emptyCid = sha256ToIpfsCid(emptySha256);
  assert.equal(emptyCid, "bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku");
  assert.equal(isIpfsCid(emptyCid), true);
  assert.equal(ipfsUriFromSha256(emptySha256), `ipfs://${emptyCid}`);
  assert.equal(isIpfsUri(`ipfs://${emptyCid}`), true);
  assert.equal(ipfsGatewayPath(emptyCid), `/api/ipfs/gateway/${emptyCid}`);
  assert.equal(assetMediaUrl(`ipfs://${emptyCid}`), `/api/ipfs/gateway/${emptyCid}`);

  assert.throws(() => sha256ToIpfsCid("../bad"));
  assert.throws(() => sha256ToIpfsCid("ABCD".repeat(16)));
  assert.throws(() => ipfsGatewayPath("../etc/passwd"));
  assert.equal(isIpfsUri("ipfs://not-a-valid-cid"), false);

  const hash = "ab".repeat(32);
  const payload = uploadAuthorizationPayload("preprod", "https://app.example.com", "addr_test1abc", "image", hash, 1234567890123);
  assert.equal(Buffer.from(payload, "hex").toString(), `cswap.asset-upload.v1\npreprod\nhttps://app.example.com\naddr_test1abc\nimage\n${hash}\n1234567890123`);
});

test("local asset store writes and reads by CID and blocks path traversal", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "cswap-asset-store-"));
  try {
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const cid = sha256ToIpfsCid(sha256);

    assert.equal(await readLocalAsset(cid, dir), null);
    const writtenPath = await writeLocalAsset(cid, bytes, dir);
    assert.equal(writtenPath, localAssetPath(cid, dir));
    assert.deepEqual(await readLocalAsset(cid, dir), bytes);
    assert.equal(await writeLocalAsset(cid, bytes, dir), writtenPath);
    assert.deepEqual(await readLocalAsset(cid, dir), bytes);

    assert.throws(() => localAssetPath("../escape", dir));
    assert.throws(() => localAssetPath("sub/path", dir));
    assert.equal(await readLocalAsset("../escape", dir), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("wallet upload signature is bound to file hash, network and expiry", async () => {
  const account = lucid.generateEmulatorAccount({ lovelace: 10_000_000n });
  const wallet = await lucid.Lucid(new lucid.Emulator([account]), "Preprod");
  wallet.selectWallet.fromSeed(account.seedPhrase);
  const address = await wallet.wallet().address();
  const details = lucid.getAddressDetails(address);
  const hash = "ab".repeat(32), expires = 1234567890123;
  const payload = uploadAuthorizationPayload("preprod", "https://app.example.com", address, "image", hash, expires);
  const signature = await wallet.wallet().signMessage(address, payload);
  const verify = candidate => lucid.verifyData(details.address.hex, details.paymentCredential.hash, candidate, signature);
  assert.equal(verify(payload), true);
  assert.equal(verify(uploadAuthorizationPayload("preprod", "https://app.example.com", address, "image", "cd".repeat(32), expires)), false);
  assert.equal(verify(uploadAuthorizationPayload("mainnet", "https://app.example.com", address, "image", hash, expires)), false);
  assert.equal(verify(uploadAuthorizationPayload("preprod", "https://app.example.com", address, "image", hash, expires + 1)), false);
  const input = { address, payload, ...signature };
  assert.equal(verifyWalletUpload(input), true);
  assert.equal(verifyWalletUpload({ ...input, payload: uploadAuthorizationPayload("preprod", "https://app.example.com", address, "image", "cd".repeat(32), expires) }), false);
  assert.equal(verifyWalletUpload({ ...input, address: "invalid" }), false);
});

test("asset views accept ipfs:// CIDv0/CIDv1 and HTTPS media", () => {
  assert.equal(assetMediaUrl(["https://assets.example.com/", "assets/image/photo.jpg"]), "https://assets.example.com/assets/image/photo.jpg");
  assert.equal(assetMediaUrl(`ipfs://${"Qm" + "a".repeat(44)}`), `/api/ipfs/gateway/${"Qm" + "a".repeat(44)}`);
  assert.equal(assetMediaUrl("ipfs://bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku"), "/api/ipfs/gateway/bafkreihdwdcefgh4dqkjv67uzcmw7ojee6xedzdetojuzjevtenxquvyku");
  assert.equal(assetMediaUrl("javascript:alert(1)"), null);
  assert.equal(assetMediaUrl("https://user:pass@example.com/file"), null);
});

test("magic bytes decide the media type", () => {
  const never = () => false;
  assert.equal(detectMediaType("image", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), never), "image/png");
  assert.equal(detectMediaType("image", new Uint8Array([0xff, 0xd8, 0xff]), never), "image/jpeg");
  assert.equal(detectMediaType("image", new TextEncoder().encode("RIFF0000WEBP"), never), "image/webp");
  assert.equal(detectMediaType("image", new TextEncoder().encode("<svg/>"), never), null);
  assert.equal(detectMediaType("proof", new TextEncoder().encode("%PDF-1.7"), never), "application/pdf");
  assert.equal(detectMediaType("proof", new TextEncoder().encode("<html>"), never), null);
  assert.equal(detectMediaType("metadata", new TextEncoder().encode("{}"), () => true), "application/json");
  assert.equal(detectMediaType("metadata", new TextEncoder().encode("{}"), never), null);
  assert.equal(detectMediaType("metadata", new TextEncoder().encode("not json"), () => true), null);
  assert.equal(safeFilename("../evil name.svg", "image/png"), "-evil-name.png");
});
