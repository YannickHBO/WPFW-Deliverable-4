import { both, say } from './language.js';

/**
 * A photo from a phone is often 3 to 5 MB and 4000 pixels wide: far more than the blog shows. Before it is sent, the
 * browser draws it at most MAX_SIDE pixels wide or high and saves it as a JPEG. That also turns PNG, WebP and (on an
 * iPhone) HEIC into a JPEG, and drops the metadata; the API removes that again anyway (PhotoRules.cs).
 * A screenshot (keepPng) that is a PNG stays a PNG: lossless, so the text in it stays sharp.
 */

const MAX_SIDE = 2000;
const QUALITY = 0.85;
// A PNG over the API's limit (PhotoRules.MaxBytes) is sent as a JPEG of high quality instead.
const MAX_BYTES = 4 * 1024 * 1024;
const PNG_FALLBACK_QUALITY = 0.95;

/** An Error with the message in both languages as text, for errorText (api/client.js). */
function unreadable(file) {
  const text = both(
    `"${file.name}" can't be read as an image. Choose a JPEG or PNG.`,
    `"${file.name}" kan niet als afbeelding worden gelezen. Kies een JPEG of PNG.`
  );
  return Object.assign(new Error(say(text)), { text });
}

const toBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * @param {File} file
 * @param {{keepPng?: boolean}} options keepPng: a PNG stays a PNG (for screenshots)
 * @returns {Promise<File>} the image as a JPEG (or PNG) of at most MAX_SIDE pixels
 */
export async function shrinkPhoto(file, { keepPng = false } = {}) {
  let bitmap;
  try {
    // Turned the way the camera says, so a photo taken upright stays upright once the metadata is gone.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw unreadable(file);
  }

  const png = keepPng && file.type === 'image/png';
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  if (!png) {
    context.fillStyle = '#ffffff'; // A JPEG has no transparency: transparent parts of a PNG become white, not black.
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let blob = png ? await toBlob(canvas, 'image/png') : await toBlob(canvas, 'image/jpeg', QUALITY);
  if (png && blob && blob.size > MAX_BYTES) {
    context.globalCompositeOperation = 'destination-over'; // White behind the image, as for any JPEG.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    blob = await toBlob(canvas, 'image/jpeg', PNG_FALLBACK_QUALITY);
  }
  if (!blob) throw unreadable(file);
  return blob.type === 'image/png'
    ? new File([blob], 'screenshot.png', { type: 'image/png' })
    : new File([blob], 'photo.jpg', { type: 'image/jpeg' });
}
