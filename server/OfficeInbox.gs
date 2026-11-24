/**
 * Optional. Add this file only if the Apps Script project does not already have doPost.
 * If saving says doPost already exists, delete this file and call mazarReceiveWhatsAppPost_ from the existing doPost.
 */
function doPost(e) {
  return mazarReceiveWhatsAppPost_(e);
}
