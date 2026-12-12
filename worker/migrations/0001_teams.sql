CREATE TABLE teams (
  id TEXT PRIMARY KEY,
  owner_hash TEXT NOT NULL,
  leader TEXT NOT NULL,
  contact TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  campus TEXT NOT NULL,
  skills TEXT NOT NULL,
  goal TEXT NOT NULL,
  description TEXT NOT NULL,
  members INTEGER NOT NULL CHECK (members >= 1),
  capacity INTEGER NOT NULL CHECK (capacity BETWEEN 2 AND 30 AND capacity >= members),
  deadline TEXT NOT NULL,
  closed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX teams_owner ON teams(owner_hash, created_at DESC);
CREATE INDEX teams_recent ON teams(closed, created_at DESC);

CREATE TABLE applications (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  applicant_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  message TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending', 'accepted', 'declined')),
  created_at INTEGER NOT NULL,
  UNIQUE(team_id, applicant_hash)
);

CREATE INDEX applications_person ON applications(applicant_hash, created_at DESC);
CREATE INDEX applications_team ON applications(team_id, state);

CREATE VIEW roster AS
SELECT t.*,
  members + (SELECT count(*) FROM applications a WHERE a.team_id = t.id AND a.state = 'accepted') AS filled
FROM teams t;
