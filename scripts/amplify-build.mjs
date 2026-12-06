import { spawnSync } from 'node:child_process';
import { amplifyTarget } from './lib/amplify-target.mjs';

const target = amplifyTarget(process.env.AWS_BRANCH, process.env.NEXT_PUBLIC_CARDANO_NETWORK);
const result = spawnSync('npm', ['run', `build:${target}`], { stdio: 'inherit', env: process.env });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
