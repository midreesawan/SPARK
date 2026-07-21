'use strict';

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');

const { validateSubmission } = require('../lib/validate');
const { generateReferenceNumber, submissionDir, saveSubmission, removeSubmission } = require('../lib/storage');

const router = express.Router();

const ALLOWED_CV_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const ALLOWED_STAMP_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg']);

function sanitizeFilename(name) {
  const base = path.basename(String(name || 'file')).replace(/[^a-zA-Z0-9._-]/g, '_');
  return (base || 'file').slice(-150);
}

const storage = multer.diskStorage({
  destination(req, file, cb) {
    try {
      const dir = path.join(submissionDir(req.referenceNumber), 'uploads');
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    } catch (err) {
      cb(err);
    }
  },
  filename(req, file, cb) {
    cb(null, `${crypto.randomBytes(6).toString('hex')}-${sanitizeFilename(file.originalname)}`);
  },
});

function fileFilter(req, file, cb) {
  if (file.fieldname === 'cvFiles' && !ALLOWED_CV_TYPES.has(file.mimetype)) {
    return cb(new Error('CV files must be PDF, DOC, or DOCX.'));
  }
  if (file.fieldname === 'headStamp' && !ALLOWED_STAMP_TYPES.has(file.mimetype)) {
    return cb(new Error('Stamp/signature must be PDF, PNG, or JPG.'));
  }
  cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024, files: 11 },
}).fields([
  { name: 'cvFiles', maxCount: 10 },
  { name: 'headStamp', maxCount: 1 },
]);

router.post('/', (req, res) => {
  // Assigned up front so multer's diskStorage destination() has somewhere to write to.
  req.referenceNumber = generateReferenceNumber();

  upload(req, res, (err) => {
    if (err) {
      removeSubmission(req.referenceNumber);
      return res.status(400).json({ error: err.message });
    }

    const fields = req.body;
    const files = req.files || {};

    const problems = validateSubmission(fields, files);
    if (problems.length) {
      removeSubmission(req.referenceNumber);
      return res.status(422).json({ error: 'Validation failed', problems });
    }

    let declarations = [];
    let collaborators = {};
    try {
      declarations = JSON.parse(fields.declarations || '[]');
      collaborators = JSON.parse(fields.collaborators || '{}');
    } catch {
      removeSubmission(req.referenceNumber);
      return res.status(400).json({ error: 'Malformed declarations/collaborators payload.' });
    }

    const record = {
      referenceNumber: req.referenceNumber,
      submittedAt: new Date().toISOString(),
      fields: { ...fields },
      declarations,
      collaborators,
      files: {
        cvFiles: (files.cvFiles || []).map((f) => ({
          originalName: f.originalname,
          storedAs: f.filename,
          size: f.size,
        })),
        headStamp: (files.headStamp || []).map((f) => ({
          originalName: f.originalname,
          storedAs: f.filename,
          size: f.size,
        })),
      },
    };
    delete record.fields.declarations;
    delete record.fields.collaborators;

    saveSubmission(req.referenceNumber, record);

    res.status(201).json({ referenceNumber: req.referenceNumber, submittedAt: record.submittedAt });
  });
});

module.exports = router;
