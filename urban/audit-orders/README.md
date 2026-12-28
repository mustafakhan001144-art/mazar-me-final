# Audit recommendations workspace (V165 candidate)

This is an additive overlay for the authenticated MAZAR ASI V164 shell. It does not put municipal audit rows, scanned documents, personal records, source workbook IDs, or evidence URLs in GitHub.

- The manager configures the separate, already-authorized audit workbook from the new audit recommendations tab. It must have the exact source headers and 83 distinct historical orders, with the final conclusion order and two repeated-number suffixes retained. The separate action tab must have the exact action schema and be empty at initial configuration.
- The source register is never modified. The add-only action tab is separate. Reply, follow-up, evidence, close-follow-up, approval, and reopening events are appended to the signed chain. Every event is bound to its actor and a unique idempotency request key; one active follow-up per order is enforced. An approval requires an explicitly identified evidenced reply/document; only a manager can close or reopen.
- Staff flow uses the existing verified M&E expert session, never public complaint or unauthenticated routes. Departments and leadership cannot call these audit operations. The dashboard uses the same authorized register and distinguishes reported implementation from manager-approved closure.
- Source statuses and evidence uncertainty remain intact; user-visible labels use the approved neutral phrasing. The historical informational row is excluded from order counts.
- All runtime configuration is in private Apps Script properties. No secrets are exposed in RPC replies or source control.
- Test the actual private pinned deployment using the guarded workflow. Synthetic source and actions exercise read and append paths; no CI step writes municipal data. A successful promotion must be verified in the authenticated manager app, and the manager connects the exact private source. If that cannot be verified, the feature is not ready.

Runtime property: MZ_AUDIT_WORKBOOK_ID (manager-only setup; immutable once set). Action-signing key and anchor are allocated by the same validated setup, retained server-side, and never returned. Follow-up due dates are provided by users; missing due dates remain explicitly undated.
