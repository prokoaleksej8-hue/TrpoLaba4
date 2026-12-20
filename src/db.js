require('dotenv').config();
const { Pool } = require('pg');

const useSsl = Boolean(process.env.DATABASE_URL) || process.env.DB_SSL === 'true';
const sslConfig = useSsl ? { rejectUnauthorized: false } : false;

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: sslConfig })
  : new Pool({
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT || 5432),
      database: process.env.PGDATABASE || 'shield_archive',
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD,
      ssl: sslConfig,
    });

module.exports = pool;
