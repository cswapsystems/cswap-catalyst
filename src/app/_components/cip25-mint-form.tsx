"use client";
import { adaUnit, chain, lucidNetwork } from "@/lib/cardano-network";
import { uploadAuthorizationPayload } from "@/lib/asset-upload";
import type { LucidEvolution } from "@lucid-evolution/lucid";

import { FormEvent, RefObject, useEffect, useRef, useState } from "react";
import { buildRwaManifest, buildRwaManifestPreview, initialRwaMetadataInput, RwaMetadataInput, validateRwaMetadata } from "@/lib/rwa-metadata";
import { useWallet } from "./wallet-context";
import { assertWalletSession } from "@/lib/wallet-guard";
import { confirmTransaction } from "@/lib/transaction-confirmation";
import TxLifecycleBanner, { isTxConfirmedOnChain, readStoredTx, writeStoredTx, type TxLifecycleState } from "./tx-lifecycle-banner";

type UploadKind = "image" | "proof" | "metadata";
type MediaType = "image/png" | "image/jpeg" | "image/webp" | "application/pdf" | "application/json";
type AssetUpload = { uri: string; mediaType: MediaType; sha256: string };

function metadataText(value: string): string | string[] {
  const chunks: string[] = [];
  let chunk = "";
  for (const character of value) {
    if (new TextEncoder().encode(chunk + character).length > 64) {
      chunks.push(chunk);
      chunk = character;
    } else chunk += character;
  }
  if (chunk) chunks.push(chunk);
  return chunks.length === 1 ? chunks[0] : chunks;
}

async function uploadAssetFile(file: File, kind: UploadKind, lucid: LucidEvolution, address: string): Promise<AssetUpload> {
  if (file.size === 0 || file.size > 5 * 1024 * 1024) throw new Error("Each public file must be between 1 byte and 5 MB.");
  await assertWalletSession(lucid, address);
  const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer())), byte => byte.toString(16).padStart(2, "0")).join("");
  // Keep a 60s buffer under the server's 5-minute ceiling so small client/server clock skew never fails upload auth.
  const expires = Date.now() + 4 * 60_000;
  const signed = await lucid.wallet().signMessage(address, uploadAuthorizationPayload(chain, window.location.origin, address, kind, sha256, expires));
  await assertWalletSession(lucid, address);
  const body = new FormData();
  body.set("file", file);
  body.set("kind", kind);
  body.set("address", address);
  body.set("expires", String(expires));
  body.set("signature", signed.signature);
  body.set("key", signed.key);
  const response = await fetch("/api/asset-files/upload", { method: "POST", body });
  const payload = await response.json().catch(() => null) as (AssetUpload & { error?: string }) | null;
  if (!response.ok || !payload?.uri || !payload.mediaType || payload.sha256 !== sha256) throw new Error(payload?.error ?? `Unable to store the ${kind} file.`);
  return payload;
}

function FilePicker({ label, file, accept, help, inputRef, disabled, onSelect, required }: {
  label: string; file: File | null; accept: string; help: string;
  inputRef: RefObject<HTMLInputElement | null>; disabled: boolean; onSelect: (file: File | null) => void; required?: boolean;
}) {
  return <div className="upload-zone">
    <span className="upload-icon" aria-hidden="true">↑</span>
    <div><strong>{file ? file.name : <>{label}{required && <span aria-hidden="true"> *</span>}</>}</strong><p>{file ? `${(file.size / 1_024 / 1_024).toFixed(2)} MB · verified during upload` : help}</p></div>
    <label className="text-button">{file ? "Replace file" : "Select file"}<input ref={inputRef} className="file-input" type="file" accept={accept} disabled={disabled} required={!file} onChange={(event) => onSelect(event.currentTarget.files?.[0] ?? null)} /></label>
  </div>;
}

function InputField({ label, value, onChange, placeholder, hint, type = "text", inputMode, maxLength, pattern, counter, counterOver }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string; hint?: string;
  type?: "text" | "date" | "number"; inputMode?: "decimal" | "numeric"; maxLength?: number; pattern?: string; counter?: string; counterOver?: boolean;
}) {
  return <label className="field"><span className={counter ? "field-label-row" : undefined}><span className="field-label">{label} <span aria-hidden="true">*</span></span>{counter && <span className={counterOver ? "field-counter is-over" : "field-counter"}>{counter}</span>}</span><input required type={type} inputMode={inputMode} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} maxLength={maxLength} pattern={pattern} min={type === "number" ? "0" : undefined} step={type === "number" ? "any" : undefined} />{hint && <span className="field-hint">{hint}</span>}</label>;
}

function SelectField({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode }) {
  return <label className="field"><span className="field-label">{label} <span aria-hidden="true">*</span></span><span className="field-input-wrap"><select required value={value} onChange={(event) => onChange(event.target.value)}><option value="" disabled>Select an option</option>{children}</select><span className="select-chevron" aria-hidden="true">⌄</span></span></label>;
}

export default function Cip25MintForm() {
  const { address: connectedAddress, connect } = useWallet();
  const [form, setForm] = useState<RwaMetadataInput>(initialRwaMetadataInput);
  const [image, setImage] = useState<File | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const [txState, setTxState] = useState<TxLifecycleState | null>(null);
  const [checkingTx, setCheckingTx] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const proofInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTxState(readStoredTx("mint", connectedAddress));
  }, [connectedAddress]);

  async function checkMintConfirmation() {
    if (!txState || txState.status === "confirmed") return;
    setCheckingTx(true);
    setError(null);
    try {
      if (!await isTxConfirmedOnChain(txState.hash)) {
        setError("Mint confirmation is not available yet. Check Cardanoscan before retrying.");
        return;
      }
      const confirmed: TxLifecycleState = { ...txState, status: "confirmed" };
      setTxState(confirmed);
      writeStoredTx("mint", connectedAddress, confirmed);
    } catch {
      setError("Unable to check confirmation right now. Check Cardanoscan and retry.");
    } finally {
      setCheckingTx(false);
    }
  }

  function update(field: keyof RwaMetadataInput, value: string | boolean) {
    setForm((current) => ({ ...current, [field]: value }));
    setError(null);
  }

  function selectFile(setter: (file: File | null) => void, file: File | null) {
    setter(file);
    setError(null);
  }

  async function mint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (txState?.status === "pending") return setError("A mint transaction is already awaiting confirmation.");
    const validationErrors = validateRwaMetadata(form);
    if (validationErrors.length) return setError(validationErrors[0]);
    if (!image || !proof) return setError("An asset image and proof-of-authenticity PDF are required.");

    setSubmitting(true);
    try {
      const lucid = await connect();
      if (!lucid) throw new Error("Unable to connect a Cardano wallet. Check the wallet connection message.");
      const address = await lucid.wallet().address();
      const uploadedImage = await uploadAssetFile(image, "image", lucid, address);
      const uploadedProof = await uploadAssetFile(proof, "proof", lucid, address);
      const generatedAt = new Date().toISOString();
      const manifest = buildRwaManifest(form, { image: uploadedImage, authenticityProof: uploadedProof }, generatedAt);
      const manifestFile = new File([JSON.stringify(manifest, null, 2)], `${form.tokenName.trim().replace(/[^a-zA-Z0-9_-]/g, "-") || "rwa"}-metadata.json`, { type: "application/json" });
      const uploadedMetadata = await uploadAssetFile(manifestFile, "metadata", lucid, address);
      const { Constr, Data, applyParamsToScript, fromText, mintingPolicyToId } = await import("@lucid-evolution/lucid");
      const policyResponse = await fetch("/api/minter-blueprint", { cache: "no-store" });
      if (!policyResponse.ok) throw new Error("Unable to load the minter policy.");
      const { compiledCode }: { compiledCode: string } = await policyResponse.json();
      const seed = (await lucid.utxosAt(address))
        .filter((utxo) => Object.keys(utxo.assets).every((unit) => unit === "lovelace") && utxo.assets.lovelace > BigInt(5_000_000))
        .sort((a, b) => (a.assets.lovelace > b.assets.lovelace ? -1 : 1))[0];
      if (!seed) throw new Error(`Connected wallet needs an ADA-only UTxO with at least 5 ${adaUnit}.`);
      const policy = { type: "PlutusV3" as const, script: applyParamsToScript(compiledCode, [new Constr(0, [seed.txHash, BigInt(seed.outputIndex)])]) };
      const policyId = mintingPolicyToId(policy);
      const assetName = fromText(form.tokenName.trim());
      const unit = policyId + assetName;
      const cip25 = {
        [policyId]: { [form.tokenName.trim()]: {
          name: form.name.trim(), image: metadataText(uploadedImage.uri), mediaType: uploadedImage.mediaType,
          description: metadataText(form.description.trim()), rwaCategory: form.category, rwaManifest: metadataText(uploadedMetadata.uri),
          rwaManifestSha256: uploadedMetadata.sha256, registerOfRecord: "issuer-offchain",
          files: [
            { name: "Proof of authenticity", mediaType: uploadedProof.mediaType, src: metadataText(uploadedProof.uri), sha256: uploadedProof.sha256 },
            { name: "RWA metadata manifest", mediaType: uploadedMetadata.mediaType, src: metadataText(uploadedMetadata.uri), sha256: uploadedMetadata.sha256 },
          ],
        } }, version: "1.0",
      };
      const tx = await lucid.newTx().collectFrom([seed]).mintAssets({ [unit]: BigInt(1) }, Data.to(new Constr(0, [[assetName]]))).attach.MintingPolicy(policy).attachMetadata(721, cip25).pay.ToAddress(address, { lovelace: BigInt(2_000_000), [unit]: BigInt(1) }).complete();
      await assertWalletSession(lucid, address);
      const txHash = await (await tx.sign.withWallet().complete()).submit();
      const pending: TxLifecycleState = {
        status: "pending",
        operation: `${form.name.trim() || "RWA"} mint`,
        hash: txHash,
        assetUnit: unit,
        note: `Public image, authenticity proof, and ${form.category} manifest are recorded on-chain.`,
      };
      setTxState(pending);
      writeStoredTx("mint", address, pending);
      setForm(initialRwaMetadataInput);
      setImage(null);
      setProof(null);
      [imageInput, proofInput].forEach((input) => { if (input.current) input.current.value = ""; });
      try {
        if (await confirmTransaction(lucid, txHash)) {
          const confirmed: TxLifecycleState = { ...pending, status: "confirmed" };
          setTxState(confirmed);
          writeStoredTx("mint", address, confirmed);
        }
      } catch { /* Pending banner remains active with Cardanoscan + Check confirmation. */ }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Minting was cancelled or failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const preview = buildRwaManifestPreview(form);
  const tokenNameBytes = new TextEncoder().encode(form.tokenName.trim()).length;
  const descriptionLength = form.description.trim().length;
  return <section className="work-card form-card">
    <div className="section-heading"><div><span className="section-kicker">CIP-25 / RWA issuance</span><h2>Mint a documented RWA NFT</h2></div><span className="step-badge">{lucidNetwork}</span></div>
    <p className="mint-intro">Create a public asset record with an image, proof and JSON manifest. Your wallet authorizes each file upload and signs the mint. The issuer’s off-chain register remains the legal ownership record.</p>
    <form onSubmit={mint} className="mint-contract-form">
      <fieldset className="mint-form-section"><legend>1. Asset classification</legend><p>Choose the RWA category first. Fields marked * are required.</p><div className="field-grid">
        <SelectField label="Category" value={form.category} onChange={(value) => update("category", value)}><option value="real-estate">Real Estate</option><option value="collectible">Collectibles</option></SelectField>
        <InputField label="Public asset reference" value={form.externalId} onChange={(value) => update("externalId", value)} placeholder="e.g. PROP-2026-001" maxLength={80} hint="Your issuer or catalogue reference; this is public." />
        <InputField label="Display name" value={form.name} onChange={(value) => update("name", value)} placeholder="e.g. Harbor View Unit 12" maxLength={64} />
        <InputField label="Token name" value={form.tokenName} onChange={(value) => update("tokenName", value)} placeholder="e.g. HVU-012" hint="Maximum 32 UTF-8 bytes; used as the native asset name." counter={`${tokenNameBytes} / 32 bytes`} counterOver={tokenNameBytes > 32} />
      </div></fieldset>

      {form.category && <fieldset className="mint-form-section"><legend>2. {form.category === "real-estate" ? "Property details" : "Collectible details"}</legend><div className="field-grid">
        {form.category === "real-estate" ? <>
          <SelectField label="Property type" value={form.propertyType} onChange={(value) => update("propertyType", value)}><option value="residential">Residential</option><option value="commercial">Commercial</option><option value="industrial">Industrial</option><option value="land">Land</option><option value="mixed-use">Mixed use</option></SelectField>
          <InputField label="Public property location" value={form.propertyAddress} onChange={(value) => update("propertyAddress", value)} placeholder="City, region, country or approved address" maxLength={160} />
          <InputField label="Title or parcel reference" value={form.titleReference} onChange={(value) => update("titleReference", value)} placeholder="e.g. TCT-123456" maxLength={100} />
          <InputField label="Property area" value={form.area} onChange={(value) => update("area", value)} placeholder="e.g. 125.5" type="number" inputMode="decimal" />
          <SelectField label="Area unit" value={form.areaUnit} onChange={(value) => update("areaUnit", value)}><option value="sqm">Square metres (sqm)</option><option value="sqft">Square feet (sqft)</option><option value="hectare">Hectares</option><option value="acre">Acres</option></SelectField>
        </> : <>
          <SelectField label="Collectible type" value={form.collectibleType} onChange={(value) => update("collectibleType", value)}><option value="artwork">Artwork</option><option value="watch">Watch</option><option value="vehicle">Vehicle</option><option value="memorabilia">Memorabilia</option><option value="other">Other</option></SelectField>
          <InputField label="Maker or creator" value={form.creator} onChange={(value) => update("creator", value)} placeholder="Artist, maker, or manufacturer" maxLength={120} />
          <InputField label="Production year" value={form.productionYear} onChange={(value) => update("productionYear", value)} placeholder="e.g. 1998" inputMode="numeric" pattern="[0-9]{4}" />
          <InputField label="Serial or catalogue number" value={form.serialNumber} onChange={(value) => update("serialNumber", value)} placeholder="e.g. CAT-4471" maxLength={100} />
          <SelectField label="Condition" value={form.condition} onChange={(value) => update("condition", value)}><option value="mint">Mint</option><option value="excellent">Excellent</option><option value="good">Good</option><option value="fair">Fair</option><option value="restored">Restored</option></SelectField>
        </>}
      </div></fieldset>}

      <fieldset className="mint-form-section"><legend>{form.category ? "3" : "2"}. Issuer and valuation</legend><div className="field-grid">
        <InputField label="Issuer legal name" value={form.issuerName} onChange={(value) => update("issuerName", value)} placeholder="e.g. Catalyst Asset Services Ltd." maxLength={120} />
        <InputField label="Issuer country" value={form.issuerCountry} onChange={(value) => update("issuerCountry", value.toUpperCase())} placeholder="e.g. PH" pattern="[A-Za-z]{2}" maxLength={2} hint="Two-letter ISO country code." />
        <InputField label="Valuation amount" value={form.valuationAmount} onChange={(value) => update("valuationAmount", value)} placeholder="e.g. 250000" type="number" inputMode="decimal" />
        <InputField label="Valuation currency" value={form.valuationCurrency} onChange={(value) => update("valuationCurrency", value.toUpperCase())} placeholder="e.g. USD" pattern="[A-Za-z]{3}" maxLength={3} hint="Three-letter ISO currency code." />
        <InputField label="Valuation date" value={form.valuationDate} onChange={(value) => update("valuationDate", value)} type="date" />
      </div></fieldset>

      <fieldset className="mint-form-section"><legend>{form.category ? "4" : "3"}. Public evidence</legend><p>These files are publicly accessible. Do not upload KYC records, personal data, confidential contracts, or unredacted private information. Keep the legal ownership register with the issuer.</p><div className="upload-list">
        <FilePicker label="Upload asset image" required file={image} accept="image/png,image/jpeg,image/webp" help="PNG, JPEG, or WebP up to 5 MB." inputRef={imageInput} disabled={submitting} onSelect={(file) => selectFile(setImage, file)} />
        <FilePicker label="Upload proof of authenticity" required file={proof} accept="application/pdf,.pdf" help="Public PDF up to 5 MB, such as a redacted title record, certificate, or signed attestation." inputRef={proofInput} disabled={submitting} onSelect={(file) => selectFile(setProof, file)} />
      </div></fieldset>

      <label className="field description-field"><span className="field-label-row"><span className="field-label">Public asset description <span aria-hidden="true">*</span></span><span className={descriptionLength > 500 || (descriptionLength > 0 && descriptionLength < 20) ? "field-counter is-over" : "field-counter"}>{descriptionLength} / 500 chars</span></span><textarea required value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="Describe the represented asset, ownership claim, verification context, and material limitations." minLength={20} maxLength={500} /><span className="field-hint">20–500 characters. This description is included in CIP-25 metadata.</span></label>
      <label className="public-data-confirmation"><input type="checkbox" required checked={form.publicDataConfirmed} onChange={(event) => update("publicDataConfirmed", event.target.checked)} /><span>I am authorized to publish this record and its files, and I understand the issuer’s off-chain register determines legal ownership. <span aria-hidden="true">*</span></span></label>
      <details className="metadata-template"><summary>Preview generated JSON metadata template</summary><p>The final file contains <code>ipfs://</code> CID links hosted by this server and SHA-256 hashes after the uploads complete.</p><pre>{JSON.stringify(preview, null, 2)}</pre></details>
      {error && <p className="form-message error-message" role="alert">{error}</p>}
      <TxLifecycleBanner state={txState} checking={checkingTx} onCheck={() => void checkMintConfirmation()} onDismiss={() => setTxState(null)} />
      <div className="form-footer"><p><span className="status-dot" /> Structured manifest schema: cswap.rwa-manifest/v2</p><button type="submit" className="primary-button" disabled={submitting || txState?.status === "pending"}>{submitting ? "Authorizing files & mint…" : txState?.status === "pending" ? "Awaiting confirmation" : "Review and mint"} <span className="button-arrow">↗</span></button></div>
    </form>
  </section>;
}
