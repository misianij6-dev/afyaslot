'use strict';
/* npm run db:setup — creates the database and tables, and fills an empty database with the demo clinic. */
const path = require('path');
try { process.loadEnvFile(path.join(__dirname, '..', '.env')); } catch (e) { /* no .env file */ }
const db = require('./db');
const sql = require('./sql');

db.load()
  .then(async () => {
    const c = sql.config();
    console.log(`Database "${c.database}" is ready on ${c.host}:${c.port}.`);
    await sql.close();
    process.exit(0);
  })
  .catch((e) => {
    console.error(`Could not set up MySQL: ${e.code || ''} ${e.message}`);
    process.exit(1);
  });
