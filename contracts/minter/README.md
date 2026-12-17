# CSWAP RWA minting and fractionalization

Each new vault records the owner, original NFT policy and name, fraction
policy and name, original supply and seed. The minting policy commits to
the seed, vault script hash, NFT policy and name, and supply in that order.

Redemption consumes the matching vault and burns every original fraction
in the same transaction. The NFT goes to a public key address. There is no
recovery signer. A lost fraction can permanently lock the NFT.

The previous eight-field Preprod vaults retain their old validator. Keep
the previous client and scripts available until those positions are closed.
