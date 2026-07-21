'use strict';

const REQUIRED_TEXT_FIELDS = [
  'projectTitle',
  'duration',
  'budget',
  'orgName',
  'orgAddress',
  'piName',
  'piPosition',
  'piDept',
  'piTel',
  'piEmail',
  'piCnic',
  'thematicAreas',
  'targetedChallenge',
  'stateOfArt',
  'competencies',
  'teamsProfile',
  'socioeconomicImpact',
  'piSigName',
  'piSigDesignation',
  'piSigDept',
  'piSigOrg',
  'piTypedSignature',
  'headSigName',
  'headSigOrg',
];

const WORD_LIMITS = {
  targetedChallenge: 250,
  stateOfArt: 750,
  competencies: 250,
  teamsProfile: 500,
  socioeconomicImpact: 300,
};

const REQUIRED_DECLARATIONS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function wordCount(text) {
  const trimmed = String(text || '').trim();
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
}

/**
 * Validates the submission body + uploaded files server-side.
 * Never trust the client-side checks alone — they can be bypassed.
 * Returns an array of human-readable problem strings; empty array means valid.
 */
function validateSubmission(fields, files) {
  const problems = [];

  for (const key of REQUIRED_TEXT_FIELDS) {
    if (!String(fields[key] || '').trim()) {
      problems.push(`"${key}" is required.`);
    }
  }

  if (fields.piEmail && !EMAIL_RE.test(fields.piEmail)) {
    problems.push('"piEmail" must be a valid email address.');
  }

  if (fields.budget !== undefined && fields.budget !== '') {
    const n = Number(fields.budget);
    if (!Number.isFinite(n) || n < 0) {
      problems.push('"budget" must be a non-negative number.');
    }
  }

  for (const [field, max] of Object.entries(WORD_LIMITS)) {
    const count = wordCount(fields[field]);
    if (count > max) {
      problems.push(`"${field}" exceeds the ${max}-word limit (has ${count} words).`);
    }
  }

  let declarations = [];
  try {
    declarations = JSON.parse(fields.declarations || '[]');
  } catch {
    problems.push('"declarations" must be a JSON array.');
  }
  const missingDeclarations = REQUIRED_DECLARATIONS.filter((d) => !declarations.includes(d));
  if (missingDeclarations.length) {
    problems.push('All declaration items (a-j) must be acknowledged.');
  }

  let collaborators = {};
  try {
    collaborators = JSON.parse(fields.collaborators || '{}');
  } catch {
    problems.push('"collaborators" must be a JSON object.');
  }
  for (const [category, rows] of Object.entries(collaborators)) {
    if (!Array.isArray(rows)) continue;
    rows.forEach((row, idx) => {
      if (!row.name || !row.name.trim()) {
        problems.push(`Collaborator #${idx + 1} in "${category}" is missing a name.`);
      }
      if (row.email && !EMAIL_RE.test(row.email)) {
        problems.push(`Collaborator #${idx + 1} in "${category}" has an invalid email.`);
      }
    });
  }

  const cvFiles = (files && files.cvFiles) || [];
  if (cvFiles.length === 0) {
    problems.push('At least one CV must be uploaded.');
  }

  const headStamp = (files && files.headStamp) || [];
  if (headStamp.length === 0) {
    problems.push('A scanned signature/stamp for the Head of Organization is required.');
  }

  return problems;
}

module.exports = { validateSubmission, wordCount, REQUIRED_TEXT_FIELDS, REQUIRED_DECLARATIONS };
