'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const SUBMISSIONS_DIR = path.join(DATA_DIR, 'submissions');

// Reference numbers are random, not sequential — sequential IDs would let
// anyone enumerate other applicants' submissions by guessing nearby numbers.
const REF_RE = /^SPARK-\d{4}-[0-9A-F]{8}$/;

fs.mkdirSync(SUBMISSIONS_DIR, { recursive: true });

function submissionDir(referenceNumber) {
  if (!REF_RE.test(referenceNumber)) {
    throw new Error('Invalid reference number format');
  }
  return path.join(SUBMISSIONS_DIR, referenceNumber);
}

function generateReferenceNumber() {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 5; attempt++) {
    const token = crypto.randomBytes(4).toString('hex').toUpperCase();
    const ref = `SPARK-${year}-${token}`;
    if (!fs.existsSync(path.join(SUBMISSIONS_DIR, ref))) return ref;
  }
  throw new Error('Could not generate a unique reference number, please retry.');
}

function saveSubmission(referenceNumber, data) {
  const dir = submissionDir(referenceNumber);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'submission.json'), JSON.stringify(data, null, 2));
}

function removeSubmission(referenceNumber) {
  fs.rmSync(submissionDir(referenceNumber), { recursive: true, force: true });
}

module.exports = { generateReferenceNumber, submissionDir, saveSubmission, removeSubmission };
