/* ═══════════════════════════════════════════════════════════════════
   MZ_Analytics.gs — Mazar M&E Analytics
   فقط توابع جدید. هیچ تابع موجودی بازتعریف نمی‌شود.
   
   برای فعال شدن:
   1. در execute_() شاخه‌های جدید اضافه کن (پایین توضیح داده شده)
   2. یا مستقیماً از rpc() قبل از execute_() صدا بزن
   ═══════════════════════════════════════════════════════════════════ */

/* ─────────────────────────────────────────────────────────────────
   DISTRICT SCORECARD — 100 points
   ───────────────────────────────────────────────────────────────── */
const SCORECARD_WEIGHTS_ = Object.freeze({
  ADM: { weight: 10, label: 'امور اداری و کارمندان',
    metrics: ['ADM01','ADM02','ADM03','ADM04','ADM05','ADM06','ADM07','ADM08','ADM09'] },
  PLN: { weight: 10, label: 'تطبیق پلان',
    metrics: ['PLN01','PLN02','PLN03','PLN04','PLN05','PLN06'] },
  SAN: { weight: 20, label: 'تنظیف و پاکی شهر',
    metrics: ['SAN01','SAN02','SAN03','SAN04','SAN05','SAN06','SAN07','SAN08','SAN09'] },
  INF: { weight: 10, label: 'سرک‌ها و زیربناها',
    metrics: ['INF01','INF02','INF03','INF04','INF05','INF06','INF07','INF08','INF09'] },
  BLD: { weight: 15, label: 'کنترول ساختمان‌ها',
    metrics: ['BLD01','BLD02','BLD03','BLD04','BLD05','BLD06','BLD07','BLD08','BLD09','BLD10','BLD11'] },
  MKT: { weight: 10, label: 'تنظیم مارکیت‌ها',
    metrics: ['MKT01','MKT02','MKT03','MKT04','MKT05','MKT06','MKT07','MKT08','MKT09'] },
  GRN: { weight: 5, label: 'سرسبزی و محیط زیست',
    metrics: ['GRN01','GRN02','GRN03','GRN04','GRN05','GRN06','GRN07'] },
  REV: { weight: 15, label: 'عواید و محصولات',
    metrics: ['REV01','REV02','REV03','REV04','REV05'] },
  CMP: { weight: 5, label: 'شکایات و خدمات مراجعین',
    metrics: ['CMP01','CMP02','CMP03','CMP04','CMP05','CMP06','CMP07'] }
});

const METRIC_RULES_ = Object.freeze({
  ADM01: { num: 'ADM02', den: 'ADM01', label: 'تکمیل بست‌ها' },
  ADM05: { num: 'ADM05', den: 'ADM04', label: 'حضور کارمندان' },
  ADM07: { num: 'ADM07', den: 'ADM04', label: 'لایحه وظایف' },
  ADM09: { num: 'ADM09', den: 'ADM08', label: 'تکمیل وظایف ماهانه' },
  SAN07: { num: 'SAN07', den: 'SAN07', label: 'سطل‌های فعال' },
  SAN08: { num: 'SAN08', den: 'SAN08', label: 'وسایط فعال' },
  SAN09: { num: 'SAN09', den: 'SAN09', label: 'کارگران حاضر' },
  INF04: { num: 'INF04', den: 'INF02', label: 'ترمیم چقری‌ها' },
  INF06: { num: 'INF06', den: 'INF05', label: 'پاک‌کاری آبروها' },
  BLD02: { num: 'BLD02', den: 'BLD01', label: 'ساختمان‌های دارای جواز' },
  BLD09: { num: 'BLD09', den: 'BLD05', label: 'تخطی‌های اصلاح‌شده' },
  MKT02: { num: 'MKT02', den: 'MKT01', label: 'دکاکین دارای جواز' },
  MKT07: { num: 'MKT07', den: 'MKT05', label: 'رفع اشغال پیاده‌رو' },
  MKT09: { num: 'MKT09', den: 'MKT08', label: 'تخطی‌های اصلاح‌شده' },
  GRN04: { num: 'GRN04', den: 'GRN03', label: 'بقای نهال‌ها' },
  CMP04: { num: 'CMP04', den: 'CMP02', label: 'شکایات حل‌شده' },
  CMP07: { num: 'CMP07', den: 'CMP06', label: 'تکمیل درخواست‌ها' }
});

function computeDistrictScore_(db, nahiaId, period) {
  if (!nahiaId) return { nahiaId: '', score: null, message: 'شماره ناحیه لازم است.' };
  const evals = (db.districtEvaluations || []).filter(function (r) {
    return r.nahiaId === nahiaId && r.state === 'verified' &&
      (!period || (r.date >= period.from && r.date <= period.to));
  });
  if (!evals.length) {
    return { nahiaId: nahiaId, period: period, score: null, message: 'ارزیابی تأییدشده وجود ندارد.' };
  }
  const latest = evals.sort(function (a, b) {
    return String(b.date || '').localeCompare(String(a.date || ''));
  })[0];
  const results = latest.metrics || {};
  const sections = {};
  let totalWeighted = 0;
  let totalWeight = 0;
  const sectionKeys = Object.keys(SCORECARD_WEIGHTS_);

  for (let s = 0; s < sectionKeys.length; s++) {
    const key = sectionKeys[s];
    const cfg = SCORECARD_WEIGHTS_[key];
    let earned = 0;
    let assessable = 0;
    const details = [];

    for (let m = 0; m < cfg.metrics.length; m++) {
      const metricId = cfg.metrics[m];
      const rule = METRIC_RULES_[metricId];
      const result = results[metricId];
      if (!result || result.status !== 'verified' || result.verified == null) {
        details.push({ id: metricId, status: (result && result.status) || 'missing', points: 0 });
        continue;
      }
      assessable++;
      if (rule) {
        const num = Number((results[rule.num] || {}).verified) || 0;
        const den = Number((results[rule.den] || {}).verified) || 0;
        if (den > 0) {
          const ratio = Math.min(1, num / den);
          const points = (cfg.weight / cfg.metrics.length) * ratio;
          earned += points;
          details.push({ id: metricId, label: rule.label, num: num, den: den, ratio: ratio, points: points });
        } else {
          details.push({ id: metricId, label: rule.label, status: 'no_denominator', points: 0 });
        }
      }
    }

    sections[key] = {
      label: cfg.label, weight: cfg.weight,
      earned: Math.round(earned * 100) / 100,
      assessable: assessable, total: cfg.metrics.length, details: details
    };
    totalWeighted += earned;
    totalWeight += cfg.weight;
  }

  const coverage = totalWeight > 0 ? totalWeight / 100 : 0;
  const finalScore = coverage >= 1 ? Math.round(totalWeighted * 100) / 100 : null;

  return {
    nahiaId: nahiaId,
    period: latest.period || period,
    date: latest.date,
    sections: sections,
    totalWeighted: Math.round(totalWeighted * 100) / 100,
    totalWeight: totalWeight,
    coverage: coverage,
    finalScore: finalScore,
    classification: finalScore === null ? null : classifyScore_(finalScore),
    missingSections: Object.keys(sections).filter(function (k) { return sections[k].assessable === 0; })
  };
}

function classifyScore_(score) {
  if (score >= 90) return { key: 'excellent', label: 'عالی' };
  if (score >= 80) return { key: 'verygood', label: 'بسیار خوب' };
  if (score >= 70) return { key: 'good', label: 'خوب' };
  if (score >= 60) return { key: 'average', label: 'متوسط' };
  if (score >= 40) return { key: 'weak', label: 'ضعیف' };
  return { key: 'veryweak', label: 'بسیار ضعیف' };
}

function districtGrid_(db) {
  const today = Utilities.formatDate(new Date(), 'Asia/Kabul', 'yyyy-MM-dd');
  const grid = [];
  for (let i = 1; i <= 12; i++) {
    const unitId = 'U08-' + String(i).padStart(2, '0');
    const unit = (db.units || []).find(function (u) { return u.id === unitId; });
    const score = computeDistrictScore_(db, unitId, null);
    const latestEval = (db.districtEvaluations || [])
      .filter(function (e) { return e.nahiaId === unitId && e.state === 'verified'; })
      .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); })[0];
    grid.push({
      nahiaId: unitId,
      name: unit ? unit.name : ('ناحیه ' + i),
      score: score.finalScore,
      classification: score.classification,
      lastVisit: latestEval ? latestEval.date : '',
      findings: (db.findings || []).filter(function (f) {
        return f.district === unitId && ['verified','archived'].indexOf(f.state) < 0;
      }).length,
      overdue: (db.tasks || []).filter(function (t) {
        return t.district === unitId && t.due < today && ['verified','archived'].indexOf(t.state) < 0;
      }).length,
      coverage: score.coverage
    });
  }
  return grid;
}

/* ─────────────────────────────────────────────────────────────────
   TRIANGULATION — claimed / paid / observed
   ───────────────────────────────────────────────────────────────── */
function computeTriangulation_(db, contractId) {
  const c = (db.contracts || []).find(function (r) { return r.id === contractId; });
  if (!c) return null;
  const project = (db.projects || []).find(function (r) { return r.id === c.project; });
  if (!project) return null;

  const claimed = Number(project.reported) || 0;
  const observed = Number(project.verified) || 0;
  const paid = Number((c.snapshot || {}).paidPercent) || 0;
  const claimVsObs = Math.abs(claimed - observed);
  const paidVsObs = Math.abs(paid - observed);

  let flag = 'GREEN';
  if (claimVsObs > 20 || paidVsObs > 25) flag = 'RED';
  else if (claimVsObs > 10 || paidVsObs > 15) flag = 'AMBER';

  return {
    contractId: c.id,
    projectId: project.id,
    projectName: project.name,
    claimed: claimed,
    paid: paid,
    observed: observed,
    claimVsObs: claimVsObs,
    paidVsObs: paidVsObs,
    flag: flag,
    paymentHold: flag === 'RED',
    checkedAt: new Date().toISOString()
  };
}

function allTriangulations_(db) {
  return (db.contracts || [])
    .filter(function (c) { return ['draft','archived'].indexOf(c.state) < 0; })
    .map(function (c) { return computeTriangulation_(db, c.id); })
    .filter(Boolean);
}

/* ─────────────────────────────────────────────────────────────────
   DUAL QR
   ───────────────────────────────────────────────────────────────── */
function getDualQrUrls_(recordId, kind) {
  if (!recordId) throw Object.assign(new Error('recordId لازم است.'), { code: 'input' });
  const base = ScriptApp.getService().getUrl();
  const secret = PropertiesService.getScriptProperties().getProperty('MZ_QR_SECRET');
  if (!secret) throw Object.assign(new Error('MZ_QR_SECRET تنظیم نشده است.'), { code: 'config' });

  const today = Utilities.formatDate(new Date(), 'Asia/Kabul', 'yyyy-MM-dd');
  const signature = Utilities.computeHmacSha256Signature(recordId + '|' + today, secret);
  const token = signature.map(function (b) {
    return ((b & 0xff) + 0x100).toString(16).slice(1);
  }).join('').slice(0, 16);

  return {
    internal: base + '?page=index&open=' + (kind || 'inspection') + '&id=' + encodeURIComponent(recordId),
    external: base + '?page=public&track=' + encodeURIComponent(recordId) + '&t=' + token,
    externalToken: token,
    generatedAt: today
  };
}

function trackVisit_(db, token) {
  const match = String(token || '').match(/^(.+):([a-f0-9]{16})$/i);
  if (!match) return { error: 'توکن نامعتبر' };
  const recordId = match[1];
  const receivedToken = match[2];

  const secret = PropertiesService.getScriptProperties().getProperty('MZ_QR_SECRET');
  const today = Utilities.formatDate(new Date(), 'Asia/Kabul', 'yyyy-MM-dd');
  const signature = Utilities.computeHmacSha256Signature(recordId + '|' + today, secret);
  const expected = signature.map(function (b) {
    return ((b & 0xff) + 0x100).toString(16).slice(1);
  }).join('').slice(0, 16);

  if (receivedToken !== expected) return { error: 'توکن منقضی یا نامعتبر است.' };

  const record = (db.inspections || []).find(function (r) { return r.id === recordId; });
  if (!record) return { error: 'رکورد یافت نشد.' };

  const unit = (db.units || []).find(function (u) { return u.id === record.unit; });
  return {
    id: recordId,
    date: record.date,
    unit: unit ? unit.name : '',
    subject: 'بازدید نظارتی',
    status: record.state === 'verified' ? 'تأییدشده' : 'در حال بررسی'
  };
}