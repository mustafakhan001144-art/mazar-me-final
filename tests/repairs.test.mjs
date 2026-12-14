import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Module } from "node:module";
import test from "node:test";
import vm from "node:vm";
import { createDecipheriv, createHmac, randomBytes } from "node:crypto";

const unified = readFileSync(new URL("../client/UnifiedCenter.html", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../client/Workflow.html", import.meta.url), "utf8");

function loadPreviewEngine(html) {
  const marker = "if(window.google&&google.script&&google.script.run)return;";
  const at = html.indexOf(marker);
  assert.ok(at > 0);
  const start = html.lastIndexOf("<script>", at);
  const end = html.indexOf("</script>", at);
  const source = html.slice(start + "<script>".length, end);
  const storage = new Map();
  const context = {
    console,
    URLSearchParams,
    Intl,
    Date,
    JSON,
    Promise,
    setTimeout,
    clearTimeout,
    location: { origin: "http://office.test", search: "", href: "http://office.test/center.html" },
    localStorage: {
      getItem: (key) => (storage.has(key) ? storage.get(key) : null),
      setItem: (key, value) => storage.set(key, String(value)),
    },
    document: {
      body: null,
      addEventListener() {},
      createElement() {
        return { style: {}, appendChild() {}, className: "", textContent: "" };
      },
    },
  };
  context.window = context;
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(source, context);
  return context;
}

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, name);
  let i = source.indexOf("{", start);
  let depth = 0;
  for (; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}") {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`unterminated ${name}`);
}

test("dashboard copy is Persian, not mixed with a stray CJK glyph", () => {
  assert.equal(unified.includes("نمای瞬时"), false);
  assert.equal(unified.includes("نمای لحظه‌ای وضعیت"), true);
});

test("map dossier control is bound without injecting record text into script", () => {
  assert.equal(unified.includes("window.__mzOpen && window.__mzOpen('\\''+p.kind"), false);
  assert.match(unified, /window\.__mzOpen=function\(kind,id\)/);
  assert.match(unified, /escapeHtml\(p\.title/);
  assert.match(unified, /escapeHtml\(row\.title\|\|row\.name\|\|row\.subject/);
  assert.match(unified, /data-kind/);
  assert.doesNotMatch(unified, /onclick="window\.__mzOpen/);
});

test("escapeHtml neutralises markup that would otherwise run in a map popup", () => {
  const fn = extractFunction(unified, "escapeHtml");
  const escapeHtml = new Function(`${fn}; return escapeHtml;`)();
  const hostile = `<img src=x onerror="alert(1)"> & "quoted"`;
  const safe = escapeHtml(hostile);
  assert.equal(safe.includes("<"), false);
  assert.equal(safe.includes(">"), false);
  assert.equal(safe.startsWith(String.fromCharCode(38) + "lt;img"), true);
  assert.equal(safe.includes(String.fromCharCode(38) + "amp;"), true);
  assert.equal(safe.includes(String.fromCharCode(38) + "quot;"), true);
});

test("QR follow-up accepts both array and {rows} search payloads", () => {
  assert.match(unified, /const rows=Array\.isArray\(result\)\?result:\(result&&result\.rows\)\|\|\[\]/);
  assert.match(unified, /S\.searchTitle=title\|\|''/);
  const normalize = (result) => (Array.isArray(result) ? result : (result && result.rows) || []);
  assert.deepEqual(normalize([{ id: "A" }]).map((r) => r.id), ["A"]);
  assert.deepEqual(normalize({ rows: [{ id: "B" }] }).map((r) => r.id), ["B"]);
  assert.deepEqual(normalize(null), []);
  assert.deepEqual(normalize({}), []);
});

test("QR payload parser keeps checklist serials and record deep links", () => {
  const fn = extractFunction(unified, "parseQrPayload");
  const parseQrPayload = new Function(`${fn}; return parseQrPayload;`)();
  assert.deepEqual(parseQrPayload("https://example/exec?workflow=1&checklist=FRM-1405-0003"), {
    type: "checklist",
    serial: "FRM-1405-0003",
  });
  assert.deepEqual(parseQrPayload("?open=projects&id=PROJ-1"), {
    type: "record",
    kind: "projects",
    id: "PROJ-1",
  });
  assert.equal(parseQrPayload(""), null);
  assert.equal(parseQrPayload("   "), null);
});

test("both print surfaces declare A4 and do not hide the sheet header", () => {
  for (const html of [unified, workflow]) {
    assert.match(html, /@page\{size:A4;margin:12mm\}/);
    assert.equal(html.includes(".report-brand, .print-head { display: none !important; }"), false);
    assert.match(html, /#printArea \.print-head, #printRecord \.print-head/);
  }
  assert.match(workflow, /print-kicker/);
  assert.match(workflow, /چک‌لیست‌ها و فورم‌ها/);
  assert.match(workflow, /نظارت مردمی · ناحیه /);
});

test("solar calendar round-trips official new-year and a leap day", () => {
  const start = unified.indexOf("var MZCAL = (function () {");
  const end = unified.indexOf("})();", start);
  assert.ok(start > 0 && end > start);
  const MZCAL = new Function(`${unified.slice(start, end + 5)}; return MZCAL;`)();
  assert.equal(MZCAL.toISO("1404/01/01", "solar"), "2025-03-21");
  assert.equal(MZCAL.toISO("۱۴۰۴/۰۱/۰۱", "solar"), "2025-03-21");
  assert.equal(MZCAL.toISO("1405/01/01", "solar"), "2026-03-21");
  const leap = MZCAL.convert("1403/12/30", "solar");
  assert.equal(leap.solar, "1403/12/30");
  assert.equal(leap.iso, "2025-03-20");
  assert.throws(() => MZCAL.toISO("1404/12/30", "solar"));
  const back = MZCAL.fromISO("2026-03-21");
  assert.equal(back.solar, "1405/01/01");
});

test("record lists stay complete and search text survives a redraw", () => {
  assert.equal(unified.includes("desk-filters"), false);
  assert.equal(unified.includes("button('محیط کامل'"), false);
  assert.match(unified, /if\(S\.query\)input\.value=S\.query/);
  assert.match(unified, /rows\.slice\(0,8\)/);
  assert.equal(workflow.includes("desk-filter"), false);
  assert.equal(unified.includes("نگاه آمر"), false);
  assert.equal(workflow.includes("نگاه آمر"), false);
});

test("field form, authority follow-up, and citizen CAPA stay linked through closure", async () => {
  const engine = await loadPreviewEngine(unified);
  const call = (name, ...args) =>
    new Promise((resolve, reject) => {
      engine.google.script.run
        .withSuccessHandler(resolve)
        .withFailureHandler((err) => reject(new Error(err && err.message || String(err))))
        [name](...args);
    });

  const made = await call("workflowHubCreateFieldForm", {
    category: "project",
    target: "بازدید آزمایشی",
    unit: "U-08",
    scheduledDate: "2026-11-30",
    location: "ناحیه ۸",
    purpose: "کنترول",
  });
  const submitted = await call("workflowHubSubmitFieldForm", {
    serial: made.serial,
    observations: "کیفیت قابل قبول است",
    answers: [{ questionId: "q1", score: "4", text: "مطابق نقشه", evidence: "عکس" }],
  });
  assert.equal(submitted.serial, made.serial);
  const dossier = await call("workflowHubChecklistDossier", made.serial);
  assert.equal(dossier.form.Status, "ارسال برای بررسی");
  assert.equal(dossier.answers.length, 1);
  assert.equal(dossier.canComplete, false);

  const inspections = await call("unifiedCenterRecords", "inspections");
  const linked = inspections.rows.find((row) => row.number === made.serial || row.serial === dossier.form.Linked_Record);
  assert.ok(linked, "submitted field form must open a linked inspection");
  const full = await call("unifiedCenterDossier", "inspections", linked.id);
  assert.equal(full.state, "review");
  assert.equal(full.mayReview, true);
  await call("unifiedCenterAction", { action: "approve", kind: "inspections", id: linked.id, rev: full.rev });
  const approved = await call("workflowHubChecklistDossier", made.serial);
  assert.equal(approved.form.Status, "تأیید شده");
  const closed = await call("unifiedCenterDossier", "inspections", linked.id);
  await call("unifiedCenterAction", { action: "archive", kind: "inspections", id: linked.id, rev: closed.rev });
  const archived = await call("workflowHubChecklistDossier", made.serial);
  assert.equal(archived.form.Status, "ختم شده");

  const bundle = await call("workflowHubCreateAuthorityBundle", {
    type: "decision",
    master: { officialNumber: "۴۴", issueDate: "2026-11-20", unit: "U-ME", subject: "هماهنگی نواحی", details: "پیگیری" },
    items: [{ clauseNo: "۱", subject: "ارسال پلان", unit: "U-03", deadline: "2026-12-01", details: "هفتگی" }],
  });
  assert.equal(bundle.instructions.length, 1);
  const authority = await call("workflowHubAuthorityDossier", bundle.authorityId);
  assert.equal(authority.instructions[0].Subject, "ارسال پلان");
  await call("workflowHubUpdateAuthorityInstruction", {
    instructionId: authority.instructions[0].Instruction_ID,
    status: "ختم تأیید شده",
    managerClosureNote: "اجرا تأیید شد",
  });
  const after = await call("workflowHubAuthorityDossier", bundle.authorityId);
  assert.equal(after.authority.Status, "ختم تأیید شده");
  const tasks = await call("unifiedCenterRecords", "tasks");
  const task = tasks.rows.find((row) => row.serial === authority.instructions[0].Linked_Task);
  assert.equal(task.state, "verified");

  const capa = await call("workflowHubCreateCapa", {
    name: "پیگیری شکایت FB-1405-001",
    unit: "U-03",
    deadline: "2026-12-05",
    description: "آب‌ماندگی",
    recommendation: "لایروبی",
    feedbackId: "FB-1405-001",
  });
  assert.match(capa.capaId, /^FND-/);
  const boot = await call("workflowHubBootstrap");
  const feedback = boot.feedback.find((row) => row.Feedback_ID === "FB-1405-001");
  assert.equal(feedback.Linked_CAPA_ID, capa.capaId);
  assert.equal(feedback.Status, "در حال پیگیری");
});

test("follow-up list keeps one row when a task repeats its letter or decision", () => {
  const fn = extractFunction(unified, "foldFollowUps");
  const foldFollowUps = new Function(`${fn}; return foldFollowUps;`)();
  const rows = [
    {id: "t1", kind: "tasks", title: "ارسال گزارش نتایج بررسی سال 1402 ه ش شاروالی شهر مزارشریف", due: "2026-11-07"},
    {id: "d1", kind: "decisions", title: "ارسال گزارش نتایج بررسی سال 1402 ه ش شاروالی شهر مزارشریف", due: "2026-11-07"},
    {id: "t2", kind: "tasks", title: "پیرامون معلومات در ارتباط گزارش فعالیت ها و اجراآت", due: "2026-11-12"},
    {id: "l1", kind: "letters", title: "پیرامون معلومات در ارتباط گزارش فعالیت ها و اجراآت", due: "2026-11-12"},
    {id: "l2", kind: "letters", title: "پیرامون معلومات در ارتباط گزارش فعالیت ها و اجراآت", due: "2026-11-12"},
    {id: "l3", kind: "letters", title: "پیرامون معلومات در ارتباط مشخصات تخنیکی و معیار های تعیین شده", due: "2026-11-12"},
  ];
  const folded = foldFollowUps(rows);
  assert.equal(folded.length, 3);
  assert.equal(folded[0].id, "t1");
  assert.equal(folded[0].kindLabel, "وظیفه · فیصله");
  assert.equal(folded[1].id, "t2");
  assert.equal(folded[2].kind, "letters");
  assert.equal(unified.includes("searchParams.set('index','1')"), false);
  assert.equal(unified.includes("ویرایش در محیط کامل"), false);
  assert.match(unified, /function chartPanel/);
  assert.match(unified, /بازدید، یافته و پیگیری همین پروژه/);
  assert.equal(workflow.includes("window.open"), false);
});

test("office channels notify without storing a secret in the page", () => {
  assert.match(unified, /function assistantPanel/);
  assert.match(unified, /function channelPanel/);
  assert.match(unified, /mazarSaveOfficeChannels/);
  assert.match(unified, /officeNotice\(/);
  assert.equal(unified.includes("sk-"), false);
  assert.match(workflow, /officeNotice\(/);
  assert.match(unified, /qs\.get\('citizen'\)==='1'/);
  assert.match(unified, /renderCitizenForm/);
  assert.match(workflow, /q\.get\('citizen'\)==='1'/);
  assert.match(unified, /93776001749/);
});

test("citizen text is sealed with AES-256-CBC and a separate HMAC", () => {
  const loaded = new Module("mzcipher");
  loaded.filename = fileURLToPath(new URL("../server/mzcipher.js", import.meta.url));
  loaded._compile(readFileSync(loaded.filename, "utf8"), loaded.filename);
  const cipher = loaded.exports;
  const key = randomBytes(64);
  const iv = randomBytes(16);
  const plain = "پیام شهروند 0700000000";
  const token = cipher.seal(plain, Array.from(key), Array.from(iv));
  assert.equal(cipher.open(token, Array.from(key)), plain);
  assert.equal(token.includes(plain), false);
  const parts = token.split(".");
  const ct = Buffer.from(parts[2], "base64");
  const decipher = createDecipheriv("aes-256-cbc", key.subarray(0, 32), iv);
  assert.equal(Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8"), plain);
  const mac = createHmac("sha256", key.subarray(32, 64)).update(Buffer.concat([iv, ct])).digest();
  assert.equal(mac.equals(Buffer.from(parts[3], "base64")), true);
  assert.throws(() => cipher.open(token, Array.from(randomBytes(64))));
  assert.match(unified, /async function mzClientSeal/);
  assert.match(unified, /جواز و نقشه تأییدشده/);
  assert.match(readFileSync(new URL("../server/OfficeOps.gs", import.meta.url), "utf8"), /1ltPwKEYl5bQbCwog6xUItR8WIdDu5Zwhth77BNy_IfI/);
  assert.match(workflow, /mazarSaveFormQuestions/);
});


test("evaluation preview persists an exact deadline and retries the same draft only once", async () => {
  const engine=loadPreviewEngine(unified);
  const call=(name,...args)=>new Promise((resolve,reject)=>{
    engine.google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[name](...args);
  });
  const settings=await call("mazarEvalSettings");
  assert.match(settings.today,/^\d{4}-\d{2}-\d{2}$/);
  assert.ok(settings.sources.length);
  const req={source:settings.sources[0].id,period:settings.periods[0].id,due:'custom',today:settings.today,
    exactDue:settings.today,items:'Approved schedule\nSigned results',nonce:'preview-request-0001'};
  const saved=await call("mazarEvalCreateRequest",req);
  assert.ok(saved.id);
  assert.equal(saved.due,settings.today);
  assert.equal((await call("mazarEvalCreateRequest",req)).id,saved.id);
  assert.equal((await call("mazarEvalCreateRequest",req)).replayed,true);
  await assert.rejects(call("mazarEvalCreateRequest",{...req,items:'Different documents'}));
  await call("mazarPreviewRole","MAYOR");
  await assert.rejects(call("mazarEvalCreateRequest",{...req,nonce:'preview-request-0002'}));
});

test("dashboard queue ranks urgent work, separates deadlines, and never hides different IDs with the same title", () => {
  const make=vm.runInNewContext(`(${extractFunction(unified,"commandQueueRows")})`);
  const data=[
    {kind:'letters',id:'a',title:'Same title',due:'2026-12-03'},
    {kind:'letters',id:'b',title:'Same title',due:'2026-12-03'},
    {kind:'tasks',id:'urgent',priority:'urgent',due:'2026-12-28'},
    {kind:'tasks',id:'old',due:'2026-12-01'},
    {kind:'decisions',id:'today',due:'2026-12-02'},
    {kind:'findings',id:'week-end',due:'2026-12-09'},
    {kind:'findings',id:'later',due:'2026-12-10'},
    {kind:'findings',id:'no-date',due:'تعیین نشده'},
    {kind:'tasks',id:'old',due:''},
    {kind:'tasks',title:'No dossier'}
  ];
  const result=make(data,'2026-12-02');
  assert.deepEqual(Array.from(result,x=>[x.id,x.bucket]),[
    ['old','overdue'],['urgent','urgent'],['today','today'],['a','week'],['b','week'],
    ['week-end','week'],['later','later'],['no-date','later']
  ]);
  assert.equal(result[7].due,'');
  assert.equal(make(undefined,'2026-12-02').length,0);
});

test("dashboard explains a slow response without allowing a stale request to redraw the view", () => {
  const client = readFileSync(new URL("../client/UnifiedCenter.html", import.meta.url), "utf8");
  const slowNotice = "دریافت شاخص‌ها زمان می‌گیرد";
  for (const source of [unified, client]) {
    assert.match(source, /const slow=S\.dashboardSlow/);
    assert.match(source, /'aria-live':'polite'/);
    assert.ok(source.includes(slowNotice));
    assert.match(source, /S\.dashboardSlow=false;\s*const slowTimer=setTimeout/);
    assert.match(source, /S\.boot===boot&&request===dashboardRequest&&S\.view==='dashboard'/);
    assert.match(source, /clearTimeout\(slowTimer\)/);
  }
  assert.equal(unified, client);
});
