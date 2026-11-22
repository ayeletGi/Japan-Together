-- Our trip journal: a sentence or two on how a stop went, one per stop for each of us
-- (`<stop>:<who>`), see src/features/itinerary/StopJournal.tsx.
CREATE TABLE IF NOT EXISTS journal (key TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL, updated_by TEXT NOT NULL);
