import { Pool } from 'pg';
import { logger } from '../utils/logger';
import { extraMigrationQuery } from './migrate.extra';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 10000,
});

const migrationQuery = `
  CREATE TABLE IF NOT EXISTS workout_logs (
    id SERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    brasilia_date DATE NOT NULL,
    trained BOOLEAN NOT NULL,
    user_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, brasilia_date)
  );

  CREATE TABLE IF NOT EXISTS user_metrics (
    id SERIAL PRIMARY KEY,
    user_id BIGINT,
    type VARCHAR(50),
    value NUMERIC,
    unit VARCHAR(20),
    brasilia_date VARCHAR(10),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_user_metrics_date
    ON user_metrics (user_id, brasilia_date, type);

  -- Últimos valores (peso/altura/gordura) sem varrer o histórico. Rollback: DROP INDEX idx_user_metrics_latest.
  CREATE INDEX IF NOT EXISTS idx_user_metrics_latest
    ON user_metrics (user_id, type, created_at DESC);

  CREATE TABLE IF NOT EXISTS daily_habits (
    id SERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    brasilia_date DATE NOT NULL,
    habit_key VARCHAR(50) NOT NULL,
    completed BOOLEAN DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, brasilia_date, habit_key)
  );

  CREATE INDEX IF NOT EXISTS idx_daily_habits_lookup
    ON daily_habits (user_id, brasilia_date);

  -- /pausar: dias sem cobrança que não quebram a sequência. Rollback: DROP TABLE bot_pauses.
  CREATE TABLE IF NOT EXISTS bot_pauses (
    id SERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL CHECK (end_date >= start_date),
    created_at TIMESTAMPTZ DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_bot_pauses_user_end
    ON bot_pauses (user_id, end_date);

  CREATE TABLE IF NOT EXISTS exercise_loads (
    user_id BIGINT NOT NULL,
    exercise_key VARCHAR(60) NOT NULL,
    load_kg NUMERIC(6,2) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, exercise_key)
  );

  CREATE TABLE IF NOT EXISTS ficha_sessions (
    id SERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    brasilia_date DATE NOT NULL,
    plan_key VARCHAR(40) NOT NULL,
    payload JSONB NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    cardio_done BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, brasilia_date)
  );

  ALTER TABLE ficha_sessions ADD COLUMN IF NOT EXISTS cardio_done BOOLEAN NOT NULL DEFAULT FALSE;

  -- App (PWA): inscrições Web Push. Rollback: DROP TABLE push_subscriptions.
  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id SERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    prefs JSONB NOT NULL DEFAULT '{"ficha":true,"agua":true,"refeicao":true,"fechamento":true}',
    created_at TIMESTAMPTZ DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user
    ON push_subscriptions (user_id);

  -- App nativo (Android/iOS): tokens FCM. Rollback: DROP TABLE device_tokens.
  CREATE TABLE IF NOT EXISTS device_tokens (
    id SERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token TEXT NOT NULL UNIQUE,
    platform TEXT NOT NULL,
    prefs JSONB NOT NULL DEFAULT '{"ficha":true,"agua":true,"refeicao":true,"fechamento":true}',
    created_at TIMESTAMPTZ DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_device_tokens_user
    ON device_tokens (user_id);

  -- Pareamento por QR code: códigos de uso único (5 min) e dispositivos pareados revogáveis.
  -- Só guardamos o hash SHA-256 dos segredos. Rollback: DROP TABLE paired_devices, pairing_codes.
  CREATE TABLE IF NOT EXISTS pairing_codes (
    code_hash CHAR(64) PRIMARY KEY,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS paired_devices (
    id SERIAL PRIMARY KEY,
    name VARCHAR(60) NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    last_used_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );
`;

async function migrate() {
  logger.info('🚀 Iniciando migração do banco de dados...');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(migrationQuery);
    await client.query(extraMigrationQuery);
    await client.query('COMMIT');
    logger.info('✅ Migração finalizada com sucesso!');
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('❌ Erro durante a migração:', error);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch((err) => {
  logger.error('💥 Erro fatal na migração:', err);
  process.exit(1);
});
