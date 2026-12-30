CREATE TABLE IF NOT EXISTS shop_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS shop_limits (key TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS shop_sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS shop_audit (at INTEGER NOT NULL, action TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS checkout_receipts (token TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, oid TEXT NOT NULL UNIQUE, created INTEGER NOT NULL);
