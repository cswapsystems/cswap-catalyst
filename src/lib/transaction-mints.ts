import * as CML from "@anastasia-labs/cardano-multiplatform-lib-nodejs";

export type MintRecord = { asset: string; quantity: string };

// A confirmed transaction's mint field records the exact signed amounts.
// Input/output balance differences are not an equivalent source for burns.
export function transactionMintsFromCbor(cbor: unknown): MintRecord[] {
  if (typeof cbor !== "string" || cbor.length > 65_536 || !/^(?:[0-9a-f]{2})+$/i.test(cbor)) {
    throw new Error("Invalid transaction CBOR from the chain provider.");
  }
  const transaction = CML.Transaction.from_cbor_hex(cbor);
  if (!transaction.is_valid()) return [];
  const mint = transaction.body().mint();
  if (!mint) return [];
  const records: MintRecord[] = [];
  const policies = mint.keys();
  for (let i = 0; i < policies.len(); i++) {
    const policy = policies.get(i);
    const assets = mint.get_assets(policy);
    if (!assets) continue;
    const names = assets.keys();
    for (let j = 0; j < names.len(); j++) {
      const name = names.get(j);
      const quantity = assets.get(name);
      if (quantity !== undefined) records.push({ asset: policy.to_hex() + name.to_hex(), quantity: quantity.toString() });
    }
  }
  // Put burns first so a Combine action displays the consumed fraction token.
  return records.sort((a, b) => Number(b.quantity.startsWith("-")) - Number(a.quantity.startsWith("-")) || a.asset.localeCompare(b.asset));
}
