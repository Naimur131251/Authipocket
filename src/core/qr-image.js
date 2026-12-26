// QR image (PNG/JPG) theke link ber kora. Main process-ei hoy,
// tai secret screen-e ashe na.
const fs = require('node:fs');
const jsQR = require('jsqr');
const { PNG } = require('pngjs');
const jpeg = require('jpeg-js');

function decodeQrImage(filePath) {
  const buffer = fs.readFileSync(filePath);
  let width;
  let height;
  let data;
  if (buffer[0] === 0x89 && buffer[1] === 0x50) {
    const png = PNG.sync.read(buffer);
    ({ width, height, data } = png);
  } else if (buffer[0] === 0xff && buffer[1] === 0xd8) {
    const image = jpeg.decode(buffer, { useTArray: true });
    ({ width, height, data } = image);
  } else {
    throw new Error('Only PNG or JPG QR images are supported.');
  }
  const result = jsQR(new Uint8ClampedArray(data), width, height, {
    inversionAttempts: 'attemptBoth',
  });
  if (!result?.data) {
    throw new Error('No QR code found in this image. Use a clear, full screenshot.');
  }
  return result.data;
}

module.exports = { decodeQrImage };
