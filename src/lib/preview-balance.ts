import { bech32 } from "bech32";
import { Decoder } from "cbor-x";
import { walletAssetName, type WalletAsset } from "./wallet-assets.ts";

function bytes(hex: string) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(hex)) throw Error("Invalid wallet data");
  return Uint8Array.from(hex.match(/../g)!, v => parseInt(v, 16));
}

function hex(data: Uint8Array) {
  if (!(data instanceof Uint8Array)) throw Error("Invalid asset");
  return Array.from(data, b => b.toString(16).padStart(2, "0")).join("");
}

function amount(n: unknown) {
  if (typeof n !== "bigint" && !(typeof n === "number" && Number.isSafeInteger(n))) throw Error("Invalid amount");
  const value = BigInt(n as number | bigint);
  if (value < BigInt(0)) throw Error("Negative balance");
  return value;
}

export function mainnetAddress(raw: string) {
  const data = bytes(raw);
  const type = data[0] >> 4;
  if ((data[0] & 15) !== 1 || type > 7 || (type < 4 ? data.length !== 57 : type < 6 ? data.length < 32 : data.length !== 29)) {
    throw Error("Invalid Mainnet payment address");
  }
  return bech32.encode("addr", bech32.toWords(data), 120);
}

export function decodeBalance(raw: string) {
  const value = new Decoder({ mapsAsObjects: false }).decode(bytes(raw));
  const assets: WalletAsset[] = [];
  if (!Array.isArray(value)) return { lovelace: amount(value), assets };
  if (value.length !== 2 || !(value[1] instanceof Map)) throw Error("Invalid balance");
  for (const [policy, names] of value[1]) {
    const policyId = hex(policy);
    if (policyId.length !== 56 || !(names instanceof Map)) throw Error("Invalid policy");
    for (const [nameBytes, quantity] of names) {
      const nameHex = hex(nameBytes);
      if (nameHex.length > 64) throw Error("Invalid name");
      assets.push({ policyId, nameHex, name: walletAssetName(nameHex), unit: policyId + nameHex, quantity: amount(quantity) });
    }
  }
  return { lovelace: amount(value[0]), assets: assets.sort((a,b) => a.name.localeCompare(b.name)) };
}
