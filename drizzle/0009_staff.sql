CREATE TABLE IF NOT EXISTS staff_accounts (
 username TEXT PRIMARY KEY, password TEXT NOT NULL, rights TEXT NOT NULL, approved INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS staff_sessions (
 token TEXT PRIMARY KEY, username TEXT NOT NULL, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS staff_by_user ON staff_sessions(username);
