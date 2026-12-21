import { provision } from './dist/identity.js';
import { db } from './dist/db.js';
const [login, workspace, role] = process.argv.slice(2);
try {
  await provision(login, process.env.INITIAL_PASSWORD, workspace, role);
} finally {
  await db.end();
}
