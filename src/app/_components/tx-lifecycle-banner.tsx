"use client";

import Link from "next/link";

const isMainnet = process.env.NEXT_PUBLIC_CARDANO_NETWORK === "mainnet";
const chain = isMainnet ? "mainnet" : "preprod";
const cardanoscan = isMainnet ? "https://cardanoscan.io" : "https://preprod.cardanoscan.io";

export type TxLifecycleState = {
  status: "pending" | "confirmed";
  operation: string;
  hash: string;
  assetUnit?: string;
  note?: string;
};

export function txStorageKey(scope: string, wallet: string) {
  return `cswap.pending-tx.${chain}.v1.${scope}.${wallet}`;
}

export function readStoredTx(scope: string, wallet: string): TxLifecycleState | null {
  if (!wallet) return null;
  try {
    const raw = window.localStorage.getItem(txStorageKey(scope, wallet));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TxLifecycleState>;
    if ((parsed.status !== "pending" && parsed.status !== "confirmed") ||
        typeof parsed.operation !== "string" || !parsed.operation ||
        typeof parsed.hash !== "string" || !/^[0-9a-f]{64}$/.test(parsed.hash)) {
      return null;
    }
    return {
      status: parsed.status,
      operation: parsed.operation,
      hash: parsed.hash,
      assetUnit: typeof parsed.assetUnit === "string" ? parsed.assetUnit : undefined,
      note: typeof parsed.note === "string" ? parsed.note : undefined,
    };
  } catch {
    return null;
  }
}

export function writeStoredTx(scope: string, wallet: string, state: TxLifecycleState | null) {
  if (!wallet) return;
  try {
    if (!state || state.status === "confirmed") {
      window.localStorage.removeItem(txStorageKey(scope, wallet));
    } else {
      window.localStorage.setItem(txStorageKey(scope, wallet), JSON.stringify(state));
    }
  } catch { /* Browser storage may be unavailable. */ }
}

export async function isTxConfirmedOnChain(hash: string): Promise<boolean> {
  const response = await fetch(`/api/blockfrost/txs/${hash}`, { cache: "no-store" });
  return response.ok;
}

export default function TxLifecycleBanner({
  state,
  checking,
  onCheck,
  onDismiss,
}: {
  state: TxLifecycleState | null;
  checking?: boolean;
  onCheck?: () => void;
  onDismiss?: () => void;
}) {
  if (!state) return null;
  const confirmed = state.status === "confirmed";
  const shortHash = `${state.hash.slice(0, 12)}…${state.hash.slice(-8)}`;
  return <div className={confirmed ? "tx-lifecycle tx-lifecycle-confirmed" : "tx-lifecycle tx-lifecycle-pending"} role="status" aria-live="polite">
    <div className="tx-lifecycle-head">
      <span className="tx-lifecycle-pill"><i aria-hidden="true" />{confirmed ? "Confirmed on-chain" : "Pending confirmation"}</span>
      <code>{shortHash}</code>
    </div>
    <p className="tx-lifecycle-copy">
      <strong>{state.operation}</strong>{" "}
      {confirmed
        ? (state.note || "confirmed on Cardano.")
        : "submitted. Waiting for a block — check Cardanoscan before retrying."}
    </p>
    <div className="tx-lifecycle-actions">
      <a href={`${cardanoscan}/transaction/${state.hash}`} target="_blank" rel="noreferrer">View on Cardanoscan ↗</a>
      {confirmed && state.assetUnit && <Link href={`/assets?asset=${encodeURIComponent(state.assetUnit)}`}>Inspect asset ↗</Link>}
      {!confirmed && onCheck && <button type="button" className="refresh-button" disabled={checking} onClick={onCheck}>{checking ? "Checking…" : "Check confirmation"}</button>}
      {confirmed && onDismiss && <button type="button" className="copy-chip" onClick={onDismiss}>Dismiss</button>}
    </div>
  </div>;
}
