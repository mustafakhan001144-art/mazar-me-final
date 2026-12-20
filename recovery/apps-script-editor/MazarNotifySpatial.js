/**
 * Mazar M&E — WhatsApp notifications + Spatial Intelligence
 * =========================================================
 * Additive module (safe with existing Code.js WhatsApp Cloud API).
 *
 * WhatsApp:
 *  - Uses existing MZ_WA_* script properties when configured
 *  - Extra: MZ_WA_GROUP_NUMBERS (comma-separated E.164 phones for group/channel staff)
 *  - mazarNotifyWhatsApp(message) — admin broadcast to group numbers
 *  - Auto-notify hooks for overdue follow-ups & spatial alerts
 *
 * Spatial intelligence:
 *  - Detect geographic outliers (far from local mean of points)
 *  - Detect dense hotspots (many points in small radius)
 *  - Priority / open-violation emphasis for field visit planning
 *  - Dashboard payload: suggested visit list with coordinates
 */

/* ─── WhatsApp group / channel notify ───────────────────────────────────── */

function mzWaGroupNumbers_(config) {
  config = config || config_();
  const raw = String((config.p && config.p.MZ_WA_GROUP_NUMBERS) || props_().getProperty('MZ_WA_GROUP_NUMBERS') || '').trim();
  if (!raw) return [];
  return raw.split(/[,\s;]+/).map(function(n) {
    n = String(n || '').trim();
    if (!n) return '';
    if (n.charAt(0) !== '+') n = '+' + n.replace(/[^\d]/g, '');
    return /^\+\d{10,15}$/.test(n) ? n : '';
  }).filter(Boolean);
}

/**
 * Send a free-text WhatsApp message via Cloud API (requires template OR
 * an open customer-care window). Falls back to template if free text fails.
 */
function mzWaSendText_(config, phone, body) {
  const setup = (typeof waSetup_ === 'function') ? waSetup_(config) : { configured: false };
  if (!setup.configured) {
    return { status: 'skipped', error: 'WhatsApp هنوز پیکربندی نشده است (MZ_WA_TOKEN / PHONE_ID / ...).' };
  }
  const p = config.p || props_().getProperties();
  const to = String(phone || '').replace(/^\+/, '');
  try {
    const response = UrlFetchApp.fetch(
      'https://graph.facebook.com/' + p.MZ_WA_API_VERSION + '/' + p.MZ_WA_PHONE_ID + '/messages',
      {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + String(p.MZ_WA_TOKEN || '').trim() },
        payload: JSON.stringify({
          messaging_product: 'whatsapp',
          to: to,
          type: 'text',
          text: { preview_url: false, body: String(body || '').slice(0, 1500) }
        }),
        muteHttpExceptions: true
      }
    );
    const code = response.getResponseCode();
    const json = JSON.parse(response.getContentText() || '{}');
    if (code >= 200 && code < 300) {
      return { status: 'accepted', id: (json.messages && json.messages[0] && json.messages[0].id) || '' };
    }
    // Fallback to approved template if free-text not allowed
    if (typeof sendWhatsAppTemplate_ === 'function') {
      return sendWhatsAppTemplate_(config, phone.charAt(0) === '+' ? phone : ('+' + phone));
    }
    return { status: 'failed', error: 'HTTP ' + code + ' ' + (json.error && json.error.message || '') };
  } catch (err) {
    return { status: 'failed', error: String(err.message || err) };
  }
}

/**
 * Broadcast a message to all configured group/channel numbers.
 * Admin only.
 */
function mazarNotifyWhatsApp(message, options) {
  options = options || {};
  const ctx = (typeof mzRequireAdmin_ === 'function') ? mzRequireAdmin_() : null;
  const config = (ctx && ctx.config) || config_();
  const numbers = mzWaGroupNumbers_(config);
  if (!numbers.length) {
    throw Object.assign(new Error('شماره‌های گروه واتساپ تنظیم نشده است. خاصیت MZ_WA_GROUP_NUMBERS را با شماره‌های بین‌المللی (مثال: +9370...,+9379...) پر کنید.'), { code: 'setup' });
  }
  const text = String(message || '').trim();
  if (!text) throw Object.assign(new Error('متن پیام خالی است.'), { code: 'input' });

  const results = numbers.map(function(phone) {
    const r = mzWaSendText_(config, phone, text);
    return { phone: phone, status: r.status, id: r.id || '', error: r.error || '' };
  });

  // Audit
  try {
    const loaded = readDb_(config.book, ['audit']);
    const changes = [{
      kind: 'audit',
      row: {
        id: (typeof uuid_ === 'function' ? uuid_('AUD') : 'AUD-' + Utilities.getUuid()),
        at: time_().now,
        by: (ctx && ctx.user && ctx.user.id) || 'system',
        action: 'whatsappBroadcast',
        kind: 'notices',
        record: '',
        detail: { recipients: numbers.length, preview: text.slice(0, 200), results: results }
      }
    }];
    if (typeof batch_ === 'function') batch_(config, loaded.indexes || emptyIndexes_(), changes);
  } catch (e) { console.warn('wa audit', e); }

  return {
    sent: results.filter(function(r) { return r.status === 'accepted'; }).length,
    total: results.length,
    results: results
  };
}

/**
 * Save / update group numbers (admin). Accepts comma-separated string.
 */
function mazarSetWhatsAppGroupNumbers(numbersText) {
  const ctx = (typeof mzRequireAdmin_ === 'function') ? mzRequireAdmin_() : null;
  const cleaned = String(numbersText || '').split(/[,\s;]+/).map(function(n) {
    n = String(n || '').trim();
    if (!n) return '';
    if (n.charAt(0) !== '+') n = '+' + n.replace(/[^\d]/g, '');
    return /^\+\d{10,15}$/.test(n) ? n : '';
  }).filter(Boolean);
  props_().setProperty('MZ_WA_GROUP_NUMBERS', cleaned.join(','));
  return { ok: true, count: cleaned.length, numbers: cleaned };
}

/**
 * Build a concise operational digest and push to WhatsApp group.
 */
function mazarPushDailyDigestToWhatsAppSpatial_() {
  const overview = (typeof mzProfessionalOverview_ === 'function')
    ? mzProfessionalOverview_()
    : null;
  const spatial = mzSpatialIntelligence_();
  const lines = [];
  lines.push('📊 گزارش عملیاتی مزار — نظارت و ارزیابی');
  if (overview && overview.kpis) {
    const k = overview.kpis;
    lines.push('وظایف باز: ' + (k.openTasks || 0) + ' | معوق: ' + (k.overdueTasks || 0));
    lines.push('یافته‌های باز: ' + (k.openFindings || 0) + ' | معوق: ' + (k.overdueFindings || 0));
    lines.push('مکاتیب نیازمند اقدام: ' + (k.lettersNeedingAction || 0));
    lines.push('پروژه‌های فعال: ' + (k.activeProjects || 0));
  }
  if (spatial && spatial.alerts && spatial.alerts.length) {
    lines.push('⚠️ هشدار مکانی: ' + spatial.alerts.length + ' مورد');
    spatial.alerts.slice(0, 5).forEach(function(a, i) {
      lines.push((i + 1) + ') ' + a.title + ' — ' + a.reason);
      if (a.lat && a.lng) lines.push('   📍 ' + a.lat + ', ' + a.lng);
    });
  }
  if (spatial && spatial.visitSuggestions && spatial.visitSuggestions.length) {
    lines.push('🗺️ پیشنهاد بازدید: ' + spatial.visitSuggestions.length + ' نقطه');
  }
  lines.push('زمان: ' + (time_().now || new Date().toISOString()));
  return mazarNotifyWhatsApp(lines.join('\n'));
}

/* ─── Spatial intelligence ──────────────────────────────────────────────── */

function mzHaversineKm_(a, b) {
  const R = 6371;
  const toRad = function(d) { return d * Math.PI / 180; };
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Core spatial analysis over projects / inspections / violations.
 */
function mzSpatialIntelligence_(ctx) {
  ctx = ctx || (typeof ucContext_ === 'function' ? ucContext_() : null);
  const points = (typeof mzMapPoints_ === 'function' && ctx)
    ? mzMapPoints_(ctx)
    : [];

  if (!points.length) {
    return {
      totalPoints: 0,
      center: { lat: 36.7069, lng: 67.1109 },
      outliers: [],
      hotspots: [],
      alerts: [],
      visitSuggestions: []
    };
  }

  // Mean center
  var sumLat = 0, sumLng = 0;
  points.forEach(function(p) { sumLat += p.lat; sumLng += p.lng; });
  const center = { lat: sumLat / points.length, lng: sumLng / points.length };

  // Distance stats
  const distances = points.map(function(p) {
    return { point: p, km: mzHaversineKm_(center, p) };
  });
  distances.sort(function(a, b) { return a.km - b.km; });
  const meanKm = distances.reduce(function(s, d) { return s + d.km; }, 0) / distances.length;
  const variance = distances.reduce(function(s, d) { return s + Math.pow(d.km - meanKm, 2); }, 0) / distances.length;
  const stdKm = Math.sqrt(variance) || 0.001;

  // Outliers: farther than mean + 1.5 * std (or top distant buildings)
  const outlierThreshold = meanKm + 1.5 * stdKm;
  const outliers = distances.filter(function(d) {
    return d.km >= outlierThreshold && d.km > 0.8; // at least ~800m from center
  }).map(function(d) {
    return {
      kind: d.point.kind,
      id: d.point.id,
      title: d.point.title,
      serial: d.point.serial,
      lat: d.point.lat,
      lng: d.point.lng,
      location: d.point.location,
      distanceKm: Math.round(d.km * 100) / 100,
      reason: 'دور از مرکز تجمع نقاط (' + (Math.round(d.km * 10) / 10) + ' کیلومتر)'
    };
  });

  // Hotspots: simple grid density (approx 400m cells)
  const cellSize = 0.004; // ~400m latitude
  const grid = {};
  points.forEach(function(p) {
    const key = Math.floor(p.lat / cellSize) + ':' + Math.floor(p.lng / cellSize);
    if (!grid[key]) grid[key] = [];
    grid[key].push(p);
  });
  const hotspots = Object.keys(grid).map(function(key) {
    const arr = grid[key];
    if (arr.length < 3) return null;
    var la = 0, ln = 0;
    arr.forEach(function(p) { la += p.lat; ln += p.lng; });
    return {
      count: arr.length,
      lat: la / arr.length,
      lng: ln / arr.length,
      kinds: arr.reduce(function(acc, p) {
        acc[p.kind] = (acc[p.kind] || 0) + 1;
        return acc;
      }, {}),
      sampleTitles: arr.slice(0, 3).map(function(p) { return p.title; })
    };
  }).filter(Boolean).sort(function(a, b) { return b.count - a.count; }).slice(0, 12);

  // Building / violation emphasis — "higher than average" activity signal
  const buildingPoints = points.filter(function(p) { return p.kind === 'violations'; });
  const avgBuildingsPerHotspot = hotspots.length
    ? hotspots.reduce(function(s, h) { return s + (h.kinds.violations || 0); }, 0) / hotspots.length
    : 0;

  const elevatedBuildings = hotspots
    .filter(function(h) { return (h.kinds.violations || 0) > Math.max(1, avgBuildingsPerHotspot); })
    .map(function(h) {
      return {
        kind: 'violations',
        id: '',
        title: 'تراکم ساختمانی بالاتر از میانگین',
        lat: h.lat,
        lng: h.lng,
        count: h.kinds.violations || 0,
        reason: (h.kinds.violations || 0) + ' پرونده ساختمانی در شعاع نزدیک — بالاتر از میانگین',
        sampleTitles: h.sampleTitles
      };
    });

  // Visit suggestions: outliers + elevated building clusters + open high-priority from overview
  const visitSuggestions = [];
  outliers.slice(0, 8).forEach(function(o) {
    visitSuggestions.push({
      priority: 'spatial-outlier',
      title: o.title,
      kind: o.kind,
      id: o.id,
      lat: o.lat,
      lng: o.lng,
      reason: o.reason,
      mapsUrl: 'https://www.openstreetmap.org/?mlat=' + o.lat + '&mlon=' + o.lng + '#map=17/' + o.lat + '/' + o.lng
    });
  });
  elevatedBuildings.slice(0, 6).forEach(function(b) {
    visitSuggestions.push({
      priority: 'building-density',
      title: b.title,
      kind: 'violations',
      id: '',
      lat: b.lat,
      lng: b.lng,
      reason: b.reason,
      mapsUrl: 'https://www.openstreetmap.org/?mlat=' + b.lat + '&mlon=' + b.lng + '#map=16/' + b.lat + '/' + b.lng
    });
  });

  const alerts = []
    .concat(outliers.slice(0, 10).map(function(o) {
      return { type: 'outlier', title: o.title, reason: o.reason, lat: o.lat, lng: o.lng, kind: o.kind, id: o.id };
    }))
    .concat(elevatedBuildings.slice(0, 6).map(function(b) {
      return { type: 'building-hotspot', title: b.title, reason: b.reason, lat: b.lat, lng: b.lng, kind: 'violations', id: '' };
    }));

  return {
    totalPoints: points.length,
    center: center,
    meanDistanceKm: Math.round(meanKm * 100) / 100,
    stdDistanceKm: Math.round(stdKm * 100) / 100,
    outliers: outliers,
    hotspots: hotspots,
    elevatedBuildings: elevatedBuildings,
    alerts: alerts,
    visitSuggestions: visitSuggestions.slice(0, 15)
  };
}

/** RPC for dashboard */
function mazarSpatialIntelligence() {
  const ctx = (typeof ucContext_ === 'function') ? ucContext_() : (typeof mzRequireStaff_ === 'function' ? mzRequireStaff_() : null);
  return mzSpatialIntelligence_(ctx);
}

/**
 * Share selected coordinates / visit plan to WhatsApp group.
 */
function mazarShareVisitPlanToWhatsAppSpatial_(limit) {
  const spatial = mzSpatialIntelligence_();
  const items = (spatial.visitSuggestions || []).slice(0, limit || 8);
  if (!items.length) {
    return mazarNotifyWhatsApp('🗺️ فعلاً پیشنهاد بازدید مکانی جدیدی وجود ندارد.');
  }
  const lines = ['🗺️ برنامه بازدید پیشنهادی (هوش مکانی مزار)'];
  items.forEach(function(v, i) {
    lines.push((i + 1) + ') ' + (v.title || v.kind));
    lines.push('   ' + v.reason);
    lines.push('   📍 ' + v.lat + ', ' + v.lng);
    if (v.mapsUrl) lines.push('   ' + v.mapsUrl);
  });
  return mazarNotifyWhatsApp(lines.join('\n'));
}

/** Extend professional overview with spatial layer */
function mazarOverviewWithSpatial() {
  const overview = (typeof mzProfessionalOverview_ === 'function') ? mzProfessionalOverview_() : {};
  const spatial = mzSpatialIntelligence_();
  return Object.assign({}, overview, { spatial: spatial });
}


/** Admin helper: what to configure for WhatsApp channel/group notify */
function mazarWhatsAppSetupStatus() {
  mazarRequireAdmin_();
  const config = config_();
  const p = config.p || props_().getProperties();
  const setup = (typeof waSetup_ === 'function') ? waSetup_(config) : { configured: false };
  const groups = mzWaGroupNumbers_(config);
  return {
    cloudApiConfigured: !!(setup && setup.configured),
    enabled: String(p.MZ_WA_ENABLED || '').toLowerCase() === 'yes',
    phoneIdSet: !!String(p.MZ_WA_PHONE_ID || '').trim(),
    tokenSet: !!String(p.MZ_WA_TOKEN || '').trim(),
    template: p.MZ_WA_TEMPLATE || '',
    language: p.MZ_WA_LANGUAGE || '',
    groupNumbers: groups,
    groupCount: groups.length,
    steps: [
      '1) Meta Business: ایجاد اپ، افزودن WhatsApp، دریافت Token و Phone Number ID',
      '2) Script properties: MZ_WA_TOKEN, MZ_WA_PHONE_ID, MZ_WA_API_VERSION (مثال v19.0), MZ_WA_TEMPLATE, MZ_WA_LANGUAGE',
      '3) MZ_WA_GROUP_NUMBERS = شماره موبایل اعضا با +93... جداشده با ویرگول (کانال/گروه از طریق ارسال به این شماره‌ها)',
      '4) MZ_WA_ENABLED = yes پس از تست موفق',
      '5) از داشبورد: ارسال خلاصه به واتساپ / اشتراک برنامه بازدید'
    ],
    note: 'Cloud API به چت گروهی مستقیم وصل نمی‌شود؛ شماره‌های اعضا یا ربات پل را در MZ_WA_GROUP_NUMBERS بگذارید.'
  };
}
