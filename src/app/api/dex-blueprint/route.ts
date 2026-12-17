import { dexDeployment } from "@/lib/deployments";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const blueprint = JSON.parse(await readFile(path.join(process.cwd(), "contracts", "dex", "plutus.json"), "utf8")) as { validators: { title: string; compiledCode: string }[] };
  const deployment = dexDeployment;
  return Response.json({ validators: Object.fromEntries(blueprint.validators.map((validator) => [validator.title, validator.compiledCode])), deployment });
}
