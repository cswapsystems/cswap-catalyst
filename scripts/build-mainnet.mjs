// Do not publish the existing Preprod app under a mainnet hostname. The
// contracts, manifests, network-aware wallet and transaction paths are not yet
// configured for mainnet. This gate must be replaced only alongside reviewed
// mainnet deployment identities and end-to-end acceptance tests.
if (process.env.NEXT_PUBLIC_CARDANO_NETWORK !== 'mainnet') throw new Error('Mainnet builds require NEXT_PUBLIC_CARDANO_NETWORK=mainnet.');
throw new Error('Mainnet publication is blocked: mainnet deployment manifests and network-aware signing paths have not been implemented. Do not point Amplify at Preprod identities.');
