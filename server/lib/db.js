'use strict';

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'spark.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS submissions (
    id                    INTEGER PRIMARY KEY AUTOINCREMENT,
    reference_number      TEXT NOT NULL UNIQUE,
    submitted_at          TEXT NOT NULL,

    project_title         TEXT NOT NULL,
    duration              TEXT NOT NULL,
    budget                REAL NOT NULL,
    org_name              TEXT NOT NULL,
    org_address           TEXT NOT NULL,

    pi_name               TEXT NOT NULL,
    pi_position           TEXT NOT NULL,
    pi_dept               TEXT NOT NULL,
    pi_tel                TEXT NOT NULL,
    pi_email              TEXT NOT NULL,
    pi_cnic               TEXT NOT NULL,
    thematic_areas        TEXT NOT NULL,

    targeted_challenge    TEXT NOT NULL,
    state_of_art          TEXT NOT NULL,
    competencies          TEXT NOT NULL,
    teams_profile         TEXT NOT NULL,
    socioeconomic_impact  TEXT NOT NULL,

    pi_sig_name           TEXT NOT NULL,
    pi_sig_designation    TEXT NOT NULL,
    pi_sig_dept           TEXT NOT NULL,
    pi_sig_org            TEXT NOT NULL,
    pi_typed_signature    TEXT NOT NULL,
    head_sig_name         TEXT NOT NULL,
    head_sig_org          TEXT NOT NULL,

    declarations_json     TEXT NOT NULL,
    collaborators_json    TEXT NOT NULL,
    files_json            TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_submissions_submitted_at ON submissions (submitted_at);

  CREATE TABLE IF NOT EXISTS scrutiny_reviews (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    submission_id     INTEGER NOT NULL REFERENCES submissions(id),
    reviewer_name     TEXT NOT NULL,
    decision          TEXT NOT NULL CHECK (decision IN ('Accept', 'Reject')),
    rejection_reason  TEXT,
    comments          TEXT,
    reviewed_at       TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_scrutiny_reviews_submission ON scrutiny_reviews (submission_id);

  CREATE TABLE IF NOT EXISTS notifications (
    id                    INTEGER PRIMARY KEY AUTOINCREMENT,
    audience              TEXT NOT NULL,
    submission_reference  TEXT,
    title                 TEXT NOT NULL,
    message               TEXT NOT NULL,
    created_at            TEXT NOT NULL,
    read                  INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_notifications_audience ON notifications (audience, created_at);
`);

// better-sqlite3 has no ALTER TABLE ADD COLUMN IF NOT EXISTS, so columns added
// after the table already existed on disk are migrated in by hand here. Safe
// to run on every boot: each ALTER only fires if the column is still missing.
const existingColumns = new Set(db.prepare('PRAGMA table_info(submissions)').all().map((c) => c.name));
if (!existingColumns.has('status')) {
  db.exec("ALTER TABLE submissions ADD COLUMN status TEXT NOT NULL DEFAULT 'Submitted'");
}
if (!existingColumns.has('assigned_scrutiny_officer')) {
  db.exec('ALTER TABLE submissions ADD COLUMN assigned_scrutiny_officer TEXT');
}

module.exports = db;
