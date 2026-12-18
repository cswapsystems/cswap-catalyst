import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DeleteCommand, DynamoDBDocumentClient, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { WALLET_MEMORY_LIMIT, WALLET_MEMORY_TTL_SECONDS, type RememberedWallet, walletMemorySortKey } from "./wallet-memory.ts";

type WalletItem = RememberedWallet & { PK: string; SK: string; expiresAt: number };

export function createWalletMemoryStore(table: string, client = DynamoDBDocumentClient.from(new DynamoDBClient({}))) {
  async function list(partition: string): Promise<RememberedWallet[]> {
    const result = await client.send(new QueryCommand({ TableName: table, KeyConditionExpression: "PK = :pk", ExpressionAttributeValues: { ":pk": partition }, ConsistentRead: true }));
    const now = Math.floor(Date.now() / 1000);
    return (result.Items ?? []).filter((item): item is WalletItem => item.expiresAt > now && typeof item.key === "string" && typeof item.address === "string" && typeof item.name === "string" && typeof item.lastSeenAt === "string")
      .map(({ key, name, address, lastSeenAt }) => ({ key, name, address, lastSeenAt }))
      .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
  }
  return {
    list,
    async remember(partition: string, wallet: Omit<RememberedWallet, "lastSeenAt">) {
      const current = await list(partition);
      if (current.length >= WALLET_MEMORY_LIMIT && !current.some((item) => item.key === wallet.key && item.address === wallet.address)) return null;
      const lastSeenAt = new Date().toISOString();
      const item: WalletItem = { PK: partition, SK: walletMemorySortKey(wallet.key, wallet.address), ...wallet, lastSeenAt, expiresAt: Math.floor(Date.now() / 1000) + WALLET_MEMORY_TTL_SECONDS };
      await client.send(new PutCommand({ TableName: table, Item: item }));
      return { ...wallet, lastSeenAt };
    },
    async forget(partition: string, key: string, address: string) {
      await client.send(new DeleteCommand({ TableName: table, Key: { PK: partition, SK: walletMemorySortKey(key, address) } }));
    },
  };
}
