// A small card to print (A6) for a mosque board, a classroom or an office: the seed, its source,
// and a QR code of its link. The QR library is loaded from cdnjs only when a card is made, pinned
// by its integrity hash; without it the card prints with the link written out instead.
const QR_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
const QR_SRI = 'sha512-ZDSPMa/JM1D+7kdg2x3BsruQ6T/JpJo3jWDWkCZsP+5yVyp1KfESqLI+7RqB5k24F7p2cV7i2YHh/890y6P6Sw==';
let lib = null;
const loadQr = () => lib ??= new Promise((resolve, reject) => {
  if (globalThis.qrcode) return resolve(globalThis.qrcode);
  const s = document.createElement('script');
  s.src = QR_SRC; s.integrity = QR_SRI; s.crossOrigin = 'anonymous';
  s.onload = () => (globalThis.qrcode ? resolve(globalThis.qrcode) : reject(new Error('no qr')));
  s.onerror = () => { lib = null; reject(new Error('qr not loaded')); };
  document.head.append(s);
});

/** SVG markup of a QR code for `url`, or '' when the library cannot be had. */
export async function qrSvg(url) {
  try {
    const qr = (await loadQr())(0, 'M'); qr.addData(url); qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  } catch { return ''; }
}

/** Print only `card` (a DOM node): it is copied into a print-only area for the print dialog. */
export function printCard(card) {
  const area = document.createElement('div');
  area.id = 'print-area'; area.append(card.cloneNode(true));
  document.body.append(area);
  const done = () => { area.remove(); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  setTimeout(() => { try { print(); } catch { done(); } }, 60);
}
