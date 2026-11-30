BEGIN;
ALTER TABLE board_cards
  ADD COLUMN IF NOT EXISTS priority text CHECK (priority IN ('p1', 'p2', 'p3')),
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 8);
ALTER TABLE board_activity
  ADD COLUMN IF NOT EXISTS priority_changed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tags_changed boolean NOT NULL DEFAULT false;
COMMIT;
