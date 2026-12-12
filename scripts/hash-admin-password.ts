/**
 * Usage: npm run admin:hash -- "your-new-password"
 * Prints an ADMIN_PASSWORD_HASH value for .env. Wrap it in single quotes there.
 */
import { hashAdminPassword } from '../src/server/admin/password';

const password = process.argv[2];
if (!password || password.length < 12) {
  console.error('Provide a password of at least 12 characters: npm run admin:hash -- "..."');
  process.exit(1);
}

hashAdminPassword(password).then((hash) => {
  console.log(`ADMIN_PASSWORD_HASH='${hash}'`);
});
