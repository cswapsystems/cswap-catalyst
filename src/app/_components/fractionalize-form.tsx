"use client";
import { lucidNetwork } from "@/lib/cardano-network";

import { decodeCardanoAddress } from "@/lib/address-codec";
import { useEffect, useState } from "react";
import { useWallet } from "./wallet-context";
import { assertWalletSession } from "@/lib/wallet-guard";
import { assetDisplayName, cachedAssetName, loadAssetNames } from "@/lib/asset-display-name";
import { confirmTransaction } from "@/lib/transaction-confirmation";
import TxLifecycleBanner, { isTxConfirmedOnChain, readStoredTx, writeStoredTx, type TxLifecycleState } from "./tx-lifecycle-banner";

type WalletUtxo = { amount?: Array<{ unit?: string; quantity?: string }> };
type WalletAsset = { unit: string; quantity: string; name: string; fractionUnit?: string; requiredFractions?: string; owner?: string };
type Blueprint = { ftCompiledCode?: string; vaultCompiledCode?: string };
type FractionalizeMode = "split" | "combine";

function decodeAssetName(unit: string) {
  const hex = unit.slice(56);
  if (!hex) return "Unnamed / binary";
  const bytes: number[] = [];
  for (let index = 0; index + 1 < hex.length; index += 2) {
    const byte = Number.parseInt(hex.slice(index, index + 2), 16);
    if (!Number.isFinite(byte)) return "Binary asset name";
    bytes.push(byte);
  }
  try { return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes)) || "Unnamed / binary"; } catch { return "Binary asset name"; }
}

async function loadWalletAssets(address: string): Promise<WalletAsset[]> {
  const response = await fetch("/api/blockfrost/addresses/" + encodeURIComponent(address) + "/utxos?count=100", { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load assets from this wallet.");
  const payload = await response.json() as unknown;
  if (!Array.isArray(payload)) return [];
  const quantities = new Map<string, bigint>();
  for (const utxo of payload as WalletUtxo[]) {
    for (const entry of utxo.amount || []) {
      if (!entry.unit || entry.unit === "lovelace" || !entry.quantity) continue;
      try { quantities.set(entry.unit, (quantities.get(entry.unit) || BigInt(0)) + BigInt(entry.quantity)); } catch { /* Ignore malformed quantities. */ }
    }
  }
  return Array.from(quantities).filter(([, quantity]) => quantity > BigInt(0)).map(([unit, quantity]) => ({ unit, quantity: quantity.toString(), name: decodeAssetName(unit) })).sort((a, b) => a.unit.localeCompare(b.unit));
}

function assetLabel(asset: WalletAsset, names: Record<string, string>) {
  const locked = asset.requiredFractions ? " · requires " + asset.requiredFractions + " fractions" : "";
  return assetDisplayName(asset.unit, asset.name, names) + " · " + asset.unit.slice(0, 14) + "…" + asset.unit.slice(-8) + " · " + new Intl.NumberFormat("en-US").format(Number(asset.quantity)) + locked;
}

function utf8TokenName(name: string) {
  const base = name === "Unnamed / binary" || name === "Binary asset name" ? "RWA" : name;
  let result = "";
  for (const character of base + "-F") {
    if (new TextEncoder().encode(result + character).length > 32) break;
    result += character;
  }
  return result || "RWA-F";
}

type DataConstr = { index: number; fields: unknown[] };

function asConstr(value: unknown, label: string): DataConstr {
  if (typeof value !== "object" || value === null || !("index" in value) || !("fields" in value)) throw new Error("Malformed " + label + " datum.");
  const candidate = value as { index: unknown; fields: unknown };
  if (typeof candidate.index !== "number" || !Array.isArray(candidate.fields)) throw new Error("Malformed " + label + " datum.");
  return { index: candidate.index, fields: candidate.fields };
}

type VaultSnapshot = { nftUnit: string; ftPolicy: string; ftName: string; totalFractions: bigint; seed: unknown; owner: string };

function decodeVaultDatum(value: unknown, tools: typeof import("@lucid-evolution/lucid")): VaultSnapshot {
  const root = asConstr(value, "vault");
  if (root.index !== 0 || root.fields.length !== 7 || typeof root.fields[1] !== "string" || typeof root.fields[2] !== "string" || typeof root.fields[3] !== "string" || typeof root.fields[4] !== "string" || typeof root.fields[5] !== "bigint") throw new Error("Malformed vault datum.");
  const owner = decodeCardanoAddress(root.fields[0], tools);
  asConstr(root.fields[6], "vault seed");
  return {
    owner,
    nftUnit: root.fields[1] + root.fields[2],
    ftPolicy: root.fields[3],
    ftName: root.fields[4],
    totalFractions: root.fields[5],
    seed: root.fields[6],
  };
}

async function loadVaultAssets(lucid: import("@lucid-evolution/lucid").LucidEvolution): Promise<WalletAsset[]> {
  const response = await fetch("/api/fractionalize-blueprint", { cache: "no-store" });
  const blueprint = await response.json() as Blueprint & { error?: string };
  if (!response.ok || !blueprint.vaultCompiledCode) throw new Error(blueprint.error || "Unable to load the vault validator.");
  const tools = await import("@lucid-evolution/lucid");
  const { Data, validatorToAddress } = tools;
  const vaultAddress = validatorToAddress(lucidNetwork, { type: "PlutusV3", script: blueprint.vaultCompiledCode });
  const assets: WalletAsset[] = [];
  for (const utxo of await lucid.utxosAt(vaultAddress)) {
    if (!utxo.datum) continue;
    try {
      const datum = decodeVaultDatum(Data.from(utxo.datum), tools);
      if (utxo.assets[datum.nftUnit] !== BigInt(1)) continue;
      assets.push({
        unit: datum.nftUnit,
        quantity: "1",
        name: decodeAssetName(datum.nftUnit),
        fractionUnit: datum.ftPolicy + datum.ftName,
        requiredFractions: datum.totalFractions.toString(),
        owner: datum.owner,
      });
    } catch {
      // Ignore unrelated or legacy vault outputs.
    }
  }
  return assets.sort((a, b) => a.unit.localeCompare(b.unit));
}

function Field({ label, placeholder, hint, value, onChange, readOnly, select, options, disabled }: { label: string; placeholder: string; hint?: string; value?: string; onChange?: (value: string) => void; readOnly?: boolean; select?: boolean; options?: Array<{ value: string; label: string }>; disabled?: boolean }) {
  return <label className="field"><span className="field-label">{label}</span><span className="field-input-wrap">{select ? <select value={value || ""} onChange={(event) => onChange?.(event.target.value)} disabled={disabled}><option value="" disabled>{placeholder}</option>{options?.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select> : <input placeholder={placeholder} value={value} onChange={(event) => onChange?.(event.target.value)} readOnly={readOnly} disabled={disabled} />}{select && <span className="select-chevron">⌄</span>}</span>{hint && <span className="field-hint">{hint}</span>}</label>;
}

function Arrow() { return <span aria-hidden="true" className="button-arrow">↗</span>; }

export default function FractionalizeForm({ initialMode = "split", initialAssetUnit = "" }: { initialMode?: FractionalizeMode; initialAssetUnit?: string }) {
  const { address, lucid, connect } = useWallet();
  const [mode, setMode] = useState<FractionalizeMode>(initialMode);
  const [assets, setAssets] = useState<WalletAsset[]>([]);
  const [assetNames, setAssetNames] = useState<Record<string, string>>({});
  const [assetStatus, setAssetStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [selectedUnit, setSelectedUnit] = useState(initialAssetUnit);
  const [fractionCount, setFractionCount] = useState("");
  const [txState, setTxState] = useState<TxLifecycleState | null>(null);
  const [checkingTx, setCheckingTx] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const selectedAsset = assets.find((asset) => asset.unit === selectedUnit);

  useEffect(() => {
    setTxState(readStoredTx("vault", address));
  }, [address]);

  async function checkVaultConfirmation() {
    if (!txState || txState.status === "confirmed") return;
    setCheckingTx(true);
    setError(null);
    try {
      if (!await isTxConfirmedOnChain(txState.hash)) {
        setError("Confirmation is not available yet. Check Cardanoscan before retrying.");
        return;
      }
      const confirmed: TxLifecycleState = { ...txState, status: "confirmed" };
      setTxState(confirmed);
      writeStoredTx("vault", address, confirmed);
    } catch {
      setError("Unable to check confirmation right now. Check Cardanoscan and retry.");
    } finally {
      setCheckingTx(false);
    }
  }

  useEffect(() => {
    if (!address || (mode !== "split" && !lucid)) {
      const timer = window.setTimeout(() => {
        setAssets([]);
        setAssetStatus("idle");
      }, 0);
      return () => window.clearTimeout(timer);
    }
    let cancelled = false;
    queueMicrotask(() => { if (!cancelled) setAssetStatus("loading"); });
    const load = mode !== "split" ? loadVaultAssets(lucid as import("@lucid-evolution/lucid").LucidEvolution) : loadWalletAssets(address);
    void load.then((availableAssets) => { if (!cancelled) {
      setAssets(availableAssets);
      setAssetStatus("ready");
    } }).catch(() => { if (!cancelled) { setAssets([]); setAssetStatus("error"); } });
    return () => { cancelled = true; };
  }, [address, lucid, mode]);

  useEffect(() => {
    if (mode !== "combine" || !selectedUnit) return;
    const threshold = assets.find((asset) => asset.unit === selectedUnit)?.requiredFractions;
    if (threshold) setFractionCount(threshold);
  }, [assets, mode, selectedUnit]);

  useEffect(() => {
    const units = assets.map((asset) => asset.unit);
    if (!units.length) return;
    let cancelled = false;
    setAssetNames((current) => ({ ...current, ...Object.fromEntries(units.map((unit) => [unit, cachedAssetName(unit)]).filter(([, name]) => Boolean(name))) }));
    void loadAssetNames(units).then((names) => { if (!cancelled) setAssetNames((current) => ({ ...current, ...names })); });
    return () => { cancelled = true; };
  }, [assets]);

  function changeMode(nextMode: FractionalizeMode) {
    setMode(nextMode);
    setSelectedUnit("");
    setFractionCount("");
    setError(null);
  }

  async function reviewFractions() {
    setError(null);
    if (txState?.status === "pending") { setError("A vault transaction is already awaiting confirmation."); return; }
    if (!address) { setError("Connect wallet before fractionalizing an asset."); return; }
    if (!selectedAsset) { setError("Select an asset from your connected wallet."); return; }
    if (!/^[1-9]\d*$/.test(fractionCount)) { setError("Enter a whole number of fractions greater than zero."); return; }

    setSubmitting(true);
    try {
      const lucid = await connect();
      if (!lucid) throw new Error("Unable to connect wallet. Check the wallet connection message.");
      const tools = await import("@lucid-evolution/lucid");
      const { Constr, Data, applyParamsToScript, fromText, getAddressDetails, mintingPolicyToId, validatorToAddress, validatorToScriptHash } = tools;
      const blueprintResponse = await fetch("/api/fractionalize-blueprint", { cache: "no-store" });
      const blueprint = await blueprintResponse.json() as Blueprint & { error?: string };
      if (!blueprintResponse.ok || !blueprint.ftCompiledCode || !blueprint.vaultCompiledCode) throw new Error(blueprint.error || "Unable to load the fractionalization validators.");
      const walletAddress = await lucid.wallet().address();
      await assertWalletSession(lucid, address);

      const vaultValidator = { type: "PlutusV3" as const, script: blueprint.vaultCompiledCode };
      const vaultAddress = validatorToAddress(lucidNetwork, vaultValidator);
      const vaultScriptHash = validatorToScriptHash(vaultValidator);

      if (mode !== "split") {
        const vaultUtxos = await lucid.utxosAt(vaultAddress);
        const selectedUnit = selectedAsset.unit;
        let match: { utxo: (typeof vaultUtxos)[number]; datum: VaultSnapshot } | undefined;
        for (const utxo of vaultUtxos) {
          if (!utxo.datum) continue;
          try {
            const datum = decodeVaultDatum(Data.from(utxo.datum), tools);
            if (datum.nftUnit === selectedUnit && utxo.assets[selectedUnit] === BigInt(1) && datum.ftPolicy + datum.ftName === selectedAsset.fractionUnit) {
              match = { utxo, datum };
              break;
            }
          } catch {
            // Ignore unrelated or legacy vault outputs.
          }
        }
        if (!match) throw new Error("No matching vault was found for this original asset.");

        const { utxo: vaultUtxo, datum } = match;
        const requestedTotal = BigInt(fractionCount);
        if (requestedTotal !== datum.totalFractions) throw new Error("Combine requires the full fraction supply: " + datum.totalFractions.toString() + ".");
        const walletFractionQuantity = (await lucid.utxosAt(walletAddress)).reduce(
          (total, utxo) => total + (utxo.assets[datum.ftPolicy + datum.ftName] || BigInt(0)),
          BigInt(0),
        );
        const burnAmount = datum.totalFractions;
        if (walletFractionQuantity !== datum.totalFractions) throw new Error("Combine requires this wallet to hold the vault threshold of exactly " + datum.totalFractions.toString() + " fractions. This wallet holds " + walletFractionQuantity.toString() + ".");

        const fractionUnit = datum.ftPolicy + datum.ftName;
        const fractionPolicy = { type: "PlutusV3" as const, script: applyParamsToScript(blueprint.ftCompiledCode, [datum.seed as import("@lucid-evolution/lucid").Data, vaultScriptHash, datum.nftUnit.slice(0, 56), datum.nftUnit.slice(56), datum.totalFractions]) };
        const derivedPolicyId = mintingPolicyToId(fractionPolicy);
        if (derivedPolicyId !== datum.ftPolicy) throw new Error("The vault seed does not reconstruct its fraction policy.");

        const tx = await lucid.newTx()
          .collectFrom([vaultUtxo], Data.to(new Constr(0, [])))
          .mintAssets({ [fractionUnit]: -burnAmount }, Data.to(new Constr(1, [datum.ftName])))
          .attach.SpendingValidator(vaultValidator)
          .attach.MintingPolicy(fractionPolicy)
          .pay.ToAddress(walletAddress, { [datum.nftUnit]: BigInt(1) })
          .addSigner(walletAddress)
          .complete();
        await assertWalletSession(lucid, address);
        const txHash = await (await tx.sign.withWallet().complete()).submit();
        const pending: TxLifecycleState = {
          status: "pending",
          operation: "Vault combine",
          hash: txHash,
          assetUnit: datum.nftUnit,
          note: "Full fraction supply burned and original NFT returned to your wallet.",
        };
        setTxState(pending);
        writeStoredTx("vault", address, pending);
        setSelectedUnit("");
        setFractionCount("");
        try {
          if (await confirmTransaction(lucid, txHash)) {
            const confirmed: TxLifecycleState = { ...pending, status: "confirmed" };
            setTxState(confirmed);
            writeStoredTx("vault", address, confirmed);
          }
        } catch { /* Pending banner remains visible with Cardanoscan + Check confirmation. */ }
        return;
      }

      const source = (await lucid.utxosAt(walletAddress)).find((utxo) => (utxo.assets[selectedAsset.unit] || BigInt(0)) >= BigInt(1));
      if (!source) throw new Error("The selected asset is no longer in the connected wallet.");

      const fractionTotal = BigInt(fractionCount);
      const seed = new Constr(0, [source.txHash, BigInt(source.outputIndex)]);
      const fractionPolicy = { type: "PlutusV3" as const, script: applyParamsToScript(blueprint.ftCompiledCode, [seed, vaultScriptHash, selectedAsset.unit.slice(0, 56), selectedAsset.unit.slice(56), fractionTotal]) };
      const fractionPolicyId = mintingPolicyToId(fractionPolicy);
      const fractionName = fromText(utf8TokenName(selectedAsset.name));
      const fractionUnit = fractionPolicyId + fractionName;
      const paymentCredential = getAddressDetails(walletAddress).paymentCredential;
      if (!paymentCredential || paymentCredential.type !== "Key") throw new Error("The connected wallet has no payment key credential.");
      const details = getAddressDetails(walletAddress);
      const credential = (item: NonNullable<typeof details.paymentCredential>) => item.type === "Key" ? { PubKeyCredential: [item.hash] } : { ScriptCredential: [item.hash] };
      const ownerData = Data.from(Data.to({ addressCredential: credential(details.paymentCredential!), addressStakingCredential: details.stakeCredential ? { StakingHash: [credential(details.stakeCredential)] } : null } as never, tools.AddressSchema as never));
      const vaultDatum = new Constr(0, [ownerData, selectedAsset.unit.slice(0, 56), selectedAsset.unit.slice(56), fractionPolicyId, fractionName, fractionTotal, seed]);
      const tx = await lucid.newTx()
        .collectFrom([source])
        .mintAssets({ [fractionUnit]: fractionTotal }, Data.to(new Constr(0, [fractionTotal, fractionName])))
        .attach.MintingPolicy(fractionPolicy)
        .pay.ToContract(vaultAddress, { kind: "inline", value: Data.to(vaultDatum) }, { lovelace: BigInt(3_000_000), [selectedAsset.unit]: BigInt(1) })
        .pay.ToAddress(walletAddress, { [fractionUnit]: fractionTotal })
        .complete();
      await assertWalletSession(lucid, address);
      const txHash = await (await tx.sign.withWallet().complete()).submit();
      const pending: TxLifecycleState = {
        status: "pending",
        operation: "Asset fractionalization",
        hash: txHash,
        assetUnit: selectedAsset.unit,
        note: "Original NFT locked in the vault and fraction tokens delivered to your wallet.",
      };
      setTxState(pending);
      writeStoredTx("vault", address, pending);
      setSelectedUnit("");
      setFractionCount("");
      try {
        if (await confirmTransaction(lucid, txHash)) {
          const confirmed: TxLifecycleState = { ...pending, status: "confirmed" };
          setTxState(confirmed);
          writeStoredTx("vault", address, confirmed);
        }
      } catch { /* Pending banner remains visible with Cardanoscan + Check confirmation. */ }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Fractionalization failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const assetOptions = assets.map((asset) => ({ value: asset.unit, label: assetLabel(asset, assetNames) }));
  const assetPlaceholder = !address ? "Connect wallet first" : mode !== "split" && !lucid ? "Connect wallet first" : assetStatus === "loading" ? "Loading vault assets…" : assets.length ? mode !== "split" ? "Choose a locked asset" : "Choose an asset" : mode !== "split" ? "No assets locked in vaults" : "No native assets found";
  const assetHint = mode !== "split" ? "Assets are read from active vaults." : "Assets are read from the connected wallet.";
  const selectedDisplayName = selectedAsset ? assetDisplayName(selectedAsset.unit, selectedAsset.name, assetNames) : "";
  const tokenToReceive = selectedAsset ? selectedDisplayName + " fractions" : "";
  const validFractionCount = /^[1-9]\d*$/.test(fractionCount);
  const pendingTx = txState?.status === "pending";
  const isReady = Boolean(address && selectedAsset && validFractionCount && !pendingTx);
  const footerStatus = submitting
    ? "Awaiting wallet signature…"
    : pendingTx
      ? "Transaction awaiting on-chain confirmation."
      : !address
        ? "Connect your wallet to continue."
        : !selectedAsset
          ? (mode === "split" ? "Select an asset from your wallet." : "Select a locked vault asset.")
          : !validFractionCount
            ? "Enter a whole number of fractions."
            : "Ready for review and signing.";
  return <section className="work-card form-card"><div className="section-heading"><div><span className="section-kicker">01 / Position setup</span><h2>{mode === "split" ? "Create fractional ownership" : "Combine your fractional units"}</h2></div><span className="step-badge">1 of 2</span></div><div className="segmented-control"><button type="button" className={mode === "split" ? "selected" : ""} onClick={() => changeMode("split")}>Fractionalize</button><button type="button" className={mode === "combine" ? "selected" : ""} onClick={() => changeMode("combine")}>Combine</button></div><div className="field-grid"><Field label="Select RWA asset" placeholder={assetPlaceholder} hint={assetHint} select options={assetOptions} value={selectedUnit} onChange={(value) => { setSelectedUnit(value); setFractionCount(mode === "combine" ? assets.find((asset) => asset.unit === value)?.requiredFractions ?? "" : ""); setError(null); }} disabled={!address || assetStatus === "loading" || assets.length === 0} /><Field label={mode === "split" ? "Number of fractions" : "Full fraction supply"} placeholder={mode === "split" ? "e.g. 1,000" : selectedAsset?.requiredFractions || "Full supply"} value={fractionCount} onChange={(value) => { setFractionCount(value); setError(null); }} hint={mode === "combine" ? "The entire original supply must be in this wallet to combine." : undefined} readOnly={mode === "combine"} /><Field label="Token you receive" placeholder="Created automatically" value={mode === "split" ? tokenToReceive : "Original RWA token"} hint={mode === "split" ? "A fungible token represents fractional ownership." : "The original non-fungible RWA token unlocked from the vault."} readOnly /></div>{selectedAsset && <div className="asset-selection-note"><span>Selected asset</span><strong>{selectedDisplayName}</strong><code>{selectedAsset.unit}</code></div>}{error && <p className="form-message error-message" role="alert">{error}</p>}<TxLifecycleBanner state={txState} checking={checkingTx} onCheck={() => void checkVaultConfirmation()} onDismiss={() => setTxState(null)} /><div className="calculation-card"><span>{mode === "split" ? "Fractionalization preview" : "Combination preview"}</span><strong>{selectedAsset ? (mode === "split" ? selectedDisplayName + " → " + fractionCount + " ownership units" : "Burn " + fractionCount + " fractions → " + selectedDisplayName) : (mode === "split" ? "Select an asset and enter a fraction amount" : "Select a locked vault asset to redeem")}</strong><p>{mode === "split" ? "The original NFT is locked in the vault validator and the full fraction supply is minted to your wallet." : "The full fraction supply will be burned and the original NFT will be returned to this wallet."}</p></div>{mode === "split" && <div className="risk-callout" role="note"><strong>Irreversible full-burn vault lock-in</strong><p>Redeeming the NFT requires burning 100% of the fraction supply in one transaction. Losing even one fraction can lock the NFT permanently. No administrator can recover it.</p></div>}<div className="form-footer"><p><span className={isReady && !submitting ? "status-dot" : "status-dot status-dot-idle"} /> {footerStatus}</p><button type="button" className="primary-button" onClick={() => void reviewFractions()} disabled={submitting || !isReady}>{submitting ? "Building transaction…" : pendingTx ? "Awaiting confirmation" : mode === "split" ? "Review & fractionalize" : "Review & combine"} <Arrow /></button></div></section>;
}
