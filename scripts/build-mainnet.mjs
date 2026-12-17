if (process.env.NEXT_PUBLIC_CARDANO_NETWORK !== 'mainnet') throw new Error('Mainnet builds require NEXT_PUBLIC_CARDANO_NETWORK=mainnet.');
throw new Error('Mainnet publication is blocked pending reviewed deployment manifests and end-to-end acceptance tests.');
