# RIGMS Throwaway Prototype — Notes

This is a disposable prototype, not the start of the production build. Its
purpose is to de-risk the RIGMS SRS by building one real, working slice of
the system end-to-end and seeing what breaks or turns out ambiguous. Code
quality choices here (no auth, single shared SQLite file, no migrations
framework) are deliberate — they'd be thrown away, not hardened.

## What this prototype covers

One complete loop through the **SPARK Project Concept (PC) stage**, spanning
epics E02 (Dashboards), E03 (Proposal Submission) and E04 (Proposal Review)
for four roles:

1. **Applicant** — submits a PC via the full multi-section form (`index.html`,
   pre-existing), then tracks its status on `applicant-dashboard.html`
   (IG-003-ish, identified by email since there's no login).
2. **Program Manager** (`program-manager.html`) — sees all submitted PCs
   (IG-022) and bulk-assigns selected ones to a named Scrutiny Officer
   (IG-023A).
3. **Scrutiny Officer** (`scrutiny.html`) — sees proposals assigned to
   scrutiny (IG-019), opens the full submission, and records an Accept/Reject
   decision with a reason (IG-020).
4. **GM SEED** (`gm-seed.html`) — read-only bird's-eye view of every PC and
   its status (IG-035, partial).

The backend (`server/`) persists real state in SQLite: a `status` +
`assigned_scrutiny_officer` column on `submissions`, a `scrutiny_reviews`
table, and a `notifications` table that both drives the on-screen
notification panels and stands in for the SRS's "user should get all
notifications in the emails" requirement (IG-057) — no email is actually
sent.

## Explicitly out of scope

Everything else in the SRS — this was a deliberate scoping decision to get
one real, testable slice done rather than a shallow mock of everything:

- **E01 User Management** — no real accounts, sessions, or RBAC. Anyone can
  open any dashboard. Auth is a well-understood pattern; it wasn't the risk
  worth spending prototype time on.
- **ELEVATE program** — only SPARK is wired up. The form and workflow are
  parameterized enough that ELEVATE would reuse the same pieces, but no
  ELEVATE-specific fields/rubrics were built.
- **FP (Full Proposal) and PP (Presentation) stages** — MPE/External
  Evaluator rubric scoring, conflict-of-interest forms, budget review.
- **Project Management, Negotiation, Monitoring epics (E05–E07)** — no
  project creation after PC/FP approval, no milestone/deliverable tracking,
  disbursement schedules, change requests, or contract generation.
- **Search, filtering, pagination** on any dashboard — tables just render
  everything.
- **File storage for review** — uploaded CVs/signatures are stored but never
  displayed inline (only filenames), and there's no antivirus/content-type
  hardening beyond the existing MIME allowlist.

## Risks and ambiguities this prototype surfaced in the SRS

Building even this small slice end-to-end surfaced concrete gaps that a
document read-through didn't:

1. **The applicant status enum is too coarse to be useful.** IG-003 specifies
   only `Submitted / Rejected / In Process` for "My Proposals." Once PM
   assignment and scrutiny review exist as real states, "In Process" covers
   two meaningfully different situations (awaiting assignment vs. under
   active review). This prototype exposes the finer-grained internal status
   instead and flags the mismatch — production RIGMS needs a real decision on
   what applicants are shown vs. the internal workflow states.

2. **"Removed from the list" (IG-020) is underspecified.** The SRS says a PC
   should be "removed from the list" after scrutiny evaluation, but doesn't
   say where it goes next for a Program Manager or GM SEED — is there a
   dedicated "reviewed" tab, or does it just disappear? This prototype keeps
   reviewed proposals visible everywhere with a status badge instead of
   removing them, since silently vanishing records seemed like the riskier
   default for an audit-sensitive grants system. Needs a product decision.

3. **No relationship is defined between the PC decision and starting the FP
   stage.** SRS epic E03 treats PC, FP and PP as parallel "phases" of one
   proposal-submission epic, but doesn't specify what triggers FP submission
   becoming available to the applicant after PC acceptance, whether it's a
   new form instance or continues the same record, or whether a new deadline
   applies. This is a real gap for the next build phase, not just a UI
   question.

4. **Bulk Assign's actual semantics were unclear until implemented.** IG-023A
   describes a checkbox + "Bulk Assign" button but not: can you assign to
   *different* scrutiny officers in one bulk action, or one officer per
   batch? What happens if a proposal in the batch was already assigned by
   someone else a second ago? This prototype assigns one named officer per
   batch and fails individual items gracefully (concurrent-safe via a status
   guard on the server) rather than failing the whole batch — but the SRS
   doesn't say whether that's the intended behavior.

5. **Notifications are described only as "user gets notified" throughout the
   SRS**, with no data model for who a notification belongs to, whether it's
   per-user or per-role, or a read/unread requirement beyond an "email +
   in-app" mention. This prototype had to invent an `audience` field
   (role-level, not user-level) to make notifications work at all without
   building real accounts — that's a shortcut, and production RIGMS needs a
   real per-user notification model tied to the eventual auth system.

6. **Rejection reasons are inconsistently specified.** IG-020's acceptance
   criteria say "rejection reason from a drop-down menu" but never enumerate
   the options. This prototype invented five placeholder reasons
   (Incomplete information / Outside thematic priorities / Duplicate
   submission / Ineligible applicant-organization / Other) to make the
   Accept/Reject flow testable — these need to come from Ignite's actual
   evaluation policy, not be assumed.

7. **Reference number format was undocumented** but load-bearing (it's used
   as a public-facing ID and, in this prototype, as a URL path segment and
   file-storage directory name). The pre-existing implementation
   (`SPARK-YYYY-XXXXXXXX`, random not sequential) avoids enumeration of other
   applicants' submissions — worth carrying into the real system, since nothing
   in the SRS calls this out as a security requirement even though the
   applicant-facing "Reference No." field implies IDs are shown to users.

8. **Effort estimates are blank throughout the SRS's user-story tables**
   ("Effort (Hrs)" column exists but is empty on every story). Not a build
   risk, but worth flagging back to planning — the estimation pass this
   template implies hasn't actually happened yet.

## Suggested next de-risking slice

If another prototype pass is warranted before full build, the highest-value
next slice is probably the **MPE/External Evaluator rubric scoring flow**
(IG-030) — it's the most structurally novel part of the SRS (weighted,
multi-phase scoring with a "next phase unlocks after previous is submitted"
gating rule) and has no obvious precedent in what's been built so far.
