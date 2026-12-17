import assert from "node:assert/strict";
import test from "node:test";
import { createBlockfrostClient } from "../runtime/blockfrost.mjs";

test("indexer uses the configured Demeter base and project_id header", async () => {
  const seen = [];
  const client = createBlockfrostClient({ network: "preprod", projectId: "test-key", baseUrl: "https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0/", fetchImpl: async (url, init) => {
    seen.push({ url, headers: init.headers });
    return Response.json({ slot: 42 });
  } });
  assert.deepEqual(await client.latestBlock(), { slot: 42 });
  assert.deepEqual(seen, [{ url: "https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0/blocks/latest", headers: { project_id: "test-key", accept: "application/json" } }]);
});

test("indexer rejects a URL that could expose the key", () => {
  for (const baseUrl of ["http://example.com/api/v0", "https://key@example.com/api/v0", "https://example.com/api/v0?key=secret"]) {
    assert.throws(() => createBlockfrostClient({ network: "preprod", projectId: "test-key", baseUrl }), /HTTPS|credentials/);
  }
});
