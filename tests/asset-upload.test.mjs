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
  uploadDefaults,
  uploadLengthError,
  uploadOriginIsAllowed,
} from "../src/lib/asset-upload.ts";
import { localAssetPath, readLocalAsset, s3AssetKey, writeLocalAsset } from "../src/lib/local-asset-store.ts";

test("only hosted Preprod receives the Preprod origin default", () => {
  const defaults = uploadDefaults("preprod", "preprod");
  assert.equal(defaults.origin, "https://preprod.d1g3uigoyq3hsb.amplifyapp.com");
  assert.equal(uploadDefaults("mainnet", "preprod"), undefined);
  assert.equal(uploadDefaults("mainnet", "mainnet"), undefined);
  assert.equal(uploadDefaults("preprod", "main"), undefined);
  assert.equal(uploadDefaults("preprod"), undefined);
});

test("hosted uploads require the configured public origin behind a reverse proxy", () => {
  const internalUrl = "http://127.0.0.1:3000/api/asset-files/upload";
  assert.equal(uploadOriginIsAllowed(null, internalUrl, true, "https://app.example.com"), false);
  assert.equal(uploadOriginIsAllowed("https://app.example.com", internalUrl, true, "https://app.example.com"), true);
  assert.equal(
    uploadOriginIsAllowed("https://catalyst.cswap.fi", internalUrl, true, "https://catalyst.cswap.fi, https://mainnet.d1g3uigoyq3hsb.amplifyapp.com"),
    true,
  );
  assert.equal(
    uploadOriginIsAllowed("https://mainnet.d1g3uigoyq3hsb.amplifyapp.com", internalUrl, true, "https://catalyst.cswap.fi, https://mainnet.d1g3uigoyq3hsb.amplifyapp.com"),
    true,
  );
  assert.equal(uploadOriginIsAllowed("https://attacker.example", internalUrl, true, "https://app.example.com"), false);
  assert.equal(uploadOriginIsAllowed("http://127.0.0.1:3000", internalUrl, true, undefined), false);
  assert.equal(uploadOriginIsAllowed("http://127.0.0.1:3000", internalUrl, false, undefined), true);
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
  // Official IPFS CIDv1 raw sha2-256 test vector for empty bytes.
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

    // Content-addressed writes are idempotent.
    assert.equal(await writeLocalAsset(cid, bytes, dir), writtenPath);
    assert.deepEqual(await readLocalAsset(cid, dir), bytes);

    // Invalid CIDs and traversal attempts are rejected.
    assert.throws(() => localAssetPath("../escape", dir));
    assert.throws(() => localAssetPath("sub/path", dir));
    assert.equal(await readLocalAsset("../escape", dir), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("S3 asset store writes idempotently and reads by CID under assets/<cid>", async () => {
  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 4, 5, 6]);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const cid = sha256ToIpfsCid(sha256);
  const objects = new Map();
  const seenCommands = [];
  const fakeS3 = {
    async send(command) {
      seenCommands.push(command.constructor.name);
      const { Bucket, Key } = command.input;
      if (command.constructor.name === "PutObjectCommand") {
        assert.equal(Bucket, "cswap-test-bucket");
        assert.equal(Key, s3AssetKey(cid));
        assert.equal(command.input.IfNoneMatch, "*");
        assert.equal(command.input.ContentType, "image/png");
        assert.equal(command.input.ChecksumSHA256, createHash("sha256").update(bytes).digest("base64"));
        if (objects.has(Key)) {
          const err = new Error("Precondition failed");
          err.name = "PreconditionFailed";
          err.$metadata = { httpStatusCode: 412 };
          throw err;
        }
        objects.set(Key, command.input.Body);
        return {};
      }
      if (command.constructor.name === "GetObjectCommand") {
        if (!objects.has(Key)) {
          const err = new Error("Not found");
          err.name = "NoSuchKey";
          err.$metadata = { httpStatusCode: 404 };
          throw err;
        }
        const stored = objects.get(Key);
        return { Body: { transformToByteArray: async () => stored } };
      }
      throw new Error(`Unexpected command: ${command.constructor.name}`);
    },
  };
  const opts = { bucket: "cswap-test-bucket", region: "us-west-1", contentType: "image/png", s3Client: fakeS3 };

  assert.equal(await readLocalAsset(cid, opts), null);
  assert.equal(await writeLocalAsset(cid, bytes, opts), `s3://cswap-test-bucket/assets/${cid}`);
  assert.deepEqual(await readLocalAsset(cid, opts), bytes);
  // Duplicate write receives 412 PreconditionFailed and succeeds idempotently.
  assert.equal(await writeLocalAsset(cid, bytes, opts), `s3://cswap-test-bucket/assets/${cid}`);
  assert.throws(() => s3AssetKey("../escape"));
  await assert.rejects(() => writeLocalAsset("../escape", bytes, opts));
  assert.equal(await readLocalAsset("../escape", opts), null);
  assert.deepEqual(seenCommands, ["GetObjectCommand", "PutObjectCommand", "GetObjectCommand", "PutObjectCommand"]);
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
  const input = { address, networkId: 0, payload, ...signature };
  assert.equal(verifyWalletUpload(input), true);
  assert.equal(verifyWalletUpload({ ...input, address: "invalid" }), false);
  assert.equal(verifyWalletUpload({ ...input, networkId: 1 }), false);
  assert.equal(verifyWalletUpload({ ...input, payload: uploadAuthorizationPayload("preprod", "https://app.example.com", address, "image", "cd".repeat(32), expires) }), false);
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
