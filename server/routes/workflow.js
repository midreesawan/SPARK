'use strict';

const express = require('express');
const workflow = require('../lib/workflow');

const router = express.Router();

const VALID_AUDIENCES = new Set(['program-manager', 'scrutiny-officer', 'gm-seed', 'applicant']);

router.get('/submissions', (req, res) => {
  const { status, piEmail } = req.query;
  if (status && !workflow.STATUSES.includes(status)) {
    return res.status(400).json({ error: `Unknown status "${status}".` });
  }
  res.json(workflow.listSubmissions({ status, piEmail }));
});

router.get('/submissions/:ref', (req, res) => {
  const detail = workflow.getSubmissionDetail(req.params.ref);
  if (!detail) return res.status(404).json({ error: 'Submission not found.' });
  res.json(detail);
});

router.post('/submissions/:ref/assign', (req, res) => {
  const scrutinyOfficer = String(req.body?.scrutinyOfficer || '').trim();
  if (!scrutinyOfficer) return res.status(400).json({ error: '"scrutinyOfficer" is required.' });

  try {
    const updated = workflow.assignToScrutiny(req.params.ref, scrutinyOfficer);
    if (!updated) return res.status(404).json({ error: 'Submission not found.' });
    res.json(updated);
  } catch (err) {
    res.status(409).json({ error: err.message });
  }
});

router.post('/submissions/:ref/scrutiny', (req, res) => {
  const { reviewerName, decision, rejectionReason, comments } = req.body || {};
  if (!String(reviewerName || '').trim()) {
    return res.status(400).json({ error: '"reviewerName" is required.' });
  }

  try {
    const updated = workflow.submitScrutinyDecision(req.params.ref, {
      reviewerName: String(reviewerName).trim(),
      decision,
      rejectionReason,
      comments,
    });
    if (!updated) return res.status(404).json({ error: 'Submission not found.' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/notifications', (req, res) => {
  const audience = req.query.audience;
  if (!VALID_AUDIENCES.has(audience)) {
    return res.status(400).json({ error: `"audience" must be one of: ${[...VALID_AUDIENCES].join(', ')}` });
  }
  res.json(workflow.listNotifications(audience));
});

module.exports = router;
