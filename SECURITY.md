# Security Policy

## Reporting a vulnerability

Please do not open a public issue for a security vulnerability, exposed
credential, or operational identifier.

Report it privately to the repository maintainers through GitHub's private
vulnerability reporting for this repository if it is enabled, or contact a
maintainer through an existing private municipal channel. Include:

- a description of the issue and its likely impact;
- the affected file, workflow, or deployment area, without pasting secrets or
  operational identifiers into the report;
- steps to reproduce, using synthetic or redacted data only.

## Handling operational data

- Do not commit spreadsheet links or identifiers, Apps Script deployment
  URLs or identifiers, access tokens, clasp credentials, API keys, or
  production records to this repository.
- Keep operational links and identifiers in private municipal records and
  share them only with authorized staff.
- Store runtime secrets in the deployment platform's secret store (for
  example, Apps Script Script Properties or GitHub Actions secrets), never in
  source code, issues, or pull request descriptions.
- If an identifier or credential is exposed, notify a maintainer privately so
  access can be reviewed and the credential rotated where applicable. Removing
  a value from the current files does not remove it from earlier history or
  from copies already made.

## Supported versions

Only the current `main` branch and the currently deployed staff release are
supported for security fixes.
