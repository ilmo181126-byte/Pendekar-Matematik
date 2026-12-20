// QR code for a room link, drawn dark on white. Uses the vendored qrcode-generator (MIT), loaded only
// when a big-screen lobby needs it. Returns a PNG data URL (cached), shown with image-rendering: pixelated.
const cache = new Map();

export async function qrDataUrl(text) {
  if (cache.has(text)) return cache.get(text);
  const { default: qrcode } = await import('../../vendor/qrcode/qrcode.js');
  const qr = qrcode(0, 'M'); // smallest version that fits, medium error correction
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount(), quiet = 3, cell = 8;
  const size = (n + quiet * 2) * cell;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#000000';
  for (let r = 0; r < n; r++) {
    for (let k = 0; k < n; k++) if (qr.isDark(r, k)) g.fillRect((k + quiet) * cell, (r + quiet) * cell, cell, cell);
  }
  const url = c.toDataURL('image/png');
  cache.set(text, url);
  return url;
}
