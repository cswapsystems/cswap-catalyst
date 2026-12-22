import { isIpfsCid } from "@/lib/asset-upload";
import { gatewayHeaders, sniffGatewayMedia } from "@/lib/ipfs-content";
import { readLocalAsset } from "@/lib/local-asset-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const gateways = ["https://gateway.pinata.cloud/ipfs/", "https://ipfs.io/ipfs/", "https://dweb.link/ipfs/"];

export async function GET(_request: Request, context: RouteContext<"/api/ipfs/gateway/[cid]">) {
  const { cid } = await context.params;
  if (!isIpfsCid(cid)) return new Response("Invalid IPFS content identifier.", { status: 400 });

  try {
    const local = await readLocalAsset(cid);
    if (local) {
      return new Response(Buffer.from(local), { headers: gatewayHeaders(cid, sniffGatewayMedia(local)) });
    }
  } catch (error) {
    console.error("Local asset storage read failed:", error instanceof Error ? error.name : "unknown");
  }

  for (const gateway of gateways) {
    try {
      const response = await fetch(gateway + cid, { cache: "force-cache" });
      if (!response.ok) continue;
      // Upstream content type is attacker-controlled; inspect the returned bytes.
      const body = new Uint8Array(await response.arrayBuffer());
      return new Response(body, { headers: gatewayHeaders(cid, sniffGatewayMedia(body)) });
    } catch {
      // Try the next gateway; the CID makes every successful response immutable.
    }
  }
  return new Response("IPFS content is unavailable.", { status: 502 });
}
