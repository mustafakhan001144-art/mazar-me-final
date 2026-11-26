/**
 * Workflow Foundation
 * Short human-readable serials and secure lookup.
 * Uses existing snapshot JSON; does not add Sheet columns.
 */

const SHORT_SERIAL_PREFIX_ = {
  letters: 'MKT',
  requests: 'DRK',
  receipts: 'SND',
  tasks: 'TSK',
  checks: 'PGR',
  plans: 'PLN',
  activities: 'ACT',
  projects: 'PRJ',
  contracts: 'CNT',
  inspections: 'INS',
  findings: 'FND',
  meetings: 'MTG',
  decisions: 'DEC',
  complaints: 'CMP',
  reports: 'RPT',
  violations: 'VIO'
};

function shortSerialYear_(today) {
  return String(solar_(today)).slice(0, 4).replace(/[^\d]/g, '');
}

function ensureShortSerial_(db, kind, row, today, reservations) {
  const prefix = SHORT_SERIAL_PREFIX_[kind];
  if (!prefix) return '';

  const existing = row.snapshot &&
    row.snapshot.registry &&
    row.snapshot.registry.serial;

  if (existing) return existing;

  const year = shortSerialYear_(today);
  const pattern = new RegExp('^' + prefix + '-' + year + '-(\\d{4,})$');

  let highest = 0;

  const used = reservations || new Set();

  (db[kind] || []).forEach(function(candidate) {
    const serial = candidate.snapshot &&
      candidate.snapshot.registry &&
      candidate.snapshot.registry.serial;

    const match = String(serial || '').match(pattern);

    if (serial) used.add(String(serial));
    if (match) {
      highest = Math.max(highest, Number(match[1]));
    }
  });

  let candidate = '';
  do {
    highest += 1;
    candidate = prefix + '-' + year + '-' + String(highest).padStart(4, '0');
  } while (used.has(candidate));
  used.add(candidate);
  return candidate;
}

function applyShortSerial_(db, kind, row, today, reservations) {
  const serial = ensureShortSerial_(db, kind, row, today, reservations);

  if (!serial) return row;

  row.snapshot = {
    ...(row.snapshot || {}),
    registry: {
      ...((row.snapshot && row.snapshot.registry) || {}),
      serial: serial,
      createdFor: kind
    }
  };

  return row;
}

/**
 * Authorized lookup by short serial.
 * This can later be called by QR scanning or the universal search screen.
 */
function lookupRecordBySerial(serial) {
  const config = config_();

  const loaded = readDb_(config.book);
  const db = loaded.db;

  const user = actor_(
    db,
    cleanEmail_(Session.getActiveUser().getEmail()),
    config.domain
  );

  const query = String(serial || '').trim().toUpperCase();

  check_(query, 'required', 'شماره مسلسل را وارد کنید.');

  for (const kind of Object.keys(SHORT_SERIAL_PREFIX_)) {
    const row = (db[kind] || []).find(function(item) {
      return String(
        item.snapshot &&
        item.snapshot.registry &&
        item.snapshot.registry.serial || ''
      ).toUpperCase() === query;
    });

    if (!row) continue;

    check_(
      readable_(db, user, kind, row),
      'access',
      'به این رکورد دسترسی ندارید.'
    );

    return {
      found: true,
      kind: kind,
      id: row.id,
      serial: query,
      record: rowView_(db, user, kind, row, time_().today)
    };
  }

  return {
    found: false,
    serial: query
  };
}

/**
 * Read-only test. Run this manually after saving.
 */
function testShortSerialLookup() {
  const config = config_();
  requireOwner_(config);

  const loaded = readDb_(config.book);

  const examples = [];

  Object.keys(SHORT_SERIAL_PREFIX_).forEach(function(kind) {
    const row = (loaded.db[kind] || []).find(function(item) {
      return item.snapshot &&
        item.snapshot.registry &&
        item.snapshot.registry.serial;
    });

    if (row) {
      examples.push({
        kind: kind,
        id: row.id,
        serial: row.snapshot.registry.serial
      });
    }
  });

  console.log(JSON.stringify({
    ok: true,
    serialsFound: examples.length,
    examples: examples.slice(0, 10)
  }));

  return examples;
}
