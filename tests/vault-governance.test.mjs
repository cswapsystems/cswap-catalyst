import test from "node:test";
import assert from "node:assert/strict";
import * as t from "@lucid-evolution/lucid";
import { marketAddressData } from "../src/lib/marketplace.ts";
import blueprint from "../contracts/minter/plutus.json" with { type: "json" };

test("compiled vault requires the full original supply and no administrator", async () => {
  const nft = "ab".repeat(28) + "01";
  const user = t.generateEmulatorAccount({ lovelace: 200_000_000n, [nft]: 1n });
  const emulator = new t.Emulator([user]);
  const lucid = await t.Lucid(emulator, "Preprod");
  lucid.selectWallet.fromSeed(user.seedPhrase);
  async function submit(builder) {
    const tx = await builder.complete();
    await (await tx.sign.withWallet().complete()).submit();
    emulator.awaitBlock(1);
  }
  const code = title => blueprint.validators.find(v => v.title === title).compiledCode;
  const vault = { type: "PlutusV3", script: code("vault.vault.spend") };
  const address = t.validatorToAddress("Preprod", vault);
  const source = await lucid.utxoByUnit(nft);
  const seed = new t.Constr(0, [source.txHash, BigInt(source.outputIndex)]);
  const supply = 100n, name = "02";
  const policy = { type: "PlutusV3", script: t.applyParamsToScript(code("ft_policy.ft_oneshot.mint"),
    [seed, t.validatorToScriptHash(vault), nft.slice(0, 56), nft.slice(56), supply]) };
  const id = t.mintingPolicyToId(policy), unit = id + name;
  const data = (index, fields = []) => t.Data.to(new t.Constr(index, fields));
  const datum = data(0, [marketAddressData(t, user.address), nft.slice(0, 56), nft.slice(56), id, name, supply, seed]);
  await submit(lucid.newTx().collectFrom([source])
    .mintAssets({ [unit]: supply }, data(0, [supply, name])).attach.MintingPolicy(policy)
    .pay.ToContract(address, { kind: "inline", value: datum }, { lovelace: 3_000_000n, [nft]: 1n }));
  const locked = await lucid.utxoByUnit(nft);
  assert.equal(locked.address, address);
  const burn = amount => lucid.newTx().mintAssets({ [unit]: -amount }, data(1, [name])).attach.MintingPolicy(policy);
  const redeem = (amount, redeemer) => burn(amount).collectFrom([locked], redeemer)
    .attach.SpendingValidator(vault).pay.ToAddress(user.address, { [nft]: 1n }).addSigner(user.address);
  await assert.rejects(() => burn(supply).complete());
  await assert.rejects(() => redeem(99n, data(0)).complete());
  await assert.rejects(() => redeem(99n, data(1, [99n])).complete());
  await submit(redeem(supply, data(0)));
  assert.equal((await lucid.utxoByUnit(nft)).address, user.address);
  assert.equal((await lucid.utxosAt(address)).length, 0);
});
