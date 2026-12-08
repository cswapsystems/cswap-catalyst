import assert from "node:assert/strict";
import test from "node:test";
import { DeleteCommand, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { createWalletMemoryStore } from "../src/lib/wallet-memory-store.ts";
import { newWalletMemoryCookie, verifyWalletMemoryCookie, walletMemoryInput, walletMemoryPartition, WALLET_MEMORY_LIMIT } from "../src/lib/wallet-memory.ts";

const address = "addr_test1" + "q".repeat(90);

test("signed browser cookie rejects edits and partitions networks", () => {
  const secret = "a".repeat(40);
  const token = newWalletMemoryCookie(secret);
  const id = verifyWalletMemoryCookie(token, secret);
  assert.ok(id);
  assert.equal(verifyWalletMemoryCookie(token.slice(0, -1) + (token.endsWith("a") ? "b" : "a"), secret), null);
  assert.notEqual(walletMemoryPartition(id, "preprod"), walletMemoryPartition(id, "mainnet"));
});

test("wallet input accepts only bounded public addresses on the configured network", () => {
  assert.deepEqual(walletMemoryInput({ key: "lace", name: "Lace", address }, "preprod"), { key: "lace", name: "Lace", address });
  assert.equal(walletMemoryInput({ key: "lace", name: "Lace", address }, "mainnet"), null);
  assert.equal(walletMemoryInput({ key: "../lace", name: "Lace", address }, "preprod"), null);
  assert.equal(walletMemoryInput({ key: "lace", name: "Lace\nInjected", address }, "preprod"), null);
});

test("store lists, limits, updates and forgets this browser's wallets", async () => {
  const items = new Map();
  const client = { send: async (command) => {
    if (command instanceof QueryCommand) return { Items: [...items.values()].filter((item) => item.PK === command.input.ExpressionAttributeValues[":pk"]) };
    if (command instanceof PutCommand) { items.set(command.input.Item.SK, command.input.Item); return {}; }
    if (command instanceof DeleteCommand) { items.delete(command.input.Key.SK); return {}; }
    throw new Error("Unexpected DynamoDB command");
  } };
  const store = createWalletMemoryStore("test-table", client);
  const partition = "WALLET#preprod#browser";
  for (let index = 0; index < WALLET_MEMORY_LIMIT; index++) assert.ok(await store.remember(partition, { key: `wallet${index}`, name: `Wallet ${index}`, address }));
  assert.equal((await store.list(partition)).length, WALLET_MEMORY_LIMIT);
  assert.equal(await store.remember(partition, { key: "extra", name: "Extra", address }), null);
  assert.ok(await store.remember(partition, { key: "wallet0", name: "Wallet 0", address }));
  await store.forget(partition, "wallet0", address);
  assert.equal((await store.list(partition)).length, WALLET_MEMORY_LIMIT - 1);
});
