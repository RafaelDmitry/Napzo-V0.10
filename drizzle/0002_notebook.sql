CREATE TABLE IF NOT EXISTS notebook (
  owner TEXT NOT NULL,
  category TEXT NOT NULL,
  entry TEXT NOT NULL,
  payload TEXT NOT NULL,
  modified INTEGER NOT NULL,
  PRIMARY KEY (owner, category, entry)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS notebook_order ON notebook(owner, category, modified DESC);
