/**
 * A photo from a phone is often 3 to 5 MB and 4000 pixels wide: far more than the blog shows. Before it is sent, the
 * browser draws it at most MAX_SIDE pixels wide or high and saves it as a JPEG. That also turns PNG, WebP and (on an
 * iPhone) HEIC into a JPEG, and drops the metadata; the API removes that again anyway (PhotoRules.cs).
 */

const MAX_SIDE = 2000;
const QUALITY = 0.85;

/** @returns {Promise<File>} the photo as a JPEG of at most MAX_SIDE pixels */
export async function shrinkPhoto(file) {
  let bitmap;
  try {
    // Turned the way the camera says, so a photo taken upright stays upright once the metadata is gone.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`"${file.name}" can't be read as a photo. Choose a JPEG or PNG.`);
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff'; // A JPEG has no transparency: transparent parts of a PNG become white, not black.
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
  if (!blob) throw new Error(`"${file.name}" can't be read as a photo. Choose a JPEG or PNG.`);
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
}
