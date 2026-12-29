import { both, getLanguage } from './language.js';

/**
 * The images of a form with PhotoFields: blog photos and project screenshots. The API replaces all images by the ones
 * it receives, so a form always sends them, also when there are none.
 */

/** What an image is called, one and more, per language. */
const nouns = {
  photo: { en: ['photo', 'photos'], nl: ['foto', "foto's"] },
  screenshot: { en: ['screenshot', 'screenshots'], nl: ['screenshot', 'screenshots'] }
};

/** What the images belong to, with the Dutch article. */
const containers = { post: ['post', 'de post'], project: ['project', 'het project'] };

/** "photo" as [one, more, One, More] in the language of the page. */
export function imageNoun(noun) {
  const [one, more] = nouns[noun][getLanguage()];
  const capital = (word) => word[0].toUpperCase() + word.slice(1);
  return [one, more, capital(one), capital(more)];
}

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
 * @returns {Object<string, {en: string, nl: string}>} the messages per input name, in both languages (both)
 */
export function findImageErrors(images, noun, container) {
  const errors = {};
  // Both languages: the messages follow a language switch (both in language.js).
  const [one] = nouns[noun].en;
  const [een] = nouns[noun].nl;
  const [inEnglish, inDutch] = containers[container];
  images.forEach(({ url, alt }, index) => {
    const name = `images[${index}]`;
    if (!url) {
      errors[`${name}.url`] = both(`Enter an address, or remove this ${one}.`, `Vul een adres in, of verwijder deze ${een}.`);
    } else if (!isAllowedAddress(url)) {
      errors[`${name}.url`] = both(
        'Enter an address without spaces that starts with / or https://.',
        'Vul een adres zonder spaties in dat begint met / of https://.'
      );
    } else if (images.findIndex((image) => image.url === url) < index) {
      errors[`${name}.url`] = both(`This ${one} is already in the ${inEnglish}.`, `Deze ${een} staat al in ${inDutch}.`);
    }
    if (!alt) errors[`${name}.alt`] = both(`Describe what is in the ${one}.`, `Beschrijf wat er op de ${een} staat.`);
    if (images[index].isAfter && (index === 0 || images[index - 1].isAfter)) {
      errors[`${name}.isAfter`] = both(
        `An after ${one} needs a before ${one} right above it.`,
        `Een na-${een} heeft een voor-${een} direct erboven nodig.`
      );
    }
  });
  return errors;
}
