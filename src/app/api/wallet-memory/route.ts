import { createWalletMemoryStore } from "@/lib/wallet-memory-store";
import { isAllowedWalletMemoryOrigin, newWalletMemoryCookie, verifyWalletMemoryCookie, WALLET_MEMORY_COOKIE, walletMemoryInput, walletMemoryNetwork, walletMemoryPartition } from "@/lib/wallet-memory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };

function config() {
  const table = process.env.WALLET_MEMORY_TABLE_NAME;
  const secret = process.env.WALLET_MEMORY_COOKIE_SECRET;
  return table && secret && secret.length >= 32 ? { table, secret } : null;
}

function cookieValue(request: Request) {
  const cookie = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${WALLET_MEMORY_COOKIE}=`));
  return cookie ? cookie.slice(WALLET_MEMORY_COOKIE.length + 1) : null;
}

function sameOrigin(request: Request) {
  return isAllowedWalletMemoryOrigin(request.headers.get("origin"), request.url, process.env.WALLET_MEMORY_ALLOWED_ORIGINS);
}

function unavailable() { return Response.json({ error: "Wallet memory is not configured." }, { status: 503, headers: noStore }); }
function failed() { return Response.json({ error: "Wallet memory is temporarily unavailable." }, { status: 503, headers: noStore }); }

export async function GET(request: Request) {
  const settings = config();
  if (!settings) return Response.json({ configured: false, wallets: [] }, { headers: noStore });
  const id = verifyWalletMemoryCookie(cookieValue(request), settings.secret);
  if (!id) return Response.json({ configured: true, wallets: [] }, { headers: noStore });
  try {
    const wallets = await createWalletMemoryStore(settings.table).list(walletMemoryPartition(id, walletMemoryNetwork()));
    return Response.json({ configured: true, wallets }, { headers: noStore });
  } catch { return failed(); }
}

export async function POST(request: Request) {
  const settings = config();
  if (!settings) return unavailable();
  if (!sameOrigin(request) || request.headers.get("content-type")?.split(";")[0] !== "application/json") return Response.json({ error: "Invalid request origin or content type." }, { status: 403, headers: noStore });
  const body = await request.json().catch(() => null);
  const wallet = walletMemoryInput(body, walletMemoryNetwork());
  if (!wallet) return Response.json({ error: "Invalid wallet details." }, { status: 400, headers: noStore });
  const existing = verifyWalletMemoryCookie(cookieValue(request), settings.secret);
  const token = existing ? null : newWalletMemoryCookie(settings.secret);
  const id = existing ?? verifyWalletMemoryCookie(token, settings.secret)!;
  try {
    const saved = await createWalletMemoryStore(settings.table).remember(walletMemoryPartition(id, walletMemoryNetwork()), wallet);
    if (!saved) return Response.json({ error: "Remove a remembered wallet before adding another." }, { status: 409, headers: noStore });
    const headers = new Headers(noStore);
    const secure = new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
    if (token) headers.set("Set-Cookie", `${WALLET_MEMORY_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/api/wallet-memory; Max-Age=7776000${secure ? "; Secure" : ""}`);
    return Response.json({ wallet: saved }, { headers });
  } catch { return failed(); }
}

export async function DELETE(request: Request) {
  const settings = config();
  if (!settings) return unavailable();
  if (!sameOrigin(request) || request.headers.get("content-type")?.split(";")[0] !== "application/json") return Response.json({ error: "Invalid request origin or content type." }, { status: 403, headers: noStore });
  const id = verifyWalletMemoryCookie(cookieValue(request), settings.secret);
  if (!id) return Response.json({ wallets: [] }, { headers: noStore });
  const wallet = walletMemoryInput(await request.json().catch(() => null), walletMemoryNetwork());
  if (!wallet) return Response.json({ error: "Invalid wallet details." }, { status: 400, headers: noStore });
  try {
    const store = createWalletMemoryStore(settings.table);
    const partition = walletMemoryPartition(id, walletMemoryNetwork());
    await store.forget(partition, wallet.key, wallet.address);
    return Response.json({ wallets: await store.list(partition) }, { headers: noStore });
  } catch { return failed(); }
}
