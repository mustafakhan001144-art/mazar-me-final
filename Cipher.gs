var MZCIPHER = (function () {
  var S = [
    99,124,119,123,242,107,111,197,48,1,103,43,254,215,171,118,202,130,201,125,250,89,71,240,173,212,162,175,156,164,114,192,183,253,147,38,54,63,247,204,52,165,229,241,113,216,49,21,4,199,35,195,24,150,5,154,7,18,128,226,235,39,178,117,9,131,44,26,27,110,90,160,82,59,214,179,41,227,47,132,83,209,0,237,32,252,177,91,106,203,190,57,74,76,88,207,208,239,170,251,67,77,51,133,69,249,2,127,80,60,159,168,81,163,64,143,146,157,56,245,188,182,218,33,16,255,243,210,205,12,19,236,95,151,68,23,196,167,126,61,100,93,25,115,96,129,79,220,34,42,144,136,70,238,184,20,222,94,11,219,224,50,58,10,73,6,36,92,194,211,172,98,145,149,228,121,231,200,55,109,141,213,78,169,108,86,244,234,101,122,174,8,186,120,37,46,28,166,180,198,232,221,116,31,75,189,139,138,112,62,181,102,72,3,246,14,97,53,87,185,134,193,29,158,225,248,152,17,105,217,142,148,155,30,135,233,206,85,40,223,140,161,137,13,191,230,66,104,65,153,45,15,176,84,187,22
  ];
  var Si = [
    82,9,106,213,48,54,165,56,191,64,163,158,129,243,215,251,124,227,57,130,155,47,255,135,52,142,67,68,196,222,233,203,84,123,148,50,166,194,35,61,238,76,149,11,66,250,195,78,8,46,161,102,40,217,36,178,118,91,162,73,109,139,209,37,114,248,246,100,134,104,152,22,212,164,92,204,93,101,182,146,108,112,72,80,253,237,185,218,94,21,70,87,167,141,157,132,144,216,171,0,140,188,211,10,247,228,88,5,184,179,69,6,208,44,30,143,202,63,15,2,193,175,189,3,1,19,138,107,58,145,17,65,79,103,220,234,151,242,207,206,240,180,230,115,150,172,116,34,231,173,53,133,226,249,55,232,28,117,223,110,71,241,26,113,29,41,197,137,111,183,98,14,170,24,190,27,252,86,62,75,198,210,121,32,154,219,192,254,120,205,90,244,31,221,168,51,136,7,199,49,177,18,16,89,39,128,236,95,96,81,127,169,25,181,74,13,45,229,122,159,147,201,156,239,160,224,59,77,174,42,245,176,200,235,187,60,131,83,153,97,23,43,4,126,186,119,214,38,225,105,20,99,85,33,12,125
  ];
  var R = [1,2,4,8,16,32,64,128,27,54];
  function xt(a) { return ((a << 1) ^ ((a >>> 7) * 283)) & 255; }
  function mul(a, b) {
    var p = 0;
    for (var i = 0; i < 8; i++) {
      if (b & 1) p ^= a;
      var hi = a & 128;
      a = (a << 1) & 255;
      if (hi) a ^= 27;
      b >>>= 1;
    }
    return p;
  }
  function expand(key) {
    var w = key.slice();
    var r = 0;
    while (w.length < 240) {
      var t = w.slice(w.length - 4);
      if (w.length % 32 === 0) {
        t = [S[t[1]] ^ R[r++], S[t[2]], S[t[3]], S[t[0]]];
      } else if (w.length % 32 === 16) {
        t = [S[t[0]], S[t[1]], S[t[2]], S[t[3]]];
      }
      for (var i = 0; i < 4; i++) w.push(w[w.length - 32] ^ t[i]);
    }
    return w;
  }
  function add(s, w, o) { for (var i = 0; i < 16; i++) s[i] ^= w[o + i]; }
  function sub(s, box) { for (var i = 0; i < 16; i++) s[i] = box[s[i]]; }
  function shift(s) {
    var t = s.slice();
    s[1] = t[5]; s[5] = t[9]; s[9] = t[13]; s[13] = t[1];
    s[2] = t[10]; s[6] = t[14]; s[10] = t[2]; s[14] = t[6];
    s[3] = t[15]; s[7] = t[3]; s[11] = t[7]; s[15] = t[11];
  }
  function invShift(s) {
    var t = s.slice();
    s[1] = t[13]; s[5] = t[1]; s[9] = t[5]; s[13] = t[9];
    s[2] = t[10]; s[6] = t[14]; s[10] = t[2]; s[14] = t[6];
    s[3] = t[7]; s[7] = t[11]; s[11] = t[15]; s[15] = t[3];
  }
  function mix(s) {
    for (var c = 0; c < 4; c++) {
      var i = c * 4;
      var a = s[i], b = s[i + 1], d = s[i + 2], e = s[i + 3];
      s[i] = mul(a, 2) ^ mul(b, 3) ^ d ^ e;
      s[i + 1] = a ^ mul(b, 2) ^ mul(d, 3) ^ e;
      s[i + 2] = a ^ b ^ mul(d, 2) ^ mul(e, 3);
      s[i + 3] = mul(a, 3) ^ b ^ d ^ mul(e, 2);
    }
  }
  function invMix(s) {
    for (var c = 0; c < 4; c++) {
      var i = c * 4;
      var a = s[i], b = s[i + 1], d = s[i + 2], e = s[i + 3];
      s[i] = mul(a, 14) ^ mul(b, 11) ^ mul(d, 13) ^ mul(e, 9);
      s[i + 1] = mul(a, 9) ^ mul(b, 14) ^ mul(d, 11) ^ mul(e, 13);
      s[i + 2] = mul(a, 13) ^ mul(b, 9) ^ mul(d, 14) ^ mul(e, 11);
      s[i + 3] = mul(a, 11) ^ mul(b, 13) ^ mul(d, 9) ^ mul(e, 14);
    }
  }
  function encryptBlock(block, w) {
    var s = block.slice();
    add(s, w, 0);
    for (var r = 1; r < 14; r++) { sub(s, S); shift(s); mix(s); add(s, w, r * 16); }
    sub(s, S); shift(s); add(s, w, 224);
    return s;
  }
  function decryptBlock(block, w) {
    var s = block.slice();
    add(s, w, 224);
    invShift(s); sub(s, Si);
    for (var r = 13; r > 0; r--) { add(s, w, r * 16); invMix(s); invShift(s); sub(s, Si); }
    add(s, w, 0);
    return s;
  }
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  function sha256(bytes) {
    var k = [1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298];
    var h = [1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225];
    var m = bytes.slice();
    var bit = bytes.length * 8;
    m.push(128);
    while ((m.length % 64) !== 56) m.push(0);
    for (var i = 7; i >= 0; i--) m.push((bit / Math.pow(2, i * 8)) & 255);
    for (var o = 0; o < m.length; o += 64) {
      var w = [];
      for (var t = 0; t < 16; t++) w[t] = (m[o + t * 4] << 24) | (m[o + t * 4 + 1] << 16) | (m[o + t * 4 + 2] << 8) | m[o + t * 4 + 3];
      for (var t2 = 16; t2 < 64; t2++) {
        var s0 = rotr(w[t2 - 15], 7) ^ rotr(w[t2 - 15], 18) ^ (w[t2 - 15] >>> 3);
        var s1 = rotr(w[t2 - 2], 17) ^ rotr(w[t2 - 2], 19) ^ (w[t2 - 2] >>> 10);
        w[t2] = (w[t2 - 16] + s0 + w[t2 - 7] + s1) | 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (var t3 = 0; t3 < 64; t3++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (hh + S1 + ch + k[t3] + w[t3]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var mj = (a & b) ^ (a & c) ^ (b & c);
        var t2b = (S0 + mj) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2b) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    var out = [];
    h.forEach(function (n) { out.push((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255); });
    return out;
  }
  function hmac(key, msg) {
    var k = key.slice();
    if (k.length > 64) k = sha256(k);
    while (k.length < 64) k.push(0);
    var ip = k.map(function (b) { return b ^ 54; });
    var op = k.map(function (b) { return b ^ 92; });
    return sha256(op.concat(sha256(ip.concat(msg))));
  }
  function b64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    return Utilities.base64Encode(s);
  }
  function unb64(text) {
    if (typeof Buffer !== 'undefined') return Array.from(Buffer.from(text, 'base64'));
    var raw = Utilities.base64Decode(text);
    return Array.from(raw).map(function (n) { return n & 255; });
  }
  function utf8(text) {
    var s = unescape(encodeURIComponent(text));
    var out = [];
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }
  function utf8out(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(s));
  }
  function xor(a, b) { var o = []; for (var i = 0; i < a.length; i++) o.push(a[i] ^ b[i]); return o; }
  function seal(plain, key, iv) {
    if (!key || key.length < 64) throw new Error('کلید رمز ناقص است.');
    if (!iv || iv.length !== 16) throw new Error('بردار اولیه لازم است.');
    var encKey = key.slice(0, 32);
    var macKey = key.slice(32, 64);
    var data = utf8(String(plain));
    var pad = 16 - (data.length % 16);
    for (var p = 0; p < pad; p++) data.push(pad);
    var w = expand(encKey);
    var ct = [];
    var prev = iv.slice();
    for (var o = 0; o < data.length; o += 16) {
      var block = encryptBlock(xor(data.slice(o, o + 16), prev), w);
      ct = ct.concat(block);
      prev = block;
    }
    var mac = hmac(macKey, iv.concat(ct));
    return 'v1.' + b64(iv) + '.' + b64(ct) + '.' + b64(mac);
  }
  function open(token, key) {
    var parts = String(token || '').split('.');
    if (parts.length !== 4 || parts[0] !== 'v1') throw new Error('بسته رمز ناشناخته است.');
    var iv = unb64(parts[1]);
    var ct = unb64(parts[2]);
    var mac = unb64(parts[3]);
    var expect = hmac(key.slice(32, 64), iv.concat(ct));
    if (expect.length !== mac.length) throw new Error('مهر رمز نادرست است.');
    var diff = 0;
    for (var i = 0; i < mac.length; i++) diff |= expect[i] ^ mac[i];
    if (diff) throw new Error('مهر رمز نادرست است.');
    var w = expand(key.slice(0, 32));
    var prev = iv.slice();
    var plain = [];
    for (var o = 0; o < ct.length; o += 16) {
      var block = ct.slice(o, o + 16);
      plain = plain.concat(xor(decryptBlock(block, w), prev));
      prev = block;
    }
    var pad = plain[plain.length - 1];
    if (pad < 1 || pad > 16) throw new Error('پیام رمز باز نشد.');
    plain = plain.slice(0, plain.length - pad);
    return utf8out(plain);
  }
  return {seal: seal, open: open, sha256: sha256};
})();
if (typeof module !== 'undefined') module.exports = MZCIPHER;
