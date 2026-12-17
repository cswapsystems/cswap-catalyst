use aiken/collection/dict
use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use aiken/primitive/bytearray
use cardano/address.{Address}
use cardano/assets.{AssetName, PolicyId, quantity_of, tokens}
use cardano/transaction.{InlineDatum, OutputReference, Transaction}
use ebecca/types.{AssetClass, QuotePoolDatum}

pub type Action {
  IssueOrBurn
}

// Bind the identity to the reviewed pool and signing roles at issuance.
// Final LP exit must still work without either operator.
validator pool_identity(
  seed: OutputReference,
  name: AssetName,
  pool_address: Address,
  admin: VerificationKeyHash,
  batcher: VerificationKeyHash,
) {
  mint(_action: Action, policy: PolicyId, tx: Transaction) {
    expect [Pair(asset, amount)] = tokens(tx.mint, policy) |> dict.to_pairs()
    expect asset == name
    if amount == -1 {
      True
    } else {
      expect [output] = list.filter(tx.outputs, fn(o) {
        o.address == pool_address && quantity_of(o.value, policy, name) == 1
      })
      expect InlineDatum(raw) = output.datum
      expect pool: QuotePoolDatum = raw
      and {
        amount == 1,
        list.any(tx.inputs, fn(i) { i.output_reference == seed }),
        list.has(tx.extra_signatories, admin),
        bytearray.length(admin) == 28,
        bytearray.length(batcher) == 28,
        admin != batcher,
        pool.admin == admin,
        pool.batcher == batcher,
        pool.pool_token == AssetClass { policy_id: policy, asset_name: name },
        pool.prices == [],
        pool.total_lp_supply == 0,
        pool.inventory_count == 0,
        pool.inventory_cost == 0,
        pool.inventory_value == 0,
        pool.closing == None,
      }
    }
  }

  else(_) {
    fail
  }
}
