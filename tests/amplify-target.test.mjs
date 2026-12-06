import assert from 'node:assert/strict';
import { test } from 'node:test';
import { amplifyTarget } from '../scripts/lib/amplify-target.mjs';

test('only the dedicated mainnet branch selects the mainnet build', () => {
  assert.equal(amplifyTarget('mainnet', 'mainnet'), 'mainnet');
  assert.throws(() => amplifyTarget('mainnet', 'preprod'), /requires NEXT_PUBLIC_CARDANO_NETWORK=mainnet/);
});

test('main and preprod cannot inherit mainnet configuration', () => {
  assert.equal(amplifyTarget('main', 'preprod'), 'preprod');
  assert.equal(amplifyTarget('preprod', 'preprod'), 'preprod');
  assert.throws(() => amplifyTarget('main', 'mainnet'), /requires NEXT_PUBLIC_CARDANO_NETWORK=preprod/);
  assert.throws(() => amplifyTarget('preprod', 'mainnet'), /requires NEXT_PUBLIC_CARDANO_NETWORK=preprod/);
});

test('unknown or absent branches do not publish', () => {
  assert.throws(() => amplifyTarget(undefined, 'preprod'), /Unsupported Amplify branch/);
  assert.throws(() => amplifyTarget('feature/mainnet', 'mainnet'), /Unsupported Amplify branch/);
});
