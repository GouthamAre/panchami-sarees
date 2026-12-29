CREATE TABLE IF NOT EXISTS mail_sender (id INTEGER PRIMARY KEY, sender TEXT NOT NULL, sealed TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS mail_log (order_id TEXT NOT NULL, stage TEXT NOT NULL, outcome TEXT NOT NULL, updated TEXT NOT NULL, PRIMARY KEY(order_id,stage));
