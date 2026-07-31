/* Shared helpers for the RIGMS prototype's internal dashboards (Program
   Manager, Scrutiny Officer, GM SEED) and the Applicant dashboard. Loaded
   as a plain global (window.RIGMS) rather than a module, matching the
   rest of this static-file prototype. */
(() => {
  'use strict';

  const STATUS_LABELS = {
    Submitted: { text: 'Submitted', cls: 'submitted' },
    'Assigned to Scrutiny': { text: 'In Scrutiny', cls: 'assigned' },
    'Scrutiny Accepted': { text: 'Accepted', cls: 'accepted' },
    'Scrutiny Rejected': { text: 'Rejected', cls: 'rejected' },
  };

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  function statusBadge(status) {
    const meta = STATUS_LABELS[status] || { text: status, cls: 'submitted' };
    return `<span class="status-badge status-badge--${meta.cls}">${escapeHtml(meta.text)}</span>`;
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) +
      ', ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  function formatCurrency(n) {
    if (n === null || n === undefined || n === '') return '—';
    return 'PKR ' + Number(n).toLocaleString();
  }

  async function apiGet(url) {
    const res = await fetch(url);
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(payload.error || `Request failed (${res.status})`);
    return payload;
  }

  async function apiPost(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(payload.error || `Request failed (${res.status})`);
    return payload;
  }

  async function loadNotifications(audience, listEl) {
    listEl.innerHTML = '<li class="notif-empty">Loading…</li>';
    try {
      const items = await apiGet(`/api/notifications?audience=${encodeURIComponent(audience)}`);
      if (!items.length) {
        listEl.innerHTML = '<li class="notif-empty">No notifications yet.</li>';
        return;
      }
      listEl.innerHTML = items
        .map(
          (n) => `
        <li>
          <div class="notif-title">${escapeHtml(n.title)}</div>
          <p class="notif-msg">${escapeHtml(n.message)}</p>
          <div class="notif-time">${formatDateTime(n.created_at)}</div>
        </li>`
        )
        .join('');
    } catch (err) {
      listEl.innerHTML = `<li class="notif-empty">Could not load notifications: ${escapeHtml(err.message)}</li>`;
    }
  }

  window.RIGMS = { escapeHtml, statusBadge, formatDateTime, formatCurrency, apiGet, apiPost, loadNotifications };
})();
