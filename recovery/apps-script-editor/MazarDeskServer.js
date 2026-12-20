// Companion for the Mazar M&E 4.3 Code.gs, in a spreadsheet-bound project.
function addMazarDeskMenu_() {
  SpreadsheetApp.getUi().createMenu('M&E Desk')
    .addItem('Open dashboard', 'showMazarDeskSidebar').addToUi();
}

function showMazarDeskSidebar() {
  requireOwner_(config_());
  const page = HtmlService.createHtmlOutputFromFile('MazarDesk').setTitle('M&E Desk');
  SpreadsheetApp.getUi().showSidebar(page);
}

function getMazarDeskSnapshot() {
  const context = mzDeskRead_();
  const snapshot = mzDeskSummarize_(context.db, context.today, context.config.mode);
  return {...snapshot, asOf: context.now, mode: context.config.mode};
}

function getMazarDeskSuggestions(focus, language) {
  const choices = {week:'weekly priorities', tasks:'task follow-up', projects:'project schedules'};
  focus = own_(choices, focus) ? focus : 'week';
  const dari = language === 'fa';
  const {db, today, config} = mzDeskRead_();
  const {signals} = mzDeskSummarize_(db, today, config.mode);
  const fallback = mzDeskRules_(signals, focus, dari);
  if (!aiEnabled_(config)) return {source:'rules', reason:'disabled', asOf:today, items:fallback};
  if (!Object.values(signals).some(count=>count>0)) {
    return {source:'rules', reason:'clear', asOf:today, items:fallback};
  }

  // The payload has only fixed focus/language choices and aggregate counts.
  // aiRequest_ keeps the key server-side and enforces the existing daily cap.
  const schema = aiSchema_({items:{type:'array',minItems:3,maxItems:4,
    items:{type:'string'}}});
  try {
    const result = aiRequest_(config, today, {
      instructions: 'Advise a municipal monitoring and evaluation manager. Give 3 or 4 short, distinct, ' +
        'actionable recommendations in ' + (dari ? 'plain official Afghan Dari' : 'plain English') +
        '. Use only the numeric signals supplied. Treat past-due project dates as leads to verify. ' +
        'Suggest an internal next step or evidence to request. Never invent a case, approval, person, or official deadline.',
      input: JSON.stringify({focus:choices[focus], signals}),
      text: {format:{type:'json_schema',name:'weekly_me_actions',strict:true,schema}},
      max_output_tokens: 850
    });
    const items = result.data?.items;
    if (Array.isArray(items) && items.length >= 3 && items.length <= 4 &&
        items.every(item => typeof item === 'string' && item.trim() && item.length <= 500)) {
      return {source:'ai', asOf:today, items:items.map(item=>ascii_(item.trim()))};
    }
  } catch (error) {
    if (error.code !== 'limit') throw error;
    return {source:'rules', reason:'limit', asOf:today, items:fallback};
  }
  return {source:'rules', reason:'provider', asOf:today, items:fallback};
}

function mzDeskRead_() {
  const config = config_();
  requireOwner_(config); // Sidebar functions are callable from the iframe.
  const {db} = readDb_(config.book, ['users','projects','tasks','letters','requests','receipts']);
  const user = actor_(db, cleanEmail_(Session.getActiveUser().getEmail()), config.domain);
  check_(isManager_(user), 'access', 'The M&E Desk is restricted to the registered manager.');
  return {config, db, ...time_()};
}

function mzDeskSummarize_(db, today, mode) {
  const working = row => row.state !== 'draft' && (mode !== 'live' || !sampleWork_(row));
  const through = dayOffset_(today, 6);
  const people = new Map(db.users.map(user=>[user.id,user]));
  const team = new Map(db.users.filter(user=>user.active==='yes' && user.role==='expert')
    .map(user=>[user.id,{name:user.name,total:0,closed:0}]));
  const pending = [];
  const signals = {overdueTasks:0,dueThisWeek:0,taskReviews:0,tasksWithoutDue:0,
    awaitingDispatch:0,overdueProjectDates:0,overdueProcurementDates:0};
  const caseData = mzDeskTaskCases_(db);
  for (const row of db.tasks) {
    if (!working(row)) continue;
    const closed = terminal_(row);
    const person = team.get(row.owner);
    if (person && (!closed || row.closed)) {
      person.total++;
      if (closed) person.closed++;
    }
    if (closed) continue;

    const scoped = row.sourceKind==='letters' ? caseData(row.sourceId) : null;
    const state = taskState_(scoped || db,row,today);
    const due = state==='dispatchPending' ? '' : row.due || '';
    if (state==='overdue') signals.overdueTasks++;
    if (state==='review') signals.taskReviews++;
    if (state==='dispatchPending') signals.awaitingDispatch++;
    if (!due && !['dispatchPending','review'].includes(state)) signals.tasksWithoutDue++;
    if (due >= today && due <= through && state!=='review') signals.dueThisWeek++;
    pending.push({name:label_('tasks',row), owner:people.get(row.owner)?.name || '',
      state, due:due ? solar_(due) : '', sortDue:due || '9999', priority:row.priority || ''});
  }
  const rank = {overdue:0,review:1,dispatchPending:3};
  const urgency = {urgent:0,high:1};
  pending.sort((a,b)=>(rank[a.state]??2)-(rank[b.state]??2) ||
    (urgency[a.priority]??2)-(urgency[b.priority]??2) || a.sortDue.localeCompare(b.sortDue));

  const phases = Object.fromEntries(Object.keys(PROJECT_PHASE_).map(phase=>[phase,0]));
  const projectRows = [];
  const budget = {spent:0, approved:0, covered:0};
  for (const row of db.projects) {
    if (!working(row)) continue;
    const phase = own_(phases,row.phase) ? row.phase : 'other';
    phases[phase] = (phases[phase] || 0) + 1;
    const spent = row.snapshot?.metrics?.spent;
    if (Number.isFinite(row.budget) && row.budget>0 && Number.isFinite(spent) && spent>=0) {
      budget.spent += spent;
      budget.approved += row.budget;
      budget.covered++;
    }
    const due = effectiveDue_('projects',row) || '';
    const pastDue = !terminal_(row) && phase!=='done' && !!due && due<today;
    if (pastDue && phase==='procurement') signals.overdueProcurementDates++;
    if (pastDue && phase!=='procurement') signals.overdueProjectDates++;
    projectRows.push({name:label_('projects',row), phase, pastDue, due:due ? solar_(due) : '',
      reported: Number.isFinite(row.reported) ? row.reported : null});
  }
  projectRows.sort((a,b)=>Number(b.pastDue)-Number(a.pastDue) ||
    (a.due||'9999').localeCompare(b.due||'9999') || a.name.localeCompare(b.name));
  const experts = [...team.values()].sort((a,b)=>a.name.localeCompare(b.name));
  const teamTotal = experts.reduce((sum,user)=>sum+user.total,0);
  const teamClosed = experts.reduce((sum,user)=>sum+user.closed,0);
  return {
    stats:{projects:projectRows.length,open:pending.length,budget},
    team:{total:teamTotal,closed:teamClosed,people:experts},
    phases, signals,
    pending:pending.slice(0,30).map(({sortDue,...row})=>row),
    projects:projectRows.slice(0,30)
  };
}

// Index correspondence once. Evaluate each linked task with the existing
// dispatch and reply rules against only its related rows.
function mzDeskTaskCases_(db) {
  const group = (rows,key) => {
    const map = new Map();
    for (const row of rows) {
      const value = key(row);
      if (!value) continue;
      if (!map.has(value)) map.set(value,[]);
      map.get(value).push(row);
    }
    return map;
  };
  const letters = new Map(db.letters.map(row=>[row.id,row]));
  const linkedTasks = group(db.tasks,row=>row.sourceKind==='letters' && row.sourceId);
  const directReplies = group(db.letters,row=>row.direction==='incoming' && row.snapshot?.replyTo);
  const threadReplies = group(db.letters,row=>row.direction==='incoming' && !row.snapshot?.replyTo && row.thread);
  const requests = group(db.requests,row=>row.letter);
  const receipts = group(db.receipts,row=>row.request);
  const cases = new Map();
  return id => {
    if (cases.has(id)) return cases.get(id);
    const source = letters.get(id);
    if (!source) return null;
    const caseRequests = requests.get(id) || [];
    const caseReceipts = caseRequests.flatMap(row=>receipts.get(row.id) || []);
    const caseLetters = new Set([source,...(directReplies.get(id)||[]),
      ...(threadReplies.get(source.thread||id)||[])]);
    for (const row of caseReceipts) if (letters.has(row.letter)) caseLetters.add(letters.get(row.letter));
    const subset = {tasks:linkedTasks.get(id)||[],letters:[...caseLetters],requests:caseRequests,receipts:caseReceipts};
    cases.set(id,subset);
    return subset;
  };
}

function mzDeskRules_(s, focus, dari) {
  const task = [
    s.overdueTasks ? [`${s.overdueTasks} overdue tasks. Ask each responsible person for the blocker, next step and evidence.`,
      `${s.overdueTasks} وظیفه مهلت‌گذشته است. از مسئول هر وظیفه مانع، اقدام بعدی و سند بخواهید.`] : null,
    s.taskReviews ? [`Review evidence for the ${s.taskReviews} tasks awaiting a decision and return incomplete files with a clear request.`,
      `شواهد ${s.taskReviews} وظیفۀ منتظر بررسی را ببینید و برای موارد ناقص، سند مشخص بخواهید.`] : null,
    s.dueThisWeek ? [`Check the ${s.dueThisWeek} tasks due in the next 7 days and confirm their next action.`,
      `اقدام بعدی ${s.dueThisWeek} وظیفه را که در 7 روز آینده مهلت دارند، مشخص کنید.`] : null,
    s.tasksWithoutDue ? [`Set an internal follow-up date for the ${s.tasksWithoutDue} tasks with no recorded deadline.`,
      `برای ${s.tasksWithoutDue} وظیفۀ بدون مهلت، تاریخ پیگیری داخلی تعیین کنید.`] : null,
    s.awaitingDispatch ? [`Check the dispatch record for ${s.awaitingDispatch} letter-linked tasks before chasing a reply.`,
      `پیش از پیگیری پاسخ، ثبت ارسال رسمی ${s.awaitingDispatch} وظیفۀ مرتبط با مکتوب را بررسی کنید.`] : null
  ];
  const project = [
    s.overdueProjectDates ? [`Verify ${s.overdueProjectDates} past-due project dates against the approved schedule and any approved extension.`,
      `مهلت‌گذشتۀ ${s.overdueProjectDates} پروژه را با جدول منظورشده و تمدید تأییدشده مقایسه کنید.`] : null,
    s.overdueProcurementDates ? [`Ask for the current stage and next action on ${s.overdueProcurementDates} past-due procurement dates.`,
      `مرحلۀ فعلی و اقدام بعدی ${s.overdueProcurementDates} مورد تدارکاتی مهلت‌گذشته را بخواهید.`] : null
  ];
  const routine = [
    ['Check that the most recent field evidence is linked to the relevant project.',
      'بررسی کنید که تازه‌ترین شواهد ساحوی به پروژۀ مربوط وصل باشد.'],
    ['Choose one priority for the next team check-in and record its responsible person.',
      'برای نشست بعدی تیم یک اولویت و مسئول آن را مشخص کنید.'],
    ['Review missing schedule dates before planning the next field visit.',
      'پیش از پلان بازدید بعدی، تاریخ‌های خالی جدول زمانی را بررسی کنید.']
  ];
  return [...(focus==='projects' ? [...project,...task] : [...task,...project]),...routine]
    .filter(Boolean).slice(0,4).map(pair=>pair[dari?1:0]);
}
