-- A finished day's final weather (Open-Meteo), by date. The Worker saves it itself once the day
-- has ended in Japan (its hourly cron, worker/index.ts), so every phone shows it without asking.
CREATE TABLE IF NOT EXISTS day_weather (key TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL);
