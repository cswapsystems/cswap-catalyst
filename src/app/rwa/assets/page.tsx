import AssetBrowser from "../../_components/asset-browser";
import { assetBrowserStyles } from "../../_components/asset-platform";
import { embeddedRwaRoutes } from "@/lib/rwa-routes";

export default async function RwaAssetsPage({ searchParams }: { searchParams: Promise<{ asset?: string }> }) {
  const query = await searchParams;
  const initialAssetId = typeof query.asset === "string" ? query.asset : "";
  return (
    <>
      <style>{assetBrowserStyles}</style>
      <section className="hero">
        <div>
          <span className="eyebrow">Real World Assets · Metadata</span>
          <h1>Asset metadata &amp; attestation</h1>
          <p>Inspect the on-chain record, CIP-25 metadata, and public files attached to an RWA token.</p>
        </div>
      </section>
      <AssetBrowser key={initialAssetId} initialAssetId={initialAssetId} routes={embeddedRwaRoutes} />
    </>
  );
}
