(() => {
  'use strict';

  const DRAFT_KEY = 'spark-project-concept-draft-v1';
  const form = document.getElementById('sparkForm');

  document.getElementById('year').textContent = new Date().getFullYear();

  /* ============================================================
     Mobile nav toggle
     ============================================================ */
  const navToggle = document.getElementById('navToggle');
  const sectionNav = document.getElementById('sectionNav');
  navToggle.addEventListener('click', () => {
    const open = sectionNav.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', String(open));
  });
  sectionNav.addEventListener('click', (e) => {
    if (e.target.tagName === 'A') {
      sectionNav.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  });

  /* ============================================================
     Scrollspy for section nav
     ============================================================ */
  const navLinks = Array.from(document.querySelectorAll('.section-nav a'));
  const sections = navLinks
    .map((a) => document.querySelector(a.getAttribute('href')))
    .filter(Boolean);

  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = `#${entry.target.id}`;
        navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === id));
      });
    },
    { rootMargin: '-140px 0px -60% 0px', threshold: 0.01 }
  );
  sections.forEach((s) => spy.observe(s));

  /* ============================================================
     Word-limited textareas
     ============================================================ */
  function wordCount(text) {
    const trimmed = text.trim();
    return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
  }

  document.querySelectorAll('.word-limited').forEach((wrap) => {
    const max = parseInt(wrap.dataset.maxWords, 10);
    const textarea = wrap.querySelector('textarea');
    const countEl = wrap.querySelector('.word-count .count');

    const update = () => {
      const count = wordCount(textarea.value);
      countEl.textContent = count;
      wrap.classList.toggle('over-limit', count > max);
    };
    textarea.addEventListener('input', update);
    update();
  });

  /* ============================================================
     Collaborator rows (repeatable groups)
     ============================================================ */
  const rowTemplate = document.getElementById('collaboratorRowTemplate');
  const INTERNATIONAL_CATEGORIES = new Set(['academic-intl', 'industrial-intl', 'consultancy']);

  function addCollaboratorRow(category) {
    const container = document.getElementById(`rows-${category}`);
    const emptyHint = document.querySelector(`[data-empty-for="${category}"]`);
    const fragment = rowTemplate.content.cloneNode(true);
    const row = fragment.querySelector('.collaborator-row');

    row.dataset.category = category;

    if (INTERNATIONAL_CATEGORIES.has(category)) {
      row.querySelectorAll('[data-field-group]').forEach((el) => (el.hidden = false));
    }

    row.querySelector('.collaborator-row__remove').addEventListener('click', () => {
      row.remove();
      toggleEmptyHint(category);
    });

    container.appendChild(row);
    toggleEmptyHint(category);
    row.querySelector('input,select,textarea')?.focus();
  }

  function toggleEmptyHint(category) {
    const container = document.getElementById(`rows-${category}`);
    const emptyHint = document.querySelector(`[data-empty-for="${category}"]`);
    if (emptyHint) emptyHint.classList.toggle('is-hidden', container.children.length > 0);
  }

  document.querySelectorAll('[data-add-collaborator]').forEach((btn) => {
    btn.addEventListener('click', () => addCollaboratorRow(btn.dataset.addCollaborator));
  });

  function collectCollaborators(category) {
    const container = document.getElementById(`rows-${category}`);
    return Array.from(container.children).map((row) => {
      const data = {};
      row.querySelectorAll('[data-field]').forEach((input) => {
        data[input.dataset.field] = input.value;
      });
      return data;
    });
  }

  /* ============================================================
     File uploads (CV dropzone + generic file inputs)
     ============================================================ */
  const cvDropzone = document.getElementById('cvDropzone');
  const cvInput = document.getElementById('cvUpload');
  const cvFileList = document.getElementById('cvFileList');
  let cvFiles = [];

  function renderCvFiles() {
    cvFileList.innerHTML = '';
    cvFiles.forEach((file, index) => {
      const li = document.createElement('li');
      const sizeKb = Math.round(file.size / 1024);
      li.innerHTML = `<span>${escapeHtml(file.name)} &middot; ${sizeKb}&nbsp;KB</span>`;
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'file-remove';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () => {
        cvFiles.splice(index, 1);
        renderCvFiles();
      });
      li.appendChild(removeBtn);
      cvFileList.appendChild(li);
    });
  }

  function addCvFiles(fileListLike) {
    Array.from(fileListLike).forEach((file) => cvFiles.push(file));
    renderCvFiles();
  }

  cvDropzone.addEventListener('click', () => cvInput.click());
  cvDropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      cvInput.click();
    }
  });
  cvInput.addEventListener('change', () => addCvFiles(cvInput.files));

  ['dragenter', 'dragover'].forEach((evt) =>
    cvDropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      cvDropzone.classList.add('is-dragover');
    })
  );
  ['dragleave', 'drop'].forEach((evt) =>
    cvDropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      cvDropzone.classList.remove('is-dragover');
    })
  );
  cvDropzone.addEventListener('drop', (e) => addCvFiles(e.dataTransfer.files));

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /* ============================================================
     Draft autosave (localStorage) — file inputs are not persisted
     ============================================================ */
  const draftStatusEl = document.getElementById('draftStatus');

  function serializeForm() {
    const data = {};
    form.querySelectorAll('input, textarea, select').forEach((el) => {
      if (el.type === 'file' || el.name === 'declaration') return;
      if (!el.name && !el.id) return;
      const key = el.name || el.id;
      data[key] = el.value;
    });
    data.declarations = Array.from(form.querySelectorAll('input[name="declaration"]:checked')).map((c) => c.value);
    data.collaborators = {
      'academic-national': collectCollaborators('academic-national'),
      'academic-intl': collectCollaborators('academic-intl'),
      'industrial-national': collectCollaborators('industrial-national'),
      'industrial-intl': collectCollaborators('industrial-intl'),
      consultancy: collectCollaborators('consultancy'),
    };
    data.cvFileNames = cvFiles.map((f) => f.name);
    return data;
  }

  function saveDraft(silent) {
    const data = serializeForm();
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data }));
    draftStatusEl.textContent = `Saved ${new Date().toLocaleTimeString()}`;
    if (!silent) showAlert('success', 'Draft saved on this device.');
  }

  function loadDraft() {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    const { data, savedAt } = parsed;
    if (!data) return;

    Object.entries(data).forEach(([key, value]) => {
      if (['declarations', 'collaborators', 'cvFileNames'].includes(key)) return;
      const el = form.querySelector(`[name="${key}"], #${CSS.escape(key)}`);
      if (el) el.value = value;
    });

    (data.declarations || []).forEach((val) => {
      const cb = form.querySelector(`input[name="declaration"][value="${val}"]`);
      if (cb) cb.checked = true;
    });

    Object.entries(data.collaborators || {}).forEach(([category, rows]) => {
      rows.forEach((rowData) => {
        addCollaboratorRow(category);
        const container = document.getElementById(`rows-${category}`);
        const row = container.lastElementChild;
        Object.entries(rowData).forEach(([field, value]) => {
          const input = row.querySelector(`[data-field="${field}"]`);
          if (input) input.value = value;
        });
      });
    });

    document.querySelectorAll('.word-limited textarea').forEach((t) => t.dispatchEvent(new Event('input')));

    draftStatusEl.textContent = `Restored from ${new Date(savedAt).toLocaleString()}`;
  }

  document.getElementById('saveDraftBtn').addEventListener('click', () => saveDraft(false));
  document.getElementById('clearDraftBtn').addEventListener('click', () => {
    localStorage.removeItem(DRAFT_KEY);
    draftStatusEl.textContent = 'Draft cleared';
    showAlert('success', 'Draft cleared. Reload the page for a blank form.');
  });

  loadDraft();
  let autosaveTimer = null;
  form.addEventListener('input', () => {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => saveDraft(true), 1500);
  });

  /* ============================================================
     Validation + submit
     ============================================================ */
  const alertsEl = document.getElementById('formAlerts');

  function showAlert(type, message, links) {
    alertsEl.innerHTML = '';
    const box = document.createElement('div');
    box.className = `alert alert--${type}`;
    box.innerHTML = `<strong>${type === 'error' ? 'Please fix the following:' : ''}</strong> ${message}`;
    if (links && links.length) {
      const ul = document.createElement('ul');
      links.forEach(({ label, href }) => {
        const li = document.createElement('li');
        li.innerHTML = `<a href="${href}">${escapeHtml(label)}</a>`;
        ul.appendChild(li);
      });
      box.appendChild(ul);
    }
    alertsEl.appendChild(box);
  }

  function validateForm() {
    const problems = [];

    form.querySelectorAll('input, textarea, select').forEach((el) => el.classList.add('touched'));

    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector(':invalid');
      const section = firstInvalid?.closest('.form-section');
      problems.push({
        label: 'Some required fields are missing or invalid.',
        href: section ? `#${section.id}` : '#section-info',
      });
    }

    document.querySelectorAll('.word-limited').forEach((wrap) => {
      if (wrap.classList.contains('over-limit')) {
        const label = wrap.querySelector('label').textContent.replace('*', '').trim();
        problems.push({ label: `"${label}" exceeds the maximum word count.`, href: '#section-description' });
      }
    });

    if (cvFiles.length === 0) {
      problems.push({ label: 'At least one CV must be uploaded.', href: '#section-cv' });
    }

    const checkedDeclarations = form.querySelectorAll('input[name="declaration"]:checked').length;
    const totalDeclarations = form.querySelectorAll('input[name="declaration"]').length;
    if (checkedDeclarations < totalDeclarations) {
      problems.push({ label: 'All declaration items must be acknowledged.', href: '#section-declaration' });
    }

    return problems;
  }

  const API_SUBMIT_URL = '/api/submissions';

  function buildSubmissionFormData() {
    const data = serializeForm();
    const fd = new FormData();

    Object.entries(data).forEach(([key, value]) => {
      if (key === 'declarations' || key === 'collaborators' || key === 'cvFileNames') return;
      fd.append(key, value ?? '');
    });

    fd.append('declarations', JSON.stringify(data.declarations));
    fd.append('collaborators', JSON.stringify(data.collaborators));

    cvFiles.forEach((file) => fd.append('cvFiles', file, file.name));

    const headStampFile = document.getElementById('headStampUpload').files[0];
    if (headStampFile) fd.append('headStamp', headStampFile);

    return { fd, data };
  }

  const successOverlay = document.getElementById('successOverlay');
  const modalRefNumber = document.getElementById('modalRefNumber');
  const refNumberEl = document.getElementById('refNumber');
  const submitBtn = document.getElementById('submitBtn');
  let lastSubmission = null;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const problems = validateForm();

    if (problems.length) {
      showAlert('error', 'Review the highlighted items below.', problems);
      alertsEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const { fd, data } = buildSubmissionFormData();

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting…';
    alertsEl.innerHTML = '';

    try {
      const response = await fetch(API_SUBMIT_URL, { method: 'POST', body: fd });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const serverProblems = (payload.problems || [payload.error || 'Submission failed. Please try again.']).map(
          (p) => ({ label: p, href: '#section-submit' })
        );
        showAlert('error', 'The server rejected this submission:', serverProblems);
        alertsEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      lastSubmission = { referenceNumber: payload.referenceNumber, submittedAt: payload.submittedAt, ...data };

      refNumberEl.textContent = payload.referenceNumber;
      modalRefNumber.textContent = payload.referenceNumber;
      successOverlay.hidden = false;

      clearTimeout(autosaveTimer);
      localStorage.removeItem(DRAFT_KEY);
      draftStatusEl.textContent = 'Submitted — draft cleared';
    } catch (err) {
      showAlert('error', 'Could not reach the server. Check your connection and try again.');
      alertsEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Project Concept';
    }
  });

  document.getElementById('closeModalBtn').addEventListener('click', () => {
    successOverlay.hidden = true;
  });

  document.getElementById('downloadSummaryBtn').addEventListener('click', () => {
    if (!lastSubmission) return;
    const blob = new Blob([JSON.stringify(lastSubmission, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lastSubmission.referenceNumber}-project-concept.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  document.getElementById('printSummaryBtn').addEventListener('click', () => {
    successOverlay.hidden = true;
    window.print();
  });
})();
