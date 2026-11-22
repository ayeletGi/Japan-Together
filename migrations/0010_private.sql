-- One person's private purchases, kept per code (`/api/private`, see worker/index.ts): never in the
-- open changes or the shared history, so only the code that saved them can read them.
CREATE TABLE IF NOT EXISTS private_items (who TEXT NOT NULL, key TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (who, key));
