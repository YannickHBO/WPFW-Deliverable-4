import { Link } from 'react-router-dom';
import useFormSubmit from '../hooks/useFormSubmit.js';
import FormField from './FormField.jsx';
import PhotoFields from './PhotoFields.jsx';
import { findImageErrors, readImages } from '../imageFields.js';

/** The form's text as the API expects it, with the photos (see imageFields.js). */
function readForm(form) {
  const text = (name) => form.elements[name].value.trim();
  return {
    title: text('title'),
    content: text('content'),
    publishedDate: text('publishedDate'),
    images: readImages(form)
  };
}

/** The same rules as the API, plus a check on the photo addresses. The API checks its own rules again. */
function findErrors({ title, content, publishedDate, images }) {
  const errors = findImageErrors(images, 'photo', 'post');
  if (!title) errors.title = 'Enter a title.';
  if (!content) errors.content = 'Enter a text.';
  if (!publishedDate) errors.publishedDate = 'Choose a date and time.';
  return errors;
}

/** This moment as a date and time field expects it, in the visitor's own timezone: "2026-12-13T18:30". */
function now() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

/**
 * Form to add or change a blog post.
 * @param post the post to change; leave out for a new one
 * @param onSave (post) => Promise: the page decides whether that is a POST or a PUT
 * @param cancelTo where the Cancel link goes
 */
export default function BlogPostForm({ post, onSave, cancelTo }) {
  const { errors, message, busy, submit, clearErrors } = useFormSubmit();

  function handleSubmit(event) {
    event.preventDefault();
    const values = readForm(event.currentTarget);
    submit(event.currentTarget, findErrors(values), () => onSave(values));
  }

  return (
    <form className="form" noValidate onSubmit={handleSubmit}>
      <FormField label="Title" name="title" maxLength={150} defaultValue={post?.title} error={errors.title} />
      <FormField label="Text" name="content" multiline rows={10} defaultValue={post?.content} error={errors.content} />
      <FormField label="Date and time" name="publishedDate" type="datetime-local" max="9999-12-31T23:59"
        hint="The newest post is at the top of the blog."
        defaultValue={post?.publishedDate ?? now()} error={errors.publishedDate} />
      <PhotoFields images={post?.images} errors={errors} onRemove={clearErrors} upload />

      <p className="form-message is-error" role="alert">{message}</p>
      <div className="actions">
        <button className="button" type="submit" disabled={busy}>
          {busy ? 'Saving...' : 'Save post'}
        </button>
        <Link to={cancelTo} className="text-link">Cancel</Link>
      </div>
    </form>
  );
}
