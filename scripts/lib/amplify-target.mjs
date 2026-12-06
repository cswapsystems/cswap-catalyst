// Amplify Hosting provides AWS_BRANCH for the Git branch being built. Keep
// Preprod and Mainnet publication separate even if an app-level variable is
// accidentally inherited by both branches.
export function amplifyTarget(branch, network) {
  if (branch === 'mainnet') {
    if (network !== 'mainnet') throw new Error('The mainnet Amplify branch requires NEXT_PUBLIC_CARDANO_NETWORK=mainnet.');
    return 'mainnet';
  }
  if (branch === 'preprod' || branch === 'main') {
    if (network !== 'preprod') throw new Error(`The ${branch} Amplify branch requires NEXT_PUBLIC_CARDANO_NETWORK=preprod.`);
    return 'preprod';
  }
  throw new Error(`Unsupported Amplify branch ${JSON.stringify(branch)}. Configure an explicit deployment target before publishing.`);
}
