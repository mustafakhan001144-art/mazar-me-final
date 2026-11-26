/**
 * SECTION 05 — مکاتیب و اسناد
 * Test-project module only.
 * Uses existing letters, decisions, tasks, files and audit tables.
 * Does not create or change Google Sheet columns.
 */

function section05Context_() {
  const config = config_();

  const loaded = readDb_(config.book);
  return {
    config: config,
    db: loaded.db,
    indexes: loaded.indexes,
    user: actor_(
      loaded.db,
      cleanEmail_(Session.getActiveUser().getEmail()),
      config.domain
    )
  };
}

function section05RequireManager_(user) {
  check_(
    isManager_(user),
    'access',
    'ثبت و تغییر سفارشات مرکز به آمر محدود است.'
  );
}

function section05Text_(value, limit) {
  return String(value || '').trim().slice(0, limit || 2000);
}

function section05Nonce_() {
  return 'S05' + Utilities.getUuid().replace(/-/g, '');
}

function section05Stamp_(config, kind, id, section05Data, createAudit) {
  const loaded = readDb_(config.book);
  const old = getRow_(loaded.db, kind, id);
  const now = time_();

  check_(old, 'missing', 'رکورد یافت نشد.');

  const row = {
    ...old,
    rev: Number(old.rev || 0) + 1,
    updated: now.now,
    updatedBy: cleanEmail_(Session.getActiveUser().getEmail()),
    snapshot: {
      ...(old.snapshot || {}),
      section05: section05Data
    }
  };

  const changes = [{ kind: kind, row: row }];

  if (createAudit) {
    changes.push({
      kind: 'audit',
      row: {
        id: uuid_('AUD'),
        at: now.now,
        by: cleanEmail_(Session.getActiveUser().getEmail()),
        action: 'linkParentLetter',
        kind: kind,
        record: id,
        detail: section05Data
      }
    });
  }

  batch_(config, loaded.indexes, changes);
  return row;
}

/* Stage 1: central/original letter */

function section05CreateParent(input) {
  return locked_(function () {
    const ctx = section05Context_();
    section05RequireManager_(ctx.user);

    const d = input || {};

    const data = {
      direction: 'incoming',
      number: section05Text_(d.number, 100),
      issue: section05Text_(d.issue, 20),
      date: section05Text_(d.received || d.issue, 20),
      unit: section05Text_(d.unit, 80),
      other: section05Text_(d.issuer, 180),
      subject: section05Text_(d.subject, 300),
      details: section05Text_(d.details, 4000),
      owner: section05Text_(d.owner, 80),
      due: section05Text_(d.due, 20),
      priority: section05Text_(d.priority, 20) || 'normal',
      needsAction: 'no'
    };

    check_(
      data.number && data.issue && data.unit && data.subject,
      'required',
      'شماره، تاریخ، شعبه یا ناحیه و موضوع لازم است.'
    );

    const saved = execute_(ctx.config, {
      action: 'save',
      kind: 'letters',
      nonce: section05Nonce_(),
      data: data,
      files: Array.isArray(d.files) ? d.files : []
    });

    const parent = section05Stamp_(
      ctx.config,
      'letters',
      saved.row.id,
      {
        type: 'centralOrder',
        year: section05Text_(d.year, 12),
        signer: section05Text_(d.signer, 180),
        issuer: data.other,
        received: data.date
      },
      true
    );

    return {
      id: parent.id,
      serial: parent.snapshot?.registry?.serial || parent.id
    };
  });
}

/* Stage 2: numbered instruction under original letter */

function section05AddOrder(input) {
  return locked_(function () {
    const ctx = section05Context_();
    section05RequireManager_(ctx.user);

    const d = input || {};

    const parent = getRow_(
      ctx.db,
      'letters',
      section05Text_(d.parentLetter, 100)
    );

    check_(
      parent &&
      parent.snapshot &&
      parent.snapshot.section05 &&
      parent.snapshot.section05.type === 'centralOrder',
      'parent',
      'ابتدا مکتوب اصلی سفارشات را انتخاب کنید.'
    );

    const orderNo = section05Text_(d.orderNo, 40);

    check_(
      orderNo &&
      section05Text_(d.name, 300) &&
      section05Text_(d.unit, 80) &&
      section05Text_(d.due, 20),
      'required',
      'شماره فقره، موضوع، شعبه یا ناحیه و مهلت لازم است.'
    );

    const duplicate = ctx.db.decisions.some(function (row) {
      return row.snapshot &&
        row.snapshot.section05 &&
        row.snapshot.section05.parentLetter === parent.id &&
        String(row.snapshot.section05.orderNo) === orderNo;
    });

    check_(
      !duplicate,
      'duplicate',
      'این شماره فقره قبلاً زیر همین مکتوب ثبت شده است.'
    );

    // Existing system automatically creates one linked task for every decision.
    const saved = execute_(ctx.config, {
      action: 'save',
      kind: 'decisions',
      nonce: section05Nonce_(),
      data: {
        name: section05Text_(d.name, 300),
        unit: section05Text_(d.unit, 80),
        owner: section05Text_(d.owner, 80),
        due: section05Text_(d.due, 20),
        priority: section05Text_(d.priority, 20) || 'normal',
        details: section05Text_(d.details, 4000),

        kabulRef: parent.number,
        kabulIssuer: parent.other || 'مرکز',
        kabulDate: parent.issue || parent.date
      },
      files: Array.isArray(d.files) ? d.files : []
    });

    const order = section05Stamp_(
      ctx.config,
      'decisions',
      saved.row.id,
      {
        parentLetter: parent.id,
        orderNo: orderNo
      },
      true
    );

    const refreshed = readDb_(ctx.config.book).db;

    const task = refreshed.tasks.filter(function (row) {
      return row.sourceKind === 'decisions' &&
        row.sourceId === order.id;
    })[0];

    return {
      id: order.id,
      serial: order.snapshot?.registry?.serial || order.id,
      taskId: task ? task.id : ''
    };
  });
}

/* A separately registered departmental reply, linked to one numbered order. */
function section05AddResponse(input) {
  return locked_(function () {
    const ctx = section05Context_();
    section05RequireManager_(ctx.user);
    const d = input || {};
    const order = getRow_(ctx.db, 'decisions', section05Text_(d.order, 100));
    const flow = order && order.snapshot && order.snapshot.section05;
    check_(flow && flow.parentLetter, 'order', 'فقره سفارش معتبر نیست.');
    const parent = getRow_(ctx.db, 'letters', flow.parentLetter);
    const task = ctx.db.tasks.find(function (row) {
      return row.sourceKind === 'decisions' && row.sourceId === order.id;
    });
    check_(task, 'task', 'وظیفه تعقیب این سفارش پیدا نشد.');

    const letter = execute_(ctx.config, {
      action: 'save', kind: 'letters', nonce: section05Nonce_(),
      data: {
        direction: 'incoming', number: section05Text_(d.number, 100),
        issue: section05Text_(d.date, 20), date: section05Text_(d.date, 20),
        unit: section05Text_(d.unit, 80) || order.unit,
        other: section05Text_(d.sender, 180), subject: section05Text_(d.subject, 300) || order.name,
        thread: parent.id, project: order.project || '', needsAction: 'no',
        owner: order.owner, due: '', priority: order.priority || 'normal',
        details: section05Text_(d.details, 4000)
      }, files: Array.isArray(d.files) ? d.files : []
    });

    execute_(ctx.config, {
      action: 'save', kind: 'checks', nonce: section05Nonce_(),
      data: { task: task.id, date: section05Text_(d.date, 20), method: 'letter',
        summary: section05Text_(d.summary || d.details, 3000), stage: section05Text_(d.stage, 20) || 'progress',
        reply: letter.row.id, next: section05Text_(d.next, 20) }, files: []
    });

    const refreshed = readDb_(ctx.config.book);
    const current = getRow_(refreshed.db, 'decisions', order.id);
    const responses = Array.isArray(current.snapshot?.section05?.responses) ? current.snapshot.section05.responses : [];
    const record = { id: letter.row.id, number: letter.row.number, date: letter.row.date,
      unit: letter.row.unit, sender: letter.row.other, serial: letter.row.snapshot?.registry?.serial || letter.row.id };
    const stamped = section05Stamp_(ctx.config, 'decisions', order.id, {
      ...(current.snapshot?.section05 || {}), responses: responses.concat([record])
    }, true);
    return { id: letter.row.id, serial: record.serial, order: stamped.id };
  });
}

/* Read-only parent/order/task view */

function section05List() {
  const ctx = section05Context_();

  const taskBySource = new Map(
    ctx.db.tasks.map(function (row) {
      return [row.sourceId, row];
    })
  );

  const parents = ctx.db.letters
    .filter(function (row) {
      return readable_(ctx.db, ctx.user, 'letters', row) &&
        row.snapshot &&
        row.snapshot.section05 &&
        row.snapshot.section05.type === 'centralOrder';
    })
    .map(function (parent) {
      const orders = ctx.db.decisions
        .filter(function (row) {
          return readable_(ctx.db, ctx.user, 'decisions', row) &&
            row.snapshot &&
            row.snapshot.section05 &&
            row.snapshot.section05.parentLetter === parent.id;
        })
        .map(function (order) {
          const task = taskBySource.get(order.id);

          return {
            id: order.id,
            orderNo: order.snapshot.section05.orderNo,
            name: order.name,
            unit: order.unit,
            due: order.due,
            taskId: task ? task.id : '',
            state: task ? task.state : order.state,
            serial: order.snapshot?.registry?.serial || order.id,
            responses: Array.isArray(order.snapshot?.section05?.responses) ? order.snapshot.section05.responses : []
          };
        });

      return {
        id: parent.id,
        number: parent.number,
        subject: parent.subject,
        issuer: parent.other,
        issue: parent.issue,
        serial: parent.snapshot?.registry?.serial || parent.id,
        orders: orders
      };
    })
    .sort(function (a, b) {
      return String(b.issue).localeCompare(String(a.issue));
    });

  return {
    canWrite: isManager_(ctx.user),
    user: {
      name: ctx.user.name,
      role: ctx.user.role
    },
    units: ctx.db.units
      .filter(function (row) {
        return row.active !== 'no';
      })
      .map(function (row) {
        return { id: row.id, name: row.name };
      }),
    owners: ctx.db.users
      .filter(function (row) {
        return row.active === 'yes';
      })
      .map(function (row) {
        return { id: row.id, name: row.name };
      }),
    parents: parents
  };
}

function section05Search(query) {
  const ctx = section05Context_();
  const q = section05Text_(query, 300).toLowerCase();

  if (!q) return [];

  const results = [];

  ['letters', 'decisions', 'tasks'].forEach(function (kind) {
    ctx.db[kind].forEach(function (row) {
      if (!readable_(ctx.db, ctx.user, kind, row)) return;

      const searchable = [
        row.id,
        row.number,
        row.name,
        row.subject,
        row.details,
        row.snapshot &&
        row.snapshot.section05 &&
        row.snapshot.section05.orderNo
      ].join(' ').toLowerCase();

      if (searchable.indexOf(q) >= 0) {
        results.push({
          kind: kind,
          id: row.id,
          title: row.name || row.subject || row.number || row.id,
          state: row.state || ''
        });
      }
    });
  });

  return results.slice(0, 60);
}

function section05Qr(id) {
  const ctx = section05Context_();

  const allowed = ['letters', 'decisions', 'tasks'].some(function (kind) {
    const row = getRow_(ctx.db, kind, id);
    return row && readable_(ctx.db, ctx.user, kind, row);
  });

  check_(allowed, 'access', 'رکورد قابل دسترسی نیست.');

  return {
    id: id,
    qr: fieldFormQr_(id)
  };
}

function section05Page_() {
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<style>
  body{margin:0;background:#f4f7f8;color:#17354a;font:15px Tahoma,Arial,sans-serif}
  .wrap{max-width:980px;margin:auto;padding:16px}
  header{background:#17354a;color:#fff;border-radius:14px;padding:18px}
  h1{margin:0;font-size:22px}
  .card,form{background:#fff;border:1px solid #d5e0e3;border-radius:12px;padding:14px;margin-top:14px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}
  label{display:block;font-weight:bold;margin-top:8px}
  input,select,textarea,button{box-sizing:border-box;width:100%;padding:9px;border:1px solid #b9cbd0;border-radius:8px;font:inherit}
  textarea{min-height:90px}
  button{background:#087e8b;color:#fff;border:0;cursor:pointer;margin-top:12px;font-weight:bold}
  .tools{display:flex;flex-wrap:wrap;gap:8px}
  .tools button{width:auto}
  .hidden{display:none}
  .order{border-top:1px solid #d5e0e3;padding:10px 0}
  .muted{color:#61747b}
  @media print{form,.tools,#search,#results{display:none!important}body{background:#fff}}
</style>
</head>
<body>
<main class="wrap">
  <header>
    <h1>بخش ۰۵ — مکاتیب و اسناد</h1>
    <div>مکتوب اصلی مرکز ← فقرات سفارش ← وظایف تعقیب</div>
  </header>

  <section class="card">
    <div class="tools">
      <button onclick="toggle('parentForm')">ثبت مکتوب اصلی سفارشات مرکز</button>
      <button onclick="toggle('orderForm')">افزودن فقرۀ سفارش</button>
      <button onclick="window.print()">چاپ A4</button>
    </div>

    <label>جستجو بر اساس شماره، شناسه یا موضوع</label>
    <input id="search" oninput="searchRecords(this.value)" placeholder="جستجو…">
    <div id="results" class="muted"></div>
  </section>

  <form id="parentForm" class="hidden" onsubmit="saveParent(event)">
    <h2>مرحله ۱: ثبت مکتوب اصلی سفارشات مرکز</h2>

    <div class="grid">
      <label>سال سفارش<input name="year" required></label>
      <label>شمارۀ رسمی مکتوب<input name="number" required></label>
      <label>تاریخ صدور<input name="issue" type="date" required></label>
      <label>تاریخ دریافت<input name="received" type="date"></label>
      <label>مرجع صادرکننده<input name="issuer" required></label>
      <label>امضاکننده و سمت<input name="signer"></label>
      <label>شعبه یا ناحیۀ مسئول<select class="units" name="unit" required></select></label>
      <label>مسئول تعقیب<select class="owners" name="owner"></select></label>
      <label>مهلت کلی<input name="due" type="date"></label>
      <label>اولویت
        <select name="priority">
          <option value="normal">عادی</option>
          <option value="high">بلند</option>
          <option value="urgent">فوری</option>
        </select>
      </label>
    </div>

    <label>موضوع<input name="subject" required></label>
    <label>معلومات یا متن<textarea name="details"></textarea></label>

    <button>ذخیره مکتوب و ساخت شماره داخلی</button>
  </form>

  <form id="orderForm" class="hidden" onsubmit="saveOrder(event)">
    <h2>مرحله ۲: افزودن فقرۀ سفارش</h2>

    <label>مکتوب اصلی
      <select id="parents" name="parentLetter" required></select>
    </label>

    <div class="grid">
      <label>شماره فقره سفارش<input name="orderNo" required></label>
      <label>شعبه یا ناحیۀ مسئول<select class="units" name="unit" required></select></label>
      <label>مسئول تعقیب<select class="owners" name="owner"></select></label>
      <label>مهلت اجرا<input name="due" type="date" required></label>
      <label>اولویت
        <select name="priority">
          <option value="normal">عادی</option>
          <option value="high">بلند</option>
          <option value="urgent">فوری</option>
        </select>
      </label>
    </div>

    <label>موضوع سفارش<input name="name" required></label>
    <label>جزئیات سفارش، ملاحظات و اقدام لازم<textarea name="details" required></textarea></label>

    <button>ذخیره سفارش و ساخت وظیفۀ تعقیب</button>
  </form>

  <section id="list" class="card">در حال بارگذاری…</section>
</main>

<script>
let model = {};
let timer = null;
const byId = id => document.getElementById(id);

function callServer(name, argument) {
  return new Promise((resolve, reject) => {
    google.script.run
      .withSuccessHandler(resolve)
      .withFailureHandler(reject)[name](argument);
  });
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"]/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;'
  }[char]));
}

function toggle(id) {
  byId(id).classList.toggle('hidden');
}

function populateLists() {
  document.querySelectorAll('.units').forEach(select => {
    select.innerHTML =
      '<option value="">انتخاب کنید</option>' +
      model.units.map(item =>
        '<option value="' + escapeHtml(item.id) + '">' +
        escapeHtml(item.name) + '</option>'
      ).join('');
  });

  document.querySelectorAll('.owners').forEach(select => {
    select.innerHTML =
      '<option value="">تعیین خودکار</option>' +
      model.owners.map(item =>
        '<option value="' + escapeHtml(item.id) + '">' +
        escapeHtml(item.name) + '</option>'
      ).join('');
  });

  byId('parents').innerHTML =
    '<option value="">انتخاب کنید</option>' +
    model.parents.map(parent =>
      '<option value="' + escapeHtml(parent.id) + '">' +
      escapeHtml(parent.number) + ' — ' +
      escapeHtml(parent.subject) + '</option>'
    ).join('');
}

async function loadSection05() {
  try {
    model = await callServer('section05List');
    populateLists();

    const items = model.parents.length
      ? model.parents.map(parent => {
          const orderRows = parent.orders.length
            ? parent.orders.map(order =>
              '<div class="order">' +
                '<b>فقره ' + escapeHtml(order.orderNo) + ': ' +
                escapeHtml(order.name) + '</b><br>' +
                '<span class="muted">' +
                escapeHtml(order.unit) +
                ' · مهلت: ' + escapeHtml(order.due) +
                ' · وظیفه: ' + escapeHtml(order.taskId) +
                ' · وضعیت: ' + escapeHtml(order.state) +
                '</span></div>'
              ).join('')
            : '<p class="muted">هنوز فقرۀ سفارش ثبت نشده است.</p>';

          return '<article class="card">' +
            '<h2>' + escapeHtml(parent.number) + '</h2>' +
            '<div>' + escapeHtml(parent.subject) +
            ' · ' + escapeHtml(parent.issuer) +
            ' · ' + escapeHtml(parent.issue) + '</div>' +
            '<h3>فقرات سفارش (' + parent.orders.length + ')</h3>' +
            orderRows +
            '</article>';
        }).join('')
      : '<p>هنوز مکتوب اصلی سفارشات ثبت نشده است.</p>';

    byId('list').innerHTML =
      '<b>حساب: ' + escapeHtml(model.user.name) + '</b>' +
      (model.canWrite ? '' :
        '<p class="muted">دسترسی شما فقط برای مشاهده است.</p>') +
      items;
  } catch (error) {
    byId('list').textContent = 'خطا: ' + error.message;
  }
}

async function saveParent(event) {
  event.preventDefault();

  try {
    const result = await callServer(
      'section05CreateParent',
      Object.fromEntries(new FormData(event.target))
    );

    alert('مکتوب ذخیره شد. شماره داخلی: ' + result.serial);
    event.target.reset();
    loadSection05();
  } catch (error) {
    alert(error.message);
  }
}

async function saveOrder(event) {
  event.preventDefault();

  try {
    const result = await callServer(
      'section05AddOrder',
      Object.fromEntries(new FormData(event.target))
    );

    alert('سفارش ذخیره شد. وظیفۀ تعقیب: ' + result.taskId);
    event.target.reset();
    loadSection05();
  } catch (error) {
    alert(error.message);
  }
}

function searchRecords(value) {
  clearTimeout(timer);

  timer = setTimeout(async () => {
    if (!value) {
      byId('results').innerHTML = '';
      return;
    }

    try {
      const results = await callServer('section05Search', value);

      byId('results').innerHTML =
        results.length
          ? results.map(row =>
              '<div>' + escapeHtml(row.kind) +
              ' · ' + escapeHtml(row.id) +
              ' · ' + escapeHtml(row.title) +
              '</div>'
            ).join('')
          : 'یافت نشد';
    } catch (error) {
      byId('results').textContent = error.message;
    }
  }, 250);
}

loadSection05();
</script>
</body>
</html>`;
}
