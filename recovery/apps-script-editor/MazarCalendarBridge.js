/**
 * Mazar M&E — Universal 3-Calendar UI activation (v2, additive).
 * Called by the EXISTING official print-header output wrapper.
 * No database, user, notification, trigger or Drive mutations.
 * Does not replace old Code.js date functions or the existing calendar widget.
 */
function MZCAL_injectWidget_(html) {
  const source = String(html);
  if (source.indexOf('data-mzcal-universal="2"') !== -1) return source;
  if (typeof HtmlService === 'undefined') throw new Error('HtmlService is unavailable.');
  const widget = HtmlService.createHtmlOutputFromFile('MazarUniversalCalendarWidget').getContent();
  const guard = HtmlService.createHtmlOutputFromFile('MazarCalendarSaveValidation').getContent();
  if (widget.indexOf('window.MZCAL_WIDGET_INSTALLED') < 0 ||
      widget.indexOf('MutationObserver') < 0 ||
      widget.indexOf('MZCAL.toISO') < 0) {
    throw new Error('Existing universal date widget is missing or changed; unable to activate safely.');
  }
  const payload = '\n<!-- data-mzcal-universal="2" -->\n' + widget + '\n' + guard + '\n';
  return /<\/body\s*>/i.test(source)
    ? source.replace(/<\/body\s*>/i, payload + '</body>')
    : source + payload;
}
