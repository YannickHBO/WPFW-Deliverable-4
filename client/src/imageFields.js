/**
 * The images of a form with PhotoFields: blog photos and project screenshots. The API replaces all images by the ones
 * it receives, so a form always sends them, also when there are none.
 */

/** An address on this site ("/...") or a full https address. "//" or "/\" at the start would be another site. */
export const isAllowedAddress = (url) => /^(\/|https:\/\/)[^\s/\\]\S*$/.test(url);

/**
 * Reads the inputs "images[0].url", "images[0].alt", "images[1].url" and so on, in the order of the form. A project's
 * screenshots after the first also have "images[1].isAfter": the after version of the one above (BeforeAfter.jsx).
 */
export function readImages(form) {
  const images = [];
  while (form.elements[`images[${images.length}].url`]) {
    const name = `images[${images.length}]`;
    const image = { url: form.elements[`${name}.url`].value.trim(), alt: form.elements[`${name}.alt`].value.trim() };
    const isAfter = form.elements[`${name}.isAfter`];
    if (isAfter) image.isAfter = isAfter.checked;
    images.push(image);
  }
  return images;
}

/**
 * The same rules as the API: an address on this site or a full https address, each image only once and always a
 * description. "//" or "/\" at the start is refused, because the browser would read that as another site.
 * @param noun what an image is called in the messages, such as "photo"
 * @param container what the images belong to, such as "post"
 * @returns {Object<string, string>} the messages per input name
 */
export function findImageErrors(images, noun, container) {
  const errors = {};
  images.forEach(({ url, alt }, index) => {
    const name = `images[${index}]`;
    if (!url) {
      errors[`${name}.url`] = `Enter an address, or remove this ${noun}.`;
    } else if (!isAllowedAddress(url)) {
      errors[`${name}.url`] = 'Enter an address without spaces that starts with / or https://.';
    } else if (images.findIndex((image) => image.url === url) < index) {
      errors[`${name}.url`] = `This ${noun} is already in the ${container}.`;
    }
    if (!alt) errors[`${name}.alt`] = `Describe what is in the ${noun}.`;
    if (images[index].isAfter && (index === 0 || images[index - 1].isAfter)) {
      errors[`${name}.isAfter`] = `An after ${noun} needs a before ${noun} right above it.`;
    }
  });
  return errors;
}
