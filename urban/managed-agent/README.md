# Named Managed Agent bridge — review candidate

This is an isolated extension of the existing V160 manager-only OpenAI panel. It is not a deploy workflow. Existing local assistance, existing Responses API, database schemas and notifications are unchanged. The new panel tests a configured agent ID against the existing validated server-side OpenAI key (no key re-entry), and starts an opt-in aggregate-only session to obtain five proposed priorities.

- No database or official record writes, no external messages, no scheduling, no arbitrary prompts.
- The named agent is invoked using POST /v1/agents/sessions and OpenAI-Beta: agents=v1. Per-session overrides remove inherited tools and subagents, with no hosted environment. The saved definition remains unchanged.
- Only counts from the existing V160 aggregate helper are transmitted. No identifiers, names, document content, exact deadlines, locations, evidence files, staff details or complaint narratives. Agent outputs are untrusted advice, rendered as text.
- The first synthetic test must return MZ_TEST_OK in a completed root turn before a new agent ID is saved. A server-side single-job reservation prevents overlapping creates; two sessions per Kabul day, each with a provider best-effort 10 US-cent spending limit, not a billing guarantee. An optional dedicated project key uses a password field, a short-lived server cache pending synthetic validation, and separate private script properties after successful verification. It never replaces V160's working key. No raw API key or provider error body appears in the UI. Do not retry an uncertain create immediately.
- Polls validate the completed root turn and final assistant item, not merely an idle session. Session expiry is requested after 30 minutes idle; no zero-retention guarantee. Local script properties contain job metadata and bounded advisory output; existing municipal sheets are untouched.
- The agent must belong to the OpenAI project associated with the existing key. Project API access and model availability are not established by mocked tests.

## Review and acceptance
1. Run `node --test urban/managed-agent/*.test.mjs urban/openai-agent/*.test.mjs`.
2. Retrieve immutable live V160 into private staging using the established production procedure. Run overlay.mjs on an isolated copy only. Compare the candidate and original; only MazarUrban.js and MazarUrbanUI.html must differ. Reapply and check idempotence.
3. Exercise manager, staff and guest roles and desktop/mobile UI; test API with synthetic content only first; verify exact agent ID, tool-less session, final result, spending cap and denial of staff access. Check original V160 behavior. Use an isolated staging deployment, never an automatic production push.
4. Production promotion requires explicit owner approval, rollback version, private baseline comparison, and live verification. No release branch or deployment is created by this PR. No direct Google Drive MCP access is assumed or needed for this aggregate workflow; broader access would require a separately scoped authorization.

API references:
- https://developers.openai.com/api/reference/resources/beta/subresources/agents/subresources/sessions/methods/create
- https://developers.openai.com/api/docs/guides/agents-api/sessions
- https://developers.openai.com/api/docs/guides/agents-api/sessions/events
