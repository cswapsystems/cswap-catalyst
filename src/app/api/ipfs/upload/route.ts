// Older clients must reload before minting with the new storage service.
export function POST() {
  return Response.json({ error: "IPFS uploads are disabled. Reload the mint page." }, { status: 410 });
}
