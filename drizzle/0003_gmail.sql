CREATE TABLE IF NOT EXISTS gmail_link (id INTEGER PRIMARY KEY, pairing TEXT, expiry INTEGER, active TEXT, seen INTEGER, quota INTEGER);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS gmail_jobs (id TEXT PRIMARY KEY, oid TEXT NOT NULL, stage TEXT NOT NULL, data TEXT NOT NULL, lease TEXT, until_ms INTEGER DEFAULT 0, UNIQUE(oid,stage));
