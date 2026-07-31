'use strict';

const path = require('path');
const express = require('express');
const helmet = require('helmet');

const submissionsRouter = require('./routes/submissions');
const workflowRouter = require('./routes/workflow');

const app = express();
const PORT = process.env.PORT || 4000;
const ROOT_DIR = path.join(__dirname, '..');

app.use(helmet({ contentSecurityPolicy: false }));

// Multer parses the multipart submission POST itself, so JSON parsing is
// scoped to the workflow routes (assign/scrutiny-decision) to avoid interfering.
app.use('/api/submissions', submissionsRouter);
app.use('/api', express.json(), workflowRouter);

app.use(express.static(ROOT_DIR));

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`SPARK Project Concept form + API listening on http://localhost:${PORT}`);
});
