import { useRef, useState } from 'react';
import { errorText } from '../api/client.js';
import { isUploadedPhoto, uploadPhoto } from '../api/photos.js';
import { shrinkPhoto } from '../photoUpload.js';
import FormField from './FormField.jsx';
import { imageNoun } from '../imageFields.js';
import { both, say, useT } from '../language.js';

const MAX_PHOTOS = 10; // The same limit as the API.

/**
 * The photos of a blog post or the screenshots of a project: an address and a description per image, with buttons to
 * add and remove one. The names of the inputs, such as "images[0].url", match the names in the API's error messages.
 * imageFields.js reads and checks them.
 * With upload, photos can also come from the device (a phone's camera roll): the API stores them and gives an
 * address. Such a row shows the photo instead of its address, which says nothing to the person writing.
 * @param images the images it already has
 * @param errors the messages per input name
 * @param onRemove called when an image is removed: the ones after it get another number, so old messages are wrong
 * @param noun what an image is called, such as "photo" or "screenshot"
 * @param example an address to show as an example
 * @param upload whether photos can be uploaded
 * @param keepPng whether an uploaded PNG stays a PNG (screenshots: sharp text) instead of becoming a JPEG
 * @param pairs whether an image can be the after version of the one above it (a before/after slider, BeforeAfter.jsx)
 */
export default function PhotoFields({
  images = [],
  errors,
  onRemove,
  noun = 'photo',
  example = '/images/blog/photo.jpg',
  upload = false,
  keepPng = false,
  pairs = false
}) {
  const t = useT();
  const [one, more, One, More] = imageNoun(noun);
  const legendRef = useRef(null);
  const fileRef = useRef(null);
  const nextKey = useRef(images.length);
  // Every row has its own key, so the text in the other rows stays in place when one is removed.
  const [rows, setRows] = useState(() => images.map((image, index) => ({ ...image, key: index })));
  const [progress, setProgress] = useState('');
  const [uploadError, setUploadError] = useState('');

  function addRow() {
    setRows([...rows, { key: nextKey.current++, url: '', alt: '', isNew: true }]);
  }

  function removeRow(key) {
    setRows(rows.filter((row) => row.key !== key));
    onRemove();
    legendRef.current.focus(); // The button that had the focus is gone.
  }

  /** One after the other, so each photo gets its row as soon as it is stored. */
  async function uploadFiles(event) {
    const files = [...event.target.files].slice(0, MAX_PHOTOS - rows.length);
    event.target.value = ''; // Choosing the same photo again must also work.
    if (!files.length) return;

    setUploadError('');
    const first = rows.length;
    let stored = 0;
    for (const [index, file] of files.entries()) {
      setProgress(both(`Uploading ${index + 1} of ${files.length}...`, `Uploaden: ${index + 1} van ${files.length}...`));
      try {
        const { url } = await uploadPhoto(await shrinkPhoto(file, { keepPng }));
        setRows((current) => [...current, { key: nextKey.current++, url, alt: '' }]);
        stored++;
      } catch (error) {
        setUploadError(errorText(error));
        break;
      }
    }
    setProgress('');
    // Next: say what is in it. Focus to the first new description, once React has shown it.
    if (stored) setTimeout(() => document.getElementById(`field-images[${first}].alt`)?.focus());
  }

  return (
    <fieldset className="photo-fields">
      <legend ref={legendRef} tabIndex={-1}>{More} {t('(optional)', '(optioneel)')}</legend>
      <p className="form-hint">
        {t(
          `At most ${MAX_PHOTOS}, shown in this order. ${upload ? `Upload a ${one}, or use` : 'Use'} an address on this site, such as ${example}, or a full address that starts with https://.`,
          `Hoogstens ${MAX_PHOTOS}, in deze volgorde getoond. ${upload ? `Upload een ${one}, of gebruik` : 'Gebruik'} een adres op deze site, zoals ${example}, of een volledig adres dat begint met https://.`
        )}
      </p>

      {rows.map((row, index) => (
        <div className="photo-fields__row" key={row.key}>
          {upload && isUploadedPhoto(row.url) ? (
            <>
              <input type="hidden" name={`images[${index}].url`} defaultValue={row.url} />
              <img className="photo-fields__preview" src={row.url} alt={`${One} ${index + 1}`} />
            </>
          ) : (
            <FormField label={t(`${One} ${index + 1}: address`, `${One} ${index + 1}: adres`)} name={`images[${index}].url`} maxLength={300}
              defaultValue={row.url} error={errors[`images[${index}].url`]} autoFocus={row.isNew} />
          )}
          {/* In English, also on the Dutch site: the galleries mark the descriptions as English (lang). */}
          <FormField label={t(`${One} ${index + 1}: what is in the ${one}`, `${One} ${index + 1}: wat staat er op de ${one}`)}
            name={`images[${index}].alt`} lang="en" maxLength={300}
            hint={t(`In English, for visitors who can't see the ${one}.`, `In het Engels, voor bezoekers die de ${one} niet kunnen zien.`)}
            defaultValue={row.alt} error={errors[`images[${index}].alt`]} />
          {pairs && index > 0 && (
            <AfterCheck index={index} noun={noun} row={row} error={errors[`images[${index}].isAfter`]} />
          )}
          <button type="button" className="button button--secondary" onClick={() => removeRow(row.key)}>
            {t(`Remove ${one} ${index + 1}`, `${One} ${index + 1} verwijderen`)}
          </button>
        </div>
      ))}

      {rows.length < MAX_PHOTOS && (
        <div className="photo-fields__add">
          {upload && (
            <>
              <input ref={fileRef} className="is-visually-hidden" type="file" accept="image/*" multiple tabIndex={-1}
                aria-hidden="true" onChange={uploadFiles} />
              <button type="button" className="button" disabled={Boolean(progress)}
                onClick={() => fileRef.current.click()}>
                {say(progress) || t(`Upload ${more}`, `${More} uploaden`)}
              </button>
            </>
          )}
          <button type="button" className="button button--secondary" onClick={addRow}>
            {upload ? t('Add by address', 'Toevoegen via adres') : t(`Add ${one}`, `${One} toevoegen`)}
          </button>
        </div>
      )}
      {upload && <p className="form-error" role="alert" hidden={!uploadError}>{say(uploadError)}</p>}
    </fieldset>
  );
}

/** Ticked: this image and the one above it are one before/after slider. */
function AfterCheck({ index, noun, row, error }) {
  const t = useT();
  const [one] = imageNoun(noun);
  const id = `field-images[${index}].isAfter`;
  return (
    <div>
      <div className="form-check">
        <input id={id} name={`images[${index}].isAfter`} type="checkbox" defaultChecked={row.isAfter}
          aria-invalid={Boolean(error)} aria-describedby={`${id}-error`} />
        <label htmlFor={id}>
          {t('After', 'Na')}
          <span className="is-visually-hidden">{t(` version of ${one} ${index}`, `-versie van ${one} ${index}`)}</span>
        </label>
      </div>
      <p className="form-error" id={`${id}-error`} hidden={!error}>{error}</p>
    </div>
  );
}
