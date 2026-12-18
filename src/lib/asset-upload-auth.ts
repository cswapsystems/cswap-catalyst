import { Address } from "@anastasia-labs/cardano-multiplatform-lib-nodejs";
import { verifyData } from "@lucid-evolution/sign_data";

export function verifyWalletUpload(input: {
  address: string;
  networkId: number;
  payload: string;
  signature: string;
  key: string;
}): boolean {
  try {
    const address = Address.from_bech32(input.address);
    const paymentKeyHash = address.payment_cred()?.as_pub_key()?.to_hex();
    if (address.network_id() !== input.networkId || address.to_bech32() !== input.address || !paymentKeyHash) return false;
    return verifyData(address.to_hex(), paymentKeyHash, input.payload, { signature: input.signature, key: input.key });
  } catch {
    return false;
  }
}
