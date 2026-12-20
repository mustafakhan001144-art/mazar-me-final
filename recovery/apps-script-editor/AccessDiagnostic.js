
/**
 * Mazar M&E — Access Diagnostic
 * Read-only: no user or permission changes.
 */
function diagnoseMazarAccess() {
  requireOwner_(config_());
  const report = {
    timestamp: new Date().toISOString(),
    activeEmail: Session.getActiveUser().getEmail() || '(unavailable)',
    effectiveEmail: Session.getEffectiveUser().getEmail() || '(unavailable)',
    databaseConnected: false,
    registered: false,
    active: false,
    role: '',
    message: ''
  };

  try {
    const config = config_();
    const result = readDb_(config.book, ['users']);
    const users = result.db.users || [];

    report.databaseConnected = true;

    const email = report.activeEmail.toLowerCase().trim();

    if (!email || email === '(unavailable)') {
      report.message =
        'Active user email is unavailable. Check deployment identity settings.';
    } else {
      const account = users.find(row =>
        String(row.email || '').toLowerCase().trim() === email
      );

      if (account) {
        report.registered = true;
        report.active = account.active === 'yes';
        report.role = account.role || '';
        report.message = report.active
          ? 'Account found. Verify role permissions.'
          : 'Account exists but is inactive.';
      } else {
        report.message = 'Account not found in users register.';
      }
    }

    console.log(JSON.stringify(report, null, 2));
    return report;

  } catch (error) {
    report.message = error.message;
    console.error(JSON.stringify(report, null, 2));
    return report;
  }
}
