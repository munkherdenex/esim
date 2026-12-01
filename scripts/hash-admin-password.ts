import { createInterface } from 'node:readline/promises';
import { hashPassword } from '../src/server/admin/password';

async function main() {
  let password = process.argv[2];
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question('Admin password: ');
    rl.close();
  }
  if (!password || password.length < 12) {
    throw new Error('Use an admin password of at least 12 characters');
  }
  const hash = await hashPassword(password);
  console.info('\nAdd this to your .env:\n');
  console.info(`ADMIN_PASSWORD_HASH=${hash}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
