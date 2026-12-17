import { chain } from "@/lib/cardano-network";
import { blockfrostPostLimit, blockfrostQuery, isAllowedBlockfrostRequest } from "@/lib/blockfrost-allowlist";
import { networkProviderUrl } from "@/lib/blockfrost-endpoint.mjs";
import { isTransactionMintsRequest } from "@/lib/chain-upstream";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function proxy(request: Request, context: RouteContext<"/api/blockfrost/[...path]">) {
  const { path } = await context.params;
  if (!isAllowedBlockfrostRequest(request.method, path)) return Response.json({ error: "Not found." }, { status: 404 });
  const projectId = process.env.BLOCKFROST_PROJECT_ID;
  if (!projectId) return Response.json({ error: "Cardano chain provider is not configured." }, { status: 503 });
  let body: ArrayBuffer | undefined;
  if (request.method === "POST") {
    const limit = blockfrostPostLimit(path);
    const declared = Number(request.headers.get("content-length"));
    if (!request.headers.has("content-length") || !Number.isSafeInteger(declared)) return Response.json({ error: "Content-Length is required." }, { status: 411 });
    if (declared > limit) return Response.json({ error: "Request body is too large." }, { status: 413 });
    body = await request.arrayBuffer();
    if (body.byteLength > limit) return Response.json({ error: "Request body is too large." }, { status: 413 });
  }
  let baseUrl: string;
  try { baseUrl = networkProviderUrl(process.env.BLOCKFROST_API_URL, chain); }
  catch { return Response.json({ error: "Chain provider URL is invalid." }, { status: 503 }); }
  const mintsRequest = isTransactionMintsRequest(path, request.method);
  const upstreamPath = mintsRequest ? ["txs", path[1], "cbor"] : path;
  const endpoint = `${baseUrl}/${upstreamPath.join("/")}${blockfrostQuery(new URL(request.url).searchParams)}`;
  try {
  const response = await fetch(endpoint, {
    redirect: "error",
    method: request.method,
    headers: {
      project_id: projectId,
      "content-type": request.headers.get("content-type") ?? "application/json",
    },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  if (mintsRequest && response.ok) {
    try {
      const { transactionMintsFromCbor } = await import("@/lib/transaction-mints");
      const payload: unknown = await response.json();
      const cbor = payload && typeof payload === "object" && "cbor" in payload ? payload.cbor : undefined;
      return Response.json(transactionMintsFromCbor(cbor));
    } catch (error) {
      console.error("Unable to decode transaction mints:", error instanceof Error ? error.message : String(error));
      return Response.json({ error: "Unable to decode transaction mints." }, { status: 502 });
    }
  }
  const headers = new Headers({ "content-type": response.headers.get("content-type") ?? "application/json" });
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) headers.set("retry-after", retryAfter);
  return new Response(await response.arrayBuffer(), { status: response.status, headers });
  } catch {
    return Response.json({ error: "Chain provider is temporarily unreachable. Retry shortly." }, { status: 503 });
  }
}

export const GET = proxy;
export const POST = proxy;
