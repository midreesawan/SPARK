'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const db = require('./db');

const DATA_DIR = path.join(__dirname, '..', 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

// Reference numbers are random, not sequential — sequential IDs would let
// anyone enumerate other applicants' submissions by guessing nearby numbers.
const REF_RE = /^SPARK-\d{4}-[0-9A-F]{8}$/;

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const referenceExistsStmt = db.prepare('SELECT 1 FROM submissions WHERE reference_number = ?');

const insertSubmissionStmt = db.prepare(`
  INSERT INTO submissions (
    reference_number, submitted_at, project_title, duration, budget, org_name, org_address,
    pi_name, pi_position, pi_dept, pi_tel, pi_email, pi_cnic, thematic_areas,
    targeted_challenge, state_of_art, competencies, teams_profile, socioeconomic_impact,
    pi_sig_name, pi_sig_designation, pi_sig_dept, pi_sig_org, pi_typed_signature,
    head_sig_name, head_sig_org, declarations_json, collaborators_json, files_json
  ) VALUES (
    @reference_number, @submitted_at, @project_title, @duration, @budget, @org_name, @org_address,
    @pi_name, @pi_position, @pi_dept, @pi_tel, @pi_email, @pi_cnic, @thematic_areas,
    @targeted_challenge, @state_of_art, @competencies, @teams_profile, @socioeconomic_impact,
    @pi_sig_name, @pi_sig_designation, @pi_sig_dept, @pi_sig_org, @pi_typed_signature,
    @head_sig_name, @head_sig_org, @declarations_json, @collaborators_json, @files_json
  )
`);

function uploadsDir(referenceNumber) {
  if (!REF_RE.test(referenceNumber)) {
    throw new Error('Invalid reference number format');
  }
  return path.join(UPLOADS_DIR, referenceNumber);
}

function generateReferenceNumber() {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 5; attempt++) {
    const token = crypto.randomBytes(4).toString('hex').toUpperCase();
    const ref = `SPARK-${year}-${token}`;
    if (!referenceExistsStmt.get(ref) && !fs.existsSync(path.join(UPLOADS_DIR, ref))) return ref;
  }
  throw new Error('Could not generate a unique reference number, please retry.');
}

function saveSubmission(referenceNumber, record) {
  insertSubmissionStmt.run({
    reference_number: referenceNumber,
    submitted_at: record.submittedAt,
    project_title: record.fields.projectTitle,
    duration: record.fields.duration,
    budget: Number(record.fields.budget),
    org_name: record.fields.orgName,
    org_address: record.fields.orgAddress,
    pi_name: record.fields.piName,
    pi_position: record.fields.piPosition,
    pi_dept: record.fields.piDept,
    pi_tel: record.fields.piTel,
    pi_email: record.fields.piEmail,
    pi_cnic: record.fields.piCnic,
    thematic_areas: record.fields.thematicAreas,
    targeted_challenge: record.fields.targetedChallenge,
    state_of_art: record.fields.stateOfArt,
    competencies: record.fields.competencies,
    teams_profile: record.fields.teamsProfile,
    socioeconomic_impact: record.fields.socioeconomicImpact,
    pi_sig_name: record.fields.piSigName,
    pi_sig_designation: record.fields.piSigDesignation,
    pi_sig_dept: record.fields.piSigDept,
    pi_sig_org: record.fields.piSigOrg,
    pi_typed_signature: record.fields.piTypedSignature,
    head_sig_name: record.fields.headSigName,
    head_sig_org: record.fields.headSigOrg,
    declarations_json: JSON.stringify(record.declarations),
    collaborators_json: JSON.stringify(record.collaborators),
    files_json: JSON.stringify(record.files),
  });
}

function removeUploads(referenceNumber) {
  fs.rmSync(uploadsDir(referenceNumber), { recursive: true, force: true });
}

module.exports = { generateReferenceNumber, uploadsDir, saveSubmission, removeUploads };
