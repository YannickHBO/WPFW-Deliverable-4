import { useRef, useState } from 'react';
import FormField from './FormField.jsx';

const MAX_PHOTOS = 10; // The same limit as the API.

/**
 * The photos of a blog post: an address and a description per photo, with buttons to add and remove one. The names
 * of the inputs, such as "images[0].url", match the names in the API's error messages.
 * @param images the photos the post already has
 * @param errors the messages per input name
 * @param onRemove called when a photo is removed: the ones after it get another number, so old messages are wrong
 */
export default function PhotoFields({ images = [], errors, onRemove }) {
  const legendRef = useRef(null);
  const nextKey = useRef(images.length);
  // Every row has its own key, so the text in the other rows stays in place when one is removed.
  const [rows, setRows] = useState(() => images.map((image, index) => ({ ...image, key: index })));

  function addRow() {
    setRows([...rows, { key: nextKey.current++, url: '', alt: '', isNew: true }]);
  }

  function removeRow(key) {
    setRows(rows.filter((row) => row.key !== key));
    onRemove();
    legendRef.current.focus(); // The button that had the focus is gone.
  }

  return (
    <fieldset className="photo-fields">
      <legend ref={legendRef} tabIndex={-1}>Photos (optional)</legend>
      <p className="form-hint">
        At most {MAX_PHOTOS}, shown in this order. Use an address on this site, such as /images/blog/photo.jpg, or a
        full address that starts with https://.
      </p>

      {rows.map((row, index) => (
        <div className="photo-fields__row" key={row.key}>
          <FormField label={`Photo ${index + 1}: address`} name={`images[${index}].url`} maxLength={300}
            defaultValue={row.url} error={errors[`images[${index}].url`]} autoFocus={row.isNew} />
          <FormField label={`Photo ${index + 1}: what is in the photo`} name={`images[${index}].alt`} maxLength={300}
            hint="For visitors who can't see the photo."
            defaultValue={row.alt} error={errors[`images[${index}].alt`]} />
          <button type="button" className="button button--secondary" onClick={() => removeRow(row.key)}>
            Remove photo {index + 1}
          </button>
        </div>
      ))}

      {rows.length < MAX_PHOTOS && (
        <button type="button" className="button button--secondary" onClick={addRow}>Add photo</button>
      )}
    </fieldset>
  );
}
