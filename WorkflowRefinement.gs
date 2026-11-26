/**
 * Mazar M&E Workflow Refinement
 *
 * Additive module: it stores new workflow semantics in existing snapshot JSON,
 * uses the existing transactional save path, audit trail, Drive files and roles,
 * and deliberately creates no new Sheet tabs or columns.
 */

const WORKFLOW_CASE_TYPES_ = Object.freeze({
  kabul: 'kabulOrder',
  decree: 'sheikhDecree',
  meeting: 'meetingDecision',
  plan: 'planCycle'
});

function workflowRefinementContext_() {
  const config = config_();
  const loaded = readDb_(config.book);
  const email = cleanEmail_(Session.getActiveUser().getEmail());
  return { config: config, db: loaded.db, indexes: loaded.indexes,
    user: actor_(loaded.db, email, config.domain), now: time_(), email: email };
}

function workflowRefinementText_(value, limit) {
  return String(value || '').trim().slice(0, limit || 3000);
}

function workflowRefinementManager_(user) {
  check_(isManager_(user), 'access', 'این اقدام به تأیید آمر نیاز دارد.');
}

function workflowRefinementStamp_(ctx, kind, id, patch, action) {
  const loaded = readDb_(ctx.config.book);
  const current = getRow_(loaded.db, kind, id);
  check_(current, 'missing', 'ثبت مورد نظر پیدا نشد.');
  const next = {
    ...current,
    rev: Number(current.rev || 0) + 1,
    updated: ctx.now.now,
    updatedBy: ctx.email,
    snapshot: {
      ...(current.snapshot || {}),
      workflow: { ...((current.snapshot || {}).workflow || {}), ...patch }
    }
  };
  batch_(ctx.config, loaded.indexes, [
    { kind: kind, row: next },
    { kind: 'audit', row: { id: uuid_('AUD'), at: ctx.now.now, by: ctx.email,
      action: action || 'workflowUpdate', kind: kind, record: id, detail: patch } }
  ]);
  return next;
}

function workflowRefinementBrief_(ctx) {
  workflowRefinementManager_(ctx.user);
  const today = ctx.now.today;
  const dashboard = dashboard_(ctx.db, ctx.user, {}, today);
  const taskBySource = new Map(ctx.db.tasks.map(function(task) { return [task.sourceId, task]; }));
  const cases = ctx.db.decisions.filter(function(row) {
    return readable_(ctx.db, ctx.user, 'decisions', row) && row.snapshot && row.snapshot.workflow;
  }).map(function(row) {
    const task = taskBySource.get(row.id);
    const flow = row.snapshot.workflow;
    return { id: row.id, type: flow.type || 'decision', clause: flow.clauseNo || '',
      name: row.name, unit: row.unit, owner: row.owner, due: row.due,
      serial: row.snapshot?.registry?.serial || '', state: task ? taskState_(ctx.db, task, today) : row.state,
      taskId: task ? task.id : '' };
  }).sort(function(a, b) { return String(a.due || '9999').localeCompare(String(b.due || '9999')); });
  const decreeParents = ctx.db.letters.filter(function(row) {
    return readable_(ctx.db, ctx.user, 'letters', row) && row.snapshot?.workflow?.type === WORKFLOW_CASE_TYPES_.decree;
  }).map(function(row) { return { id: row.id, number: row.number, subject: row.subject,
    serial: row.snapshot?.registry?.serial || row.id, due: row.due, status: row.snapshot?.workflow?.status || 'open' }; });
  const units = ctx.db.units.filter(function(row) { return row.active !== 'no'; }).map(function(row) { return { id: row.id, name: row.name }; });
  const owners = ctx.db.users.filter(function(row) { return row.active === 'yes' && row.role !== 'leadership'; }).map(function(row) { return { id: row.id, name: row.name }; });
  return { today: solar_(today), attention: dashboard.attention || [], actions: (dashboard.actions || []).slice(0, 3), units: units, owners: owners,
    cases: cases, decreeParents: decreeParents, openDecrees: cases.filter(function(item) { return item.type === WORKFLOW_CASE_TYPES_.decree; }) };
}

function workflowCreateDecreeParent_(ctx, input) {
  workflowRefinementManager_(ctx.user);
  const data = input || {};
  const letter = {
    direction: 'incoming', number: workflowRefinementText_(data.number, 100),
    issue: workflowRefinementText_(data.issue, 20), date: workflowRefinementText_(data.received || data.issue, 20),
    unit: workflowRefinementText_(data.unit, 80), other: workflowRefinementText_(data.issuer, 180),
    subject: workflowRefinementText_(data.subject, 300), details: workflowRefinementText_(data.details, 4000),
    owner: workflowRefinementText_(data.owner, 80), due: workflowRefinementText_(data.due, 20),
    priority: 'urgent', needsAction: 'yes'
  };
  check_(letter.number && letter.issue && letter.unit && letter.subject, 'required', 'شماره، تاریخ، اداره مسئول و موضوع لازم است.');
  const saved = execute_(ctx.config, { action: 'save', kind: 'letters', nonce: 'DEC' + Utilities.getUuid(),
    data: letter, files: Array.isArray(data.files) ? data.files : [] });
  const parent = workflowRefinementStamp_(ctx, 'letters', saved.row.id, {
    type: WORKFLOW_CASE_TYPES_.decree, year: workflowRefinementText_(data.year, 12),
    signer: workflowRefinementText_(data.signer, 180), received: letter.date,
    source: workflowRefinementText_(data.source, 200), status: 'open'
  }, 'createDecreeParent');
  return { id: parent.id, serial: parent.snapshot?.registry?.serial || parent.id };
}

function workflowAddDecreeClause_(ctx, input) {
  workflowRefinementManager_(ctx.user);
  const data = input || {};
  const parent = getRow_(ctx.db, 'letters', workflowRefinementText_(data.parentLetter, 100));
  check_(parent?.snapshot?.workflow?.type === WORKFLOW_CASE_TYPES_.decree, 'parent', 'ابتدا فرمان اصلی را انتخاب کنید.');
  const clauseNo = workflowRefinementText_(data.clauseNo, 40);
  check_(clauseNo && workflowRefinementText_(data.name, 300) && workflowRefinementText_(data.unit, 80) && workflowRefinementText_(data.due, 20),
    'required', 'شماره فقره، موضوع، اداره مسئول و مهلت لازم است.');
  const duplicate = ctx.db.decisions.some(function(row) {
    const flow = row.snapshot && row.snapshot.workflow;
    return flow && flow.parentLetter === parent.id && flow.clauseNo === clauseNo;
  });
  check_(!duplicate, 'duplicate', 'این فقره قبلاً زیر همین فرمان ثبت شده است.');
  const saved = execute_(ctx.config, { action: 'save', kind: 'decisions', nonce: 'DCL' + Utilities.getUuid(),
    data: { name: workflowRefinementText_(data.name, 300), unit: workflowRefinementText_(data.unit, 80),
      owner: workflowRefinementText_(data.owner, 80), due: workflowRefinementText_(data.due, 20),
      priority: workflowRefinementText_(data.priority, 20) || 'urgent', details: workflowRefinementText_(data.details, 4000),
      kabulRef: parent.number, kabulIssuer: parent.other || 'فرمان', kabulDate: parent.issue || parent.date },
    files: Array.isArray(data.files) ? data.files : [] });
  const clause = workflowRefinementStamp_(ctx, 'decisions', saved.row.id, {
    type: WORKFLOW_CASE_TYPES_.decree, parentLetter: parent.id, clauseNo: clauseNo,
    status: 'open', correctiveAction: workflowRefinementText_(data.correctiveAction, 2000)
  }, 'createDecreeClause');
  const refreshed = readDb_(ctx.config.book).db;
  const task = refreshed.tasks.find(function(row) { return row.sourceKind === 'decisions' && row.sourceId === clause.id; });
  return { id: clause.id, serial: clause.snapshot?.registry?.serial || clause.id, taskId: task ? task.id : '' };
}

function workflowPlanCadence_(ctx, input) {
  workflowRefinementManager_(ctx.user);
  const plan = getRow_(ctx.db, 'plans', workflowRefinementText_(input?.plan, 100));
  check_(plan && readable_(ctx.db, ctx.user, 'plans', plan), 'access', 'پلان قابل دسترس نیست.');
  const cadence = workflowRefinementText_(input?.cadence, 20);
  check_(['annual', 'monthly', 'weekly', 'daily'].includes(cadence), 'validation', 'دوره پلان معتبر نیست.');
  const periodic = Array.isArray(plan.snapshot?.workflow?.periods) ? plan.snapshot.workflow.periods : [];
  const period = { id: uuid_('PER'), cadence: cadence, title: workflowRefinementText_(input?.title, 240),
    from: workflowRefinementText_(input?.from, 20), to: workflowRefinementText_(input?.to, 20),
    repeatWeekly: input?.repeatWeekly === true, createdAt: ctx.now.now, by: ctx.user.id };
  workflowRefinementStamp_(ctx, 'plans', plan.id, { type: WORKFLOW_CASE_TYPES_.plan, periods: periodic.concat([period]) }, 'addPlanPeriod');
  return period;
}

function workflowCaseHistory_(ctx, input) {
  const id = workflowRefinementText_(input?.decision, 100);
  const decision = getRow_(ctx.db, 'decisions', id);
  check_(decision && readable_(ctx.db, ctx.user, 'decisions', decision), 'access', 'دسترسی به سفارش ممکن نیست.');
  const task = ctx.db.tasks.find(function(row) { return row.sourceKind === 'decisions' && row.sourceId === id; });
  const checks = task ? ctx.db.checks.filter(function(row) { return row.task === task.id && readable_(ctx.db, ctx.user, 'checks', row); }) : [];
  const files = ctx.db.files.filter(function(row) { return row.record === id || (task && row.record === task.id); });
  return { decision: rowView_(ctx.db, ctx.user, 'decisions', decision, ctx.now.today),
    task: task ? rowView_(ctx.db, ctx.user, 'tasks', task, ctx.now.today) : null,
    checks: checks.map(function(row) { return rowView_(ctx.db, ctx.user, 'checks', row, ctx.now.today); }), files: files };
}

/** Public, authorised entry point for the enhanced HTML interface. */
function workflowRefinement(input) {
  return locked_(function() {
    const ctx = workflowRefinementContext_();
    const action = String(input?.action || '');
    if (action === 'brief') return workflowRefinementBrief_(ctx);
    if (action === 'createDecreeParent') return workflowCreateDecreeParent_(ctx, input);
    if (action === 'addDecreeClause') return workflowAddDecreeClause_(ctx, input);
    if (action === 'planCadence') return workflowPlanCadence_(ctx, input);
    if (action === 'caseHistory') return workflowCaseHistory_(ctx, input);
    check_(false, 'input', 'درخواست گردش‌کار معتبر نیست.');
  });
}

/** Read-only release gate. It creates no records and changes no configuration. */
function workflowRefinementSelfCheck() {
  const ctx = workflowRefinementContext_();
  const issues = [];
  Object.keys(SHORT_SERIAL_PREFIX_).forEach(function(kind) {
    const seen = new Set();
    (ctx.db[kind] || []).forEach(function(row) {
      const serial = row.snapshot?.registry?.serial;
      if (serial && seen.has(serial)) issues.push('duplicate serial: ' + serial);
      if (serial) seen.add(serial);
    });
  });
  const required = ['letters','decisions','tasks','plans','activities','checks','files','audit'];
  required.forEach(function(kind) { if (!Array.isArray(ctx.db[kind])) issues.push('missing table: ' + kind); });
  const result = { ok: issues.length === 0, issues: issues, user: { role: ctx.user.role, id: ctx.user.id },
    serialised: Object.keys(SHORT_SERIAL_PREFIX_).reduce(function(total, kind) {
      return total + (ctx.db[kind] || []).filter(function(row) { return !!row.snapshot?.registry?.serial; }).length;
    }, 0) };
  console.log(JSON.stringify(result));
  return result;
}
