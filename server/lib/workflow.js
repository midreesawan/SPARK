'use strict';

const db = require('./db');

// Internal lifecycle for the PC (Project Concept) stage only — FP/PP stage
// workflows are out of scope for this prototype slice. See PROTOTYPE_NOTES.md.
const STATUSES = ['Submitted', 'Assigned to Scrutiny', 'Scrutiny Accepted', 'Scrutiny Rejected'];

const LIST_COLUMNS = `
  id, reference_number, submitted_at, project_title, duration, budget,
  org_name, pi_name, pi_email, thematic_areas, status, assigned_scrutiny_officer
`;

const listSubmissionsStmt = db.prepare(`SELECT ${LIST_COLUMNS} FROM submissions ORDER BY submitted_at DESC`);
const listByEmailStmt = db.prepare(
  `SELECT ${LIST_COLUMNS} FROM submissions WHERE pi_email = ? ORDER BY submitted_at DESC`
);
const listByStatusStmt = db.prepare(`SELECT ${LIST_COLUMNS} FROM submissions WHERE status = ? ORDER BY submitted_at DESC`);
const getByRefStmt = db.prepare('SELECT * FROM submissions WHERE reference_number = ?');

const assignStmt = db.prepare(
  "UPDATE submissions SET status = 'Assigned to Scrutiny', assigned_scrutiny_officer = ? WHERE reference_number = ?"
);

const scrutinyDecisionStmt = db.prepare(
  'UPDATE submissions SET status = ? WHERE reference_number = ?'
);

const insertScrutinyReviewStmt = db.prepare(`
  INSERT INTO scrutiny_reviews (submission_id, reviewer_name, decision, rejection_reason, comments, reviewed_at)
  VALUES (@submission_id, @reviewer_name, @decision, @rejection_reason, @comments, @reviewed_at)
`);

const listScrutinyReviewsStmt = db.prepare(
  'SELECT * FROM scrutiny_reviews WHERE submission_id = ? ORDER BY reviewed_at DESC'
);

const insertNotificationStmt = db.prepare(`
  INSERT INTO notifications (audience, submission_reference, title, message, created_at)
  VALUES (@audience, @submission_reference, @title, @message, @created_at)
`);

const listNotificationsStmt = db.prepare(
  'SELECT * FROM notifications WHERE audience = ? ORDER BY created_at DESC LIMIT 50'
);

function toSummary(row) {
  return {
    referenceNumber: row.reference_number,
    submittedAt: row.submitted_at,
    projectTitle: row.project_title,
    duration: row.duration,
    budget: row.budget,
    orgName: row.org_name,
    piName: row.pi_name,
    piEmail: row.pi_email,
    thematicAreas: row.thematic_areas,
    status: row.status,
    assignedScrutinyOfficer: row.assigned_scrutiny_officer,
  };
}

function listSubmissions({ status, piEmail } = {}) {
  let rows;
  if (piEmail) rows = listByEmailStmt.all(piEmail);
  else if (status) rows = listByStatusStmt.all(status);
  else rows = listSubmissionsStmt.all();
  return rows.map(toSummary);
}

function getSubmissionDetail(referenceNumber) {
  const row = getByRefStmt.get(referenceNumber);
  if (!row) return null;
  return {
    ...toSummary(row),
    orgAddress: row.org_address,
    piPosition: row.pi_position,
    piDept: row.pi_dept,
    piTel: row.pi_tel,
    piCnic: row.pi_cnic,
    targetedChallenge: row.targeted_challenge,
    stateOfArt: row.state_of_art,
    competencies: row.competencies,
    teamsProfile: row.teams_profile,
    socioeconomicImpact: row.socioeconomic_impact,
    piSigName: row.pi_sig_name,
    piSigDesignation: row.pi_sig_designation,
    piSigDept: row.pi_sig_dept,
    piSigOrg: row.pi_sig_org,
    headSigName: row.head_sig_name,
    headSigOrg: row.head_sig_org,
    declarations: JSON.parse(row.declarations_json || '[]'),
    collaborators: JSON.parse(row.collaborators_json || '{}'),
    files: JSON.parse(row.files_json || '{}'),
    scrutinyReviews: listScrutinyReviewsStmt.all(row.id),
  };
}

function notify(audience, submissionReference, title, message) {
  insertNotificationStmt.run({
    audience,
    submission_reference: submissionReference,
    title,
    message,
    created_at: new Date().toISOString(),
  });
}

function listNotifications(audience) {
  return listNotificationsStmt.all(audience);
}

function assignToScrutiny(referenceNumber, scrutinyOfficer) {
  const row = getByRefStmt.get(referenceNumber);
  if (!row) return null;
  if (row.status !== 'Submitted') {
    throw new Error(`Cannot assign a proposal in status "${row.status}".`);
  }
  assignStmt.run(scrutinyOfficer, referenceNumber);
  notify(
    'scrutiny-officer',
    referenceNumber,
    'New Project Concept assigned',
    `${row.project_title} (${referenceNumber}) was assigned to you by the Program Manager for scrutiny review.`
  );
  notify(
    'applicant',
    referenceNumber,
    'Your proposal is under scrutiny',
    `${row.project_title} (${referenceNumber}) has been assigned to a Scrutiny Officer for review.`
  );
  return getSubmissionDetail(referenceNumber);
}

function submitScrutinyDecision(referenceNumber, { reviewerName, decision, rejectionReason, comments }) {
  const row = getByRefStmt.get(referenceNumber);
  if (!row) return null;
  if (row.status !== 'Assigned to Scrutiny') {
    throw new Error(`Cannot submit a scrutiny decision for a proposal in status "${row.status}".`);
  }
  if (!['Accept', 'Reject'].includes(decision)) {
    throw new Error('"decision" must be "Accept" or "Reject".');
  }
  if (decision === 'Reject' && !String(rejectionReason || '').trim()) {
    throw new Error('A rejection reason is required when rejecting a proposal.');
  }

  const newStatus = decision === 'Accept' ? 'Scrutiny Accepted' : 'Scrutiny Rejected';
  scrutinyDecisionStmt.run(newStatus, referenceNumber);
  insertScrutinyReviewStmt.run({
    submission_id: row.id,
    reviewer_name: reviewerName,
    decision,
    rejection_reason: rejectionReason || null,
    comments: comments || null,
    reviewed_at: new Date().toISOString(),
  });

  notify(
    'program-manager',
    referenceNumber,
    `Scrutiny ${decision === 'Accept' ? 'accepted' : 'rejected'} a proposal`,
    `${row.project_title} (${referenceNumber}) was ${decision === 'Accept' ? 'accepted' : 'rejected'} by ${reviewerName}.`
  );
  notify(
    'applicant',
    referenceNumber,
    decision === 'Accept' ? 'Your proposal passed scrutiny' : 'Your proposal was not accepted',
    decision === 'Accept'
      ? `${row.project_title} (${referenceNumber}) passed scrutiny review and will proceed to the next stage.`
      : `${row.project_title} (${referenceNumber}) was rejected at scrutiny. Reason: ${rejectionReason}`
  );
  if (decision === 'Accept') {
    notify(
      'gm-seed',
      referenceNumber,
      'Proposal cleared scrutiny',
      `${row.project_title} (${referenceNumber}) passed scrutiny and is ready for the next stage.`
    );
  }

  return getSubmissionDetail(referenceNumber);
}

module.exports = {
  STATUSES,
  listSubmissions,
  getSubmissionDetail,
  assignToScrutiny,
  submitScrutinyDecision,
  listNotifications,
  notify,
};
