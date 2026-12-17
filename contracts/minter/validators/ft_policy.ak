use aiken/collection/list
use aiken/crypto.{ScriptHash}
use cardano/address
use cardano/assets
use cardano/assets.{AssetName, PolicyId, Value, from_asset}
use cardano/transaction
use cardano/transaction.{Input, OutputReference, Transaction, Output, NoDatum, InlineDatum}

pub type VaultDatum {
  owner: address.Address,
  nft_policy: PolicyId,
  nft_name: AssetName,
  ft_policy: PolicyId,
  ft_name: AssetName,
  total_fractions: Int,
  seed: OutputReference,
}

// One-shot mint for the full fraction supply; burns require the matching vault input.
pub type FtRedeemer {
  Mint { total_fractions: Int, ft_name: AssetName }
  Burn { ft_name: AssetName }
}

// Ensure the seed UTxO is consumed to authorize the one-shot mint.
fn has_input(tx: Transaction, oref: OutputReference) -> Bool {
  list.any(tx.inputs, fn(i) { i.output_reference == oref })
}

fn has_matching_vault_output(
  tx: Transaction,
  policy_id: PolicyId,
  vault_script: ScriptHash,
  ft_name: AssetName,
  total_fractions: Int,
  seed: OutputReference,
  original_policy: PolicyId,
  original_name: AssetName,
) -> Bool {
  list.any(tx.outputs, fn(o) {
    when o.datum is {
      InlineDatum(raw_datum) -> {
        expect d: VaultDatum = raw_datum
        d.ft_policy == policy_id
          && d.ft_name == ft_name
          && d.total_fractions == total_fractions
          && d.seed == seed
          && d.nft_policy == original_policy
          && d.nft_name == original_name
          && assets.quantity_of(o.value, d.nft_policy, d.nft_name) == 1
          && when o.address.payment_credential is {
            address.Script(script_hash) -> script_hash == vault_script
            _ -> False
          }
      }
      _ -> False
    }
  })
}

// Commit the original asset and supply in the policy. A lookalike datum
// at the public vault address must never authorize a smaller burn.
validator ft_oneshot(
  seed: OutputReference,
  vault_script: ScriptHash,
  original_policy: PolicyId,
  original_name: AssetName,
  supply: Int,
) {
  mint(redeemer: FtRedeemer, policy_id: PolicyId, self: Transaction) {
    when redeemer is {
      Mint { total_fractions, ft_name } ->
        supply > 0 && total_fractions == supply && original_policy != #""
          && has_input(self, seed)
          && self.mint == from_asset(policy_id, ft_name, total_fractions)
          && has_matching_vault_output(
            self,
            policy_id,
            vault_script,
            ft_name,
            total_fractions,
            seed,
            original_policy,
            original_name,
          )

      Burn { ft_name } ->
        supply > 0
          && self.mint == from_asset(policy_id, ft_name, -supply)
          && list.any(self.inputs, fn(input) {
            let o = input.output
            when o.address.payment_credential is {
              address.Script(hash) ->
                hash == vault_script && when o.datum is {
                  InlineDatum(raw) -> {
                    expect d: VaultDatum = raw
                    d.ft_policy == policy_id && d.ft_name == ft_name
                      && d.total_fractions == supply && d.seed == seed
                      && d.nft_policy == original_policy && d.nft_name == original_name
                      && assets.quantity_of(o.value, original_policy, original_name) == 1
                  }
                  _ -> False
                }
              _ -> False
            }
          })
    }
  }

  else(_) {
    fail
  }
}

// ------------------------------------------------------------
// Tests for ft_policy
// ------------------------------------------------------------

const policy_id: PolicyId =
  #"88888888888888888888888888888888888888888888888888888888"

const nft_policy: PolicyId =
  #"99999999999999999999999999999999999999999999999999999999"

const ft_name: AssetName = "FT"
const nft_name: AssetName = "NFT"


const vault_script_hash: ScriptHash =
  #"cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd"

const seed_ref: OutputReference =
  OutputReference {
    transaction_id: #"0101010101010101010101010101010101010101010101010101010101010101",
    output_index: 0,
  }

fn dummy_address() -> address.Address {
  address.Address {
    payment_credential: address.VerificationKey(
      #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    ),
    stake_credential: None,
  }
}

fn dummy_script_address() -> address.Address {
  address.Address {
    payment_credential: address.Script(
      #"cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd",
    ),
    stake_credential: None,
  }
}

fn mk_vault_datum_with_seed(
  total_fractions: Int,
  seed: OutputReference,
) -> VaultDatum {
  VaultDatum {
    owner: dummy_address(),
    nft_policy,
    nft_name,
    ft_policy: policy_id,
    ft_name,
    total_fractions,
    seed,
  }
}

fn mk_vault_datum(total_fractions: Int) -> VaultDatum {
  mk_vault_datum_with_seed(total_fractions, seed_ref)
}

fn vault_output_with_seed(
  total_fractions: Int,
  seed: OutputReference,
) -> Output {
  Output {
    address: dummy_script_address(),
    value: assets.from_lovelace(2_000_000) |> assets.add(nft_policy, nft_name, 1),
    datum: InlineDatum(mk_vault_datum_with_seed(total_fractions, seed)),
    reference_script: None,
  }
}

fn vault_output(total_fractions: Int) -> Output {
  vault_output_with_seed(total_fractions, seed_ref)
}

fn mk_input(oref: OutputReference) -> Input {
  Input {
    output_reference: oref,
    output: Output {
      address: dummy_address(),
      value: assets.from_lovelace(2_000_000),
      datum: NoDatum,
      reference_script: None,
    },
  }
}

fn mk_tx(inputs: List<Input>, outputs: List<Output>, mint: Value) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    inputs,
    outputs,
    mint,
  }
}

test mint_ok() {
  let mint_value = from_asset(policy_id, ft_name, 1_000)
  let tx = mk_tx([mk_input(seed_ref)], [vault_output(1_000)], mint_value)

  ft_oneshot.mint(
    seed_ref,
    vault_script_hash,
    nft_policy, nft_name, 1_000,
    Mint { total_fractions: 1_000, ft_name },
    policy_id,
    tx,
  )
}

test mint_fails_without_seed_returns_false() {
  let mint_value = from_asset(policy_id, ft_name, 1_000)
  let tx = mk_tx([], [vault_output(1_000)], mint_value)

  ft_oneshot.mint(
    seed_ref,
    vault_script_hash,
    nft_policy, nft_name, 1_000,
    Mint { total_fractions: 1_000, ft_name },
    policy_id,
    tx,
  )
    == False
}

test mint_fails_seed_mismatch_returns_false() {
  let wrong_seed =
    OutputReference {
      transaction_id: #"0202020202020202020202020202020202020202020202020202020202020202",
      output_index: 0,
    }
  let mint_value = from_asset(policy_id, ft_name, 1_000)
  let tx = mk_tx(
    [mk_input(seed_ref)],
    [vault_output_with_seed(1_000, wrong_seed)],
    mint_value,
  )

  ft_oneshot.mint(
    seed_ref,
    vault_script_hash,
    nft_policy, nft_name, 1_000,
    Mint { total_fractions: 1_000, ft_name },
    policy_id,
    tx,
  )
    == False
}

test mint_fails_wrong_amount_returns_false() {
  let mint_value = from_asset(policy_id, ft_name, 999)
  let tx = mk_tx([mk_input(seed_ref)], [vault_output(1_000)], mint_value)

  ft_oneshot.mint(
    seed_ref,
    vault_script_hash,
    nft_policy, nft_name, 1_000,
    Mint { total_fractions: 1_000, ft_name },
    policy_id,
    tx,
  )
    == False
}

test mint_fails_without_vault_nft_returns_false() {
  let mint_value = from_asset(policy_id, ft_name, 1_000)
  let out =
    Output {
      address: dummy_script_address(),
      value: assets.from_lovelace(2_000_000),
      datum: InlineDatum(mk_vault_datum(1_000)),
      reference_script: None,
    }
  let tx = mk_tx([mk_input(seed_ref)], [out], mint_value)

  ft_oneshot.mint(
    seed_ref,
    vault_script_hash,
    nft_policy, nft_name, 1_000,
    Mint { total_fractions: 1_000, ft_name },
    policy_id,
    tx,
  )
    == False
}

test mint_fails_datum_supply_mismatch_returns_false() {
  let mint_value = from_asset(policy_id, ft_name, 1_000)
  let tx = mk_tx([mk_input(seed_ref)], [vault_output(999)], mint_value)

  ft_oneshot.mint(
    seed_ref,
    vault_script_hash,
    nft_policy, nft_name, 1_000,
    Mint { total_fractions: 1_000, ft_name },
    policy_id,
    tx,
  )
    == False
}

test mint_fails_wrong_vault_script_hash_returns_false() {
  let mint_value = from_asset(policy_id, ft_name, 1_000)
  let tx = mk_tx([mk_input(seed_ref)], [vault_output(1_000)], mint_value)

  ft_oneshot.mint(
    seed_ref,
    #"efefefefefefefefefefefefefefefefefefefefefefefefefefefef",
    nft_policy, nft_name, 1_000,
    Mint { total_fractions: 1_000, ft_name },
    policy_id,
    tx,
  )
    == False
}

fn burn(inputs: List<Input>, amount: Int) -> Bool {
  let tx = mk_tx(inputs, [], from_asset(policy_id, ft_name, amount))
  ft_oneshot.mint(seed_ref, vault_script_hash, nft_policy, nft_name, 1_000, Burn { ft_name }, policy_id, tx)
}

fn locked(total: Int) -> Input {
  Input { output_reference: OutputReference { ..seed_ref, output_index: 1 }, output: vault_output(total) }
}

test full_burn_with_vault() { burn([locked(1_000)], -1_000) }
test standalone_burn_rejected() { !burn([], -1_000) }
test partial_burn_rejected() { !burn([locked(1_000)], -999) }
test spoofed_supply_rejected() { !burn([locked(10)], -10) }
test wrong_vault_rejected() { !burn([mk_input(seed_ref)], -1_000) }
test positive_burn_rejected() { !burn([locked(1_000)], 1_000) }
