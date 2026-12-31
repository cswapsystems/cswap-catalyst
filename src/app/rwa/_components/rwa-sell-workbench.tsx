"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { LucidEvolution } from "@lucid-evolution/lucid";
import { lucidNetwork } from "@/lib/cardano-network";
import { assetMediaUrl } from "@/lib/asset-uri";
import { formatWalletAda, summarizeWalletAssets, type WalletAsset, type WalletHoldings } from "@/lib/wallet-assets";
import { assetDisplayName, cachedAssetName, loadAssetNames, rememberAssetName } from "@/lib/asset-display-name";
import { marketplaceDeployment } from "@/lib/protocol/marketplace-deployment";
import { dexDeployment } from "@/lib/deployments";
import { assetDetailHref, embeddedRwaRoutes } from "@/lib/rwa-routes";
import PortfolioSale from "../../_components/portfolio-sale";
import { useWallet } from "../../_components/wallet-context";

type LoadResult = { owner: string; wallet: LucidEvolution; revision: number; holdings: WalletHoldings | null; error: string };
type AssetPreview = { image: string | null; description: string };
type DataConstr = { index: number; fields: unknown[] };
type FractionVaultLink = { originalUnit: string; totalFractions: bigint; vaultAddress: string };
type FractionAsset = { asset: WalletAsset; link: FractionVaultLink };

function metadataText(value: unknown): string {
  return Array.isArray(value) ? value.filter((part): part is string => typeof part === "string").join("") : typeof value === "string" ? value : "";
}

function previewMetadata(value: unknown): AssetPreview {
  const metadata = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return { image: assetMediaUrl(metadata.image), description: metadataText(metadata.description) };
}

function asConstr(value: unknown): DataConstr {
  if (typeof value !== "object" || value === null || !("index" in value) || !("fields" in value)) throw new Error("Malformed vault datum.");
  const candidate = value as { index: unknown; fields: unknown };
  if (typeof candidate.index !== "number" || !Array.isArray(candidate.fields)) throw new Error("Malformed vault datum.");
  return { index: candidate.index, fields: candidate.fields };
}

async function loadFractionVaultLinks(lucid: LucidEvolution): Promise<Map<string, FractionVaultLink>> {
  const response = await fetch("/api/fractionalize-blueprint", { cache: "no-store" });
  const blueprint = (await response.json()) as { vaultCompiledCode?: string; error?: string };
  if (!response.ok || !blueprint.vaultCompiledCode) throw new Error(blueprint.error ?? "Fractionalization validator unavailable.");
  const tools = await import("@lucid-evolution/lucid");
  const vaultAddress = tools.validatorToAddress(lucidNetwork, { type: "PlutusV3", script: blueprint.vaultCompiledCode });
  const links = new Map<string, FractionVaultLink>();
  for (const utxo of await lucid.utxosAt(vaultAddress)) {
    if (!utxo.datum) continue;
    try {
      const root = asConstr(tools.Data.from(utxo.datum));
      if (
        root.index === 0 &&
        root.fields.length === 8 &&
        typeof root.fields[2] === "string" &&
        typeof root.fields[3] === "string" &&
        typeof root.fields[4] === "string" &&
        typeof root.fields[5] === "string" &&
        typeof root.fields[6] === "bigint"
      ) {
        links.set(root.fields[4] + root.fields[5], { originalUnit: root.fields[2] + root.fields[3], totalFractions: root.fields[6], vaultAddress });
      }
    } catch {
      // Ignore unrelated outputs at the vault address.
    }
  }
  return links;
}

function formatTokenQuantity(quantity: bigint): string {
  return new Intl.NumberFormat("en-US").format(quantity);
}

function SellableAssetRow({
  asset,
  preview,
  fractionLink,
  onList,
}: {
  asset: WalletAsset;
  preview?: AssetPreview;
  fractionLink?: FractionVaultLink;
  onList: (asset: WalletAsset) => void;
}) {
  return (
    <li className="wallet-asset-row">
      <div className="wallet-asset-thumbnail">
        {preview?.image ? <Image src={preview.image} alt="" width={72} height={72} unoptimized /> : <span aria-hidden="true">{fractionLink ? "ƒ" : "RWA"}</span>}
      </div>
      <div className="wallet-asset-info">
        <h3>{asset.name}</h3>
        <span>Policy ID</span>
        <code>{asset.policyId}</code>
        <span>Asset name (hex)</span>
        <code>{asset.nameHex || "Empty asset name"}</code>
        {fractionLink && (
          <div className="wallet-fraction-origin">
            <span>Linked through active vault</span>
            <Link href={assetDetailHref(embeddedRwaRoutes, fractionLink.originalUnit)}>View original asset ↗</Link>
            <small>{formatTokenQuantity(fractionLink.totalFractions)} total fractions</small>
          </div>
        )}
        {preview?.description && <p className="wallet-asset-description">{preview.description}</p>}
      </div>
      <div className="wallet-asset-quantity">
        <span>Quantity · base units</span>
        <strong>{formatTokenQuantity(asset.quantity)}</strong>
      </div>
      <div className="wallet-asset-actions wallet-asset-actions-direct">
        <span className="wallet-asset-actions-label">Actions</span>
        <Link className="wallet-asset-action" href={assetDetailHref(embeddedRwaRoutes, asset.unit)} aria-label={"Inspect " + asset.name}>
          Inspect asset <span aria-hidden="true">↗</span>
        </Link>
        <button className="wallet-asset-action wallet-asset-action-primary" type="button" onClick={() => onList(asset)}>
          Sell / List
        </button>
      </div>
    </li>
  );
}

export default function RwaSellWorkbench() {
  const { lucid, address, status, error: connectionError, connect } = useWallet();
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);
  const [search, setSearch] = useState("");
  const [listingAsset, setListingAsset] = useState<WalletAsset | null>(null);
  const [assetPreviews, setAssetPreviews] = useState<Record<string, AssetPreview>>({});
  const [assetNames, setAssetNames] = useState<Record<string, string>>({});
  const [fractionLinks, setFractionLinks] = useState<Map<string, FractionVaultLink>>(() => new Map());

  const connected = status === "connected" && Boolean(address && lucid);
  const current = connected && result?.owner === address && result.wallet === lucid && result.revision === revision ? result : null;
  const loading = connected && !current;
  const holdings = current?.holdings;

  const sellableAssets = useMemo(
    () =>
      (holdings?.assets ?? [])
        .filter((asset) => asset.unit !== marketplaceDeployment.pool.lpToken && asset.policyId !== dexDeployment.lpPolicyId)
        .map((asset) => ({
          ...asset,
          name: assetDisplayName(asset.unit, asset.name, assetNames, fractionLinks.get(asset.unit)?.originalUnit),
        })),
    [assetNames, fractionLinks, holdings]
  );

  const visibleAssets = useMemo(() => {
    const query = search.trim().toLowerCase();
    return sellableAssets.filter((asset) => !query || asset.name.toLowerCase().includes(query) || asset.unit.includes(query));
  }, [search, sellableAssets]);

  const grouped = useMemo(() => {
    const originals: WalletAsset[] = [];
    const fractions: FractionAsset[] = [];
    for (const asset of visibleAssets) {
      const link = fractionLinks.get(asset.unit);
      if (link) fractions.push({ asset, link });
      else originals.push(asset);
    }
    return { originals, fractions };
  }, [fractionLinks, visibleAssets]);

  useEffect(() => {
    if (!lucid || !address || status !== "connected") {
      setFractionLinks(new Map());
      return;
    }
    let cancelled = false;
    void loadFractionVaultLinks(lucid)
      .then((links) => {
        if (!cancelled) setFractionLinks(links);
      })
      .catch(() => {
        if (!cancelled) setFractionLinks(new Map());
      });
    return () => {
      cancelled = true;
    };
  }, [address, lucid, revision, status]);

  useEffect(() => {
    if (!lucid || !address || status !== "connected") return;
    let cancelled = false;
    async function load(wallet: LucidEvolution) {
      try {
        if ((await wallet.wallet().address()) !== address) throw new Error("Your wallet account changed. Disconnect and reconnect to load the current account.");
        const utxos = await wallet.wallet().getUtxos();
        if ((await wallet.wallet().address()) !== address) throw new Error("Your wallet account changed while loading. Disconnect and reconnect.");
        if (!cancelled) setResult({ owner: address, wallet, revision, holdings: summarizeWalletAssets(utxos), error: "" });
      } catch (cause) {
        if (!cancelled) setResult({ owner: address, wallet, revision, holdings: null, error: cause instanceof Error ? cause.message : "Unable to read wallet assets. Try refreshing." });
      }
    }
    void load(lucid);
    return () => {
      cancelled = true;
    };
  }, [address, lucid, revision, status]);

  useEffect(() => {
    let cancelled = false;
    const units = holdings?.assets.map((asset) => asset.unit) ?? [];
    if (units.length === 0) {
      setAssetPreviews({});
      setAssetNames({});
      return;
    }
    setAssetNames((currentNames) => ({
      ...currentNames,
      ...Object.fromEntries(units.map((unit) => [unit, cachedAssetName(unit)]).filter(([, name]) => Boolean(name))),
    }));
    void Promise.all(
      units.map(async (assetUnit) => {
        try {
          const response = await fetch("/api/blockfrost/assets/" + encodeURIComponent(assetUnit), { cache: "force-cache" });
          if (!response.ok) return null;
          const asset = (await response.json()) as { onchain_metadata?: unknown };
          return [assetUnit, previewMetadata(asset.onchain_metadata), rememberAssetName(assetUnit, asset.onchain_metadata)] as const;
        } catch {
          return null;
        }
      })
    ).then((results) => {
      if (!cancelled) {
        setAssetPreviews(Object.fromEntries(results.filter((item): item is readonly [string, AssetPreview, string] => item !== null).map(([unit, preview]) => [unit, preview])));
        setAssetNames((currentNames) => ({
          ...currentNames,
          ...Object.fromEntries(
            results
              .filter((item): item is readonly [string, AssetPreview, string] => item !== null && Boolean(item[2]))
              .map(([unit, , name]) => [unit, name])
          ),
        }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [holdings]);

  useEffect(() => {
    const originalUnits = [...new Set([...fractionLinks.values()].map((link) => link.originalUnit))];
    if (!originalUnits.length) return;
    let cancelled = false;
    void loadAssetNames(originalUnits).then((names) => {
      if (!cancelled) setAssetNames((currentNames) => ({ ...currentNames, ...names }));
    });
    return () => {
      cancelled = true;
    };
  }, [fractionLinks]);

  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">Real World Assets · Sell</span>
          <h1>List or sell your assets</h1>
          <p>Select any RWA or fractional token from your connected wallet to create a fixed-price Marketplace listing or submit an Instant Sell request.</p>
        </div>
      </section>

      <div className="rwa-sell-callout">
        <span>
          <strong>Looking to mint, fractionalize, or trade on the Fraction DEX?</strong> Those lifecycle tools live on the full CSWAP Catalyst platform.
        </span>
        <a href={embeddedRwaRoutes.catalystHome} target="_blank" rel="noreferrer">
          Open Full Catalyst Platform ↗
        </a>
      </div>

      <section className="wallet-assets-board" aria-labelledby="rwa-sell-title">
        <div className="section-heading">
          <div>
            <span className="section-kicker">Wallet holdings</span>
            <h2 id="rwa-sell-title">Choose an asset to sell</h2>
          </div>
          {connected && (
            <button className="primary-button" type="button" disabled={loading} onClick={() => setRevision((value) => value + 1)}>
              {loading ? "Loading…" : "Refresh assets"}
            </button>
          )}
        </div>

        {!connected && (
          <div className="wallet-assets-empty">
            <h3>{status === "connecting" ? "Connecting to wallet…" : "Connect your wallet to list an asset"}</h3>
            <p>Reads your wallet’s native tokens so you can create a Direct Listing or Instant Sell request. No signature is requested until you submit a listing.</p>
            <button className="primary-button" type="button" disabled={status === "connecting"} onClick={() => void connect()}>
              {status === "connecting" ? "Connecting…" : "Connect wallet"}
            </button>
            {connectionError && (
              <p role="alert" className="form-message error-message">
                {connectionError}
              </p>
            )}
          </div>
        )}

        {connected && (
          <p className="wallet-assets-address">
            <strong>Connected address</strong>
            <code>{address}</code>
          </p>
        )}
        {loading && (
          <p className="wallet-assets-empty" role="status">
            Reading assets from your wallet…
          </p>
        )}
        {current?.error && (
          <p className="form-message error-message" role="alert">
            {current.error}
          </p>
        )}

        {holdings && (
          <>
            <dl className="wallet-assets-summary">
              <div>
                <dt>ADA in wallet</dt>
                <dd>
                  {formatWalletAda(holdings.lovelace)} <span>ADA</span>
                </dd>
              </div>
              <div>
                <dt>Listable tokens</dt>
                <dd>{sellableAssets.length.toLocaleString("en-US")}</dd>
              </div>
              <div>
                <dt>Active listings</dt>
                <dd>
                  <Link href={embeddedRwaRoutes.orders}>Manage listings ↗</Link>
                </dd>
              </div>
            </dl>

            {sellableAssets.length > 0 && (
              <label className="field wallet-assets-search">
                <span className="field-label">Search your tokens</span>
                <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Asset name, policy ID, or full asset ID" />
              </label>
            )}

            {sellableAssets.length === 0 ? (
              <div className="wallet-assets-empty">
                <h3>No listable native tokens in this wallet</h3>
                <p>Tokens received, bought, or minted into this wallet will appear here. Use Refresh assets after a recent transaction confirms.</p>
              </div>
            ) : visibleAssets.length === 0 ? (
              <p className="wallet-assets-empty">No assets match your search.</p>
            ) : (
              <div className="wallet-assets-groups">
                <section className="wallet-assets-group" aria-labelledby="rwa-sell-originals">
                  <div className="wallet-assets-group-heading">
                    <div>
                      <span className="section-kicker">Direct holdings</span>
                      <h3 id="rwa-sell-originals">RWA &amp; other native tokens</h3>
                    </div>
                    <span>{grouped.originals.length.toLocaleString("en-US")}</span>
                  </div>
                  {grouped.originals.length ? (
                    <ul className="wallet-assets-list">
                      {grouped.originals.map((asset) => (
                        <SellableAssetRow key={asset.unit} asset={asset} preview={assetPreviews[asset.unit]} onList={setListingAsset} />
                      ))}
                    </ul>
                  ) : (
                    <p className="wallet-assets-empty wallet-assets-list-empty">No matching native tokens.</p>
                  )}
                </section>

                {grouped.fractions.length > 0 && (
                  <section className="wallet-assets-group" aria-labelledby="rwa-sell-fractions">
                    <div className="wallet-assets-group-heading">
                      <div>
                        <span className="section-kicker">Vault-linked holdings</span>
                        <h3 id="rwa-sell-fractions">Fractional tokens</h3>
                      </div>
                      <span>{grouped.fractions.length.toLocaleString("en-US")}</span>
                    </div>
                    <ul className="wallet-assets-list">
                      {grouped.fractions.map(({ asset, link }) => (
                        <SellableAssetRow key={asset.unit} asset={asset} preview={assetPreviews[asset.unit]} fractionLink={link} onList={setListingAsset} />
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {listingAsset && (
        <PortfolioSale
          asset={listingAsset}
          routes={embeddedRwaRoutes}
          onClose={() => setListingAsset(null)}
          onConfirmed={() => setRevision((value) => value + 1)}
        />
      )}
    </>
  );
}
