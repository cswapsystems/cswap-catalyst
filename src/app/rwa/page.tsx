import MarketplaceWorkbench from "../_components/marketplace-workbench";
import { embeddedRwaRoutes } from "@/lib/rwa-routes";

export default function RwaMarketplacePage() {
  return <MarketplaceWorkbench routes={embeddedRwaRoutes} />;
}
