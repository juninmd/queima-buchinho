/** Tabelas da leva "retorno e progresso" (histórico de carga e preferências). Rollback: DROP TABLE exercise_load_log, user_prefs. */
export const extraMigrationQuery = `
  CREATE TABLE IF NOT EXISTS exercise_load_log (
    id SERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    exercise_key VARCHAR(60) NOT NULL,
    load_kg NUMERIC(6,2) NOT NULL,
    brasilia_date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );

  CREATE INDEX IF NOT EXISTS idx_exercise_load_log_lookup
    ON exercise_load_log (user_id, exercise_key, created_at DESC);

  CREATE TABLE IF NOT EXISTS user_prefs (
    user_id BIGINT PRIMARY KEY,
    water_goal_ml INTEGER NOT NULL DEFAULT 2000,
    wake_hour SMALLINT NOT NULL DEFAULT 7,
    sleep_hour SMALLINT NOT NULL DEFAULT 23,
    updated_at TIMESTAMPTZ DEFAULT NOW()
  );
`;
