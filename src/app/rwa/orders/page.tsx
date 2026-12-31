import MarketplaceWorkbench from "../../_components/marketplace-workbench";
import { embeddedRwaRoutes } from "@/lib/rwa-routes";

export default function RwaOrdersPage() {
  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">Real World Assets · Orders</span>
          <h1>Your listings and requests</h1>
          <p>Edit or cancel direct listings and manage pending Instant Sell requests signed by your wallet.</p>
        </div>
      </section>
      <MarketplaceWorkbench ownerOnly routes={embeddedRwaRoutes} />
    </>
  );
}
