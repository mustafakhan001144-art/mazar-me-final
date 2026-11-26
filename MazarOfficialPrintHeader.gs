/**
 * Mazar M&E – Official print header lock, v1.
 * Presentation-only: no database, permissions, emails, or Drive writes.
 * Must be called by doGet for the browser-based print routes.
 * Uses the two official emblem assets already present in Code.js (BRAND_IMAGES_).
 */
function mzOfficialPrintWrapOutput_(output) {
  const html = output.getContent();
  if (html.indexOf('data-mz-official-print-lock="1"') !== -1) return output;
  output.setContent(MZCAL_injectWidget_(mzOfficialPrintInject_(html)));
  return output;
}

function mzOfficialPrintInject_(html) {
  if (typeof BRAND_IMAGES_ === 'undefined' || !BRAND_IMAGES_.EMIRATE || !BRAND_IMAGES_.MUNICIPALITY) {
    throw new Error('Official print header: existing municipal logos not found; no replacement permitted.');
  }
  function dataImage_(key) {
    const image = BRAND_IMAGES_[key];
    if (!image.mime || !image.data || !/^image\/(?:png|jpeg)$/.test(image.mime) ||
        !/^[A-Za-z0-9+/=]+$/.test(image.data)) {
      throw new Error('Official print header: valid embedded logo not found: ' + key);
    }
    return 'data:' + image.mime + ';base64,' + image.data;
  }
  // The screenshot defines this exact order: municipality LEFT, Emirate RIGHT.
  const municipal = dataImage_('MUNICIPALITY');
  const emirate = dataImage_('EMIRATE');
  const injected = String.raw`
<style data-mz-official-print-lock="1">
@media screen {
  #mz-official-print-head { display: none !important; }
}
@media print {
  #mz-official-print-head {
    display: flex !important;
    direction: ltr !important;
    box-sizing: border-box !important;
    width: 100% !important;
    min-height: 21mm !important;
    margin: 0 0 5mm 0 !important;
    padding: 2mm 3mm !important;
    align-items: center !important;
    justify-content: space-between !important;
    gap: 3mm !important;
    background: #0e3b4b !important;
    color: white !important;
    border-radius: 3mm !important;
    box-shadow: none !important;
    break-inside: avoid !important;
    page-break-inside: avoid !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  #mz-official-print-head .mz-official-logo {
    display: block !important;
    flex: 0 0 18mm !important;
    width: 18mm !important;
    height: 18mm !important;
    object-fit: contain !important;
    border-radius: 2.5mm !important;
    background: white !important;
    padding: 0.8mm !important;
    box-sizing: border-box !important;
  }
  #mz-official-print-head .mz-official-titles {
    flex: 1 1 auto !important;
    display: block !important;
    direction: rtl !important;
    text-align: center !important;
    min-width: 0 !important;
    line-height: 1.42 !important;
    font-family: Tahoma, "Segoe UI", Arial, sans-serif !important;
  }
  #mz-official-print-head .mz-official-titles strong {
    display: block !important;
    color: #fff !important;
    font-weight: 700 !important;
    font-size: 12pt !important;
  }
  #mz-official-print-head .mz-official-titles strong:first-child { font-size: 13pt !important; }
  #mz-official-print-head .mz-official-titles span {
    display: block !important;
    font-size: 10pt !important;
    font-weight: 700 !important;
    color: #d9f0f5 !important;
  }
  /* Hide only the redundant legacy title blocks, not the report contents. */
  .report-brand, .print-head { display: none !important; }
}
</style>
<template id="mz-official-print-template">
  <div id="mz-official-print-head" role="banner" dir="ltr">
    <img class="mz-official-logo" src="${municipal}" alt="نشان شاروالی مزارشریف">
    <div class="mz-official-titles" dir="rtl">
      <strong>امارت اسلامی افغانستان</strong>
      <strong>شاروالی شهر مزارشریف</strong>
      <span>آمریت نظارت و ارزیابی</span>
    </div>
    <img class="mz-official-logo" src="${emirate}" alt="نشان امارت اسلامی افغانستان">
  </div>
</template>
<script>
(function () {
  'use strict';
  var active = null;
  var selectors = [
    '#printRecord', '#printArea', '#print-area',
    '.printable', '.print-only', '.print-content',
    'main', 'body'
  ];
  function chooseTarget() {
    for (var i = 0; i < selectors.length; ++i) {
      var found = document.querySelectorAll(selectors[i]);
      for (var j = 0; j < found.length; ++j) {
        var el = found[j];
        if (el.id === 'mz-official-print-head' || el.closest('#mz-official-print-head')) continue;
        if (selectors[i] === '.printable' || selectors[i] === '.print-only' || selectors[i] === '.print-content') {
          if (!el.children.length) continue;
        } else if (selectors[i] !== 'main' && selectors[i] !== 'body' && !el.children.length) continue;
        return el;
      }
    }
    return document.body;
  }
  function beforePrint() {
    // The approved dossier includes its own inline image; avoid duplicate headers.
    if (document.querySelector('#printRecord .mz-exact-pdf-head-v4')) return;
    if (active) return;
    var t = document.getElementById('mz-official-print-template');
    if (!t || !t.content) return;
    active = t.content.firstElementChild.cloneNode(true);
    chooseTarget().insertBefore(active, chooseTarget().firstChild);
  }
  function afterPrint() {
    if (active && active.parentNode) active.parentNode.removeChild(active);
    active = null;
  }
  window.addEventListener('beforeprint', beforePrint);
  window.addEventListener('afterprint', afterPrint);
  // A CSS print-media change is used by some browsers instead of beforeprint.
  if (window.matchMedia) {
    var mq = window.matchMedia('print');
    if (mq.addEventListener) mq.addEventListener('change', function (ev) { ev.matches ? beforePrint() : afterPrint(); });
  }
}());
</script>
`;
  return /<\/body\s*>/i.test(html) ? html.replace(/<\/body\s*>/i, injected + '\n</body>') : html + injected;
}
