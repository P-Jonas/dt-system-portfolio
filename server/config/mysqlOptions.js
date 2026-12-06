const fs = require('node:fs');

module.exports = function connectionOptions(env = process.env) {
  const caPath = env.DB_SSL_CA_FILE;
  const port = Number(env.DB_PORT || 3306);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be a valid TCP port.');
  }
  if (env.DB_SSL_REQUIRED === 'true' && !caPath) {
    throw new Error('DB_SSL_CA_FILE is required when DB_SSL_REQUIRED=true.');
  }
  return {
    host: env.DB_HOST || 'localhost',
    port,
    ...(caPath && { ssl: {
      ca: fs.readFileSync(caPath),
      rejectUnauthorized: true,
      verifyIdentity: true,
    } }),
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'dt_system',
    connectTimeout: 10000,
    timezone: '+08:00',
  };
};
