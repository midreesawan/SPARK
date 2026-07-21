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
`);

module.exports = db;
