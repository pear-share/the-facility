-- One row per visitor per case. A visitor who replays a case keeps their
-- first recorded answer, so the numbers count people, not replays.
-- No names, accounts or IP addresses are stored.
CREATE TABLE votes (
  id BIGSERIAL PRIMARY KEY,
  case_id TEXT NOT NULL,
  voter TEXT NOT NULL,
  first_choice SMALLINT NOT NULL CHECK (first_choice IN (0, 1)),
  final_choice SMALLINT NOT NULL CHECK (final_choice IN (0, 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (case_id, voter)
);

CREATE INDEX votes_case_idx ON votes (case_id);
