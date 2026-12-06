const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const serverDir = path.resolve(__dirname, '..');
const database = `dt_stage_check_${randomBytes(8).toString('hex')}`;
const host = '127.0.0.1';
const port = 5011;
const origin = `http://${host}:${port}`;

async function main() {
  assert.ok(fs.existsSync(path.resolve(serverDir, '../client/build/index.html')),
    'Build the React client before running this check.');
  assert.ok(['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost'),
    'This rehearsal only runs against local MySQL.');

  const connection = await mysql.createConnection({
    host,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });
  let created = false;
  let server;
  try {
    await connection.query(`CREATE DATABASE \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    created = true;
    await connection.changeUser({ database });
    const schema = fs.readFileSync(path.join(serverDir, 'config/schema.sql'), 'utf8')
      .replace(/^CREATE DATABASE .*;\r?\nUSE dt_system;\r?\n/m, '');
    assert.doesNotMatch(schema, /^\s*(?:CREATE\s+(?:DATABASE|SCHEMA)|USE)\s/im,
      'Schema must not switch or create a database during this rehearsal.');
    await connection.query(schema);
    const adminPassword = randomBytes(24).toString('hex');
    await connection.execute("UPDATE users SET password = ? WHERE role = 'admin'",
      [await bcrypt.hash(adminPassword, 10)]);
    await connection.execute("UPDATE users SET is_active = 0 WHERE role IN ('staff', 'superadmin')");
    console.log(`Created temporary synthetic database: ${database}`);

    server = spawn(process.execPath, ['index.js'], {
      cwd: serverDir,
      env: { ...process.env, HOST: host, PORT: String(port), NODE_ENV: 'production',
        CLIENT_URL: origin, DB_HOST: host, DB_NAME: database, JWT_SECRET: randomBytes(32).toString('hex') },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    let output = '';
    const ready = new Promise((resolve, reject) => {
      server.once('error', reject);
      server.once('exit', code => reject(new Error(`Staging server exited: ${code}`)));
      server.stdout.on('data', chunk => {
        output = (output + chunk).slice(-4096);
        if (output.includes(`running on port ${port}`) && output.includes('MySQL connected successfully')) resolve();
      });
    });
    const timeout = setTimeout(() => server.kill(), 20000);
    try { await ready; } finally { clearTimeout(timeout); }

    for (const [url, status, type] of [['/track', 200, 'text/html'],
      ['/api/health', 200, 'application/json'], ['/api/not-a-route', 404, 'application/json']]) {
      const response = await fetch(origin + url, { signal: AbortSignal.timeout(5000) });
      assert.equal(response.status, status, url);
      assert.ok(response.headers.get('content-type')?.startsWith(type), url);
      await response.body.cancel();
      console.log(`PASS ${url} returns ${status} ${type}`);
    }

    const smoke = spawn(process.execPath, ['scripts/e2e-smoke.js'], {
      cwd: serverDir, env: { ...process.env, BASE_URL: origin, E2E_ADMIN_PASSWORD: adminPassword }, stdio: 'inherit',
    });
    const smokeTimeout = setTimeout(() => smoke.kill(), 60000);
    try {
      const [code] = await once(smoke, 'exit');
      assert.equal(code, 0, 'E2E smoke test failed');
    } finally {
      clearTimeout(smokeTimeout);
    }
  } finally {
    try {
      if (server && server.exitCode === null && server.signalCode === null) {
        const stopped = once(server, 'close');
        server.kill();
        await stopped;
      }
      if (created) {
        await connection.query(`DROP DATABASE \`${database}\``);
        console.log('Temporary database removed.');
      }
    } finally {
      await connection.end();
    }
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
