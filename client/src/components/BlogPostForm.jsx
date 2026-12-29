import { Link } from 'react-router-dom';
import useFormSubmit from '../hooks/useFormSubmit.js';
import FormField from './FormField.jsx';
import PhotoFields from './PhotoFields.jsx';
import { findImageErrors, readImages } from '../imageFields.js';
import { translate as t, useT } from '../language.js';

/** The form's text as the API expects it, with the photos (see imageFields.js). */
function readForm(form) {
  const text = (name) => form.elements[name].value.trim();
  return {
    title: text('title'),
    content: text('content'),
    titleNl: text('titleNl') || null,
    contentNl: text('contentNl') || null,
    publishedDate: text('publishedDate'),
    images: readImages(form)
  };
}

/** The same rules as the API, plus a check on the photo addresses. The API checks its own rules again. */
function findErrors({ title, content, publishedDate, images }) {
  const errors = findImageErrors(images, 'photo', 'post');
  if (!title) errors.title = t('Enter a title.', 'Vul een titel in.');
  if (!content) errors.content = t('Enter a text.', 'Vul een tekst in.');
  if (!publishedDate) errors.publishedDate = t('Choose a date and time.', 'Kies een datum en tijd.');
  return errors;
}

/** This moment as a date and time field expects it, in the visitor's own timezone: "2026-12-13T18:30". */
function now() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

/**
 * Form to add or change a blog post. The Dutch title and text are optional, each on its own: the site shows the English
 * one where there is no Dutch one. Every text field has its own language, so the browser checks the spelling in it.
 * @param post the post to change; leave out for a new one
 * @param onSave (post) => Promise: the page decides whether that is a POST or a PUT
 * @param cancelTo where the Cancel link goes
 */
export default function BlogPostForm({ post, onSave, cancelTo }) {
  const t = useT();
  const { errors, message, busy, submit, clearErrors } = useFormSubmit();

  function handleSubmit(event) {
    event.preventDefault();
    const values = readForm(event.currentTarget);
    submit(event.currentTarget, findErrors(values), () => onSave(values));
  }

  return (
    <form className="form" noValidate onSubmit={handleSubmit}>
      <FormField label={t('Title', 'Engelse titel')} name="title" lang="en" maxLength={150} defaultValue={post?.title}
        error={errors.title} />
      <FormField label={t('Text', 'Engelse tekst')} name="content" lang="en" multiline rows={10} defaultValue={post?.content}
        error={errors.content} />
      <FormField label={t('Dutch title (optional)', 'Nederlandse titel (optioneel)')} name="titleNl" lang="nl"
        maxLength={150} defaultValue={post?.titleNl ?? ''} error={errors.titleNl} />
      <FormField label={t('Dutch text (optional)', 'Nederlandse tekst (optioneel)')} name="contentNl" lang="nl"
        multiline rows={10} defaultValue={post?.contentNl ?? ''} error={errors.contentNl} />
      <FormField label={t('Date and time', 'Datum en tijd')} name="publishedDate" type="datetime-local"
        max="9999-12-31T23:59" hint={t('The newest post is at the top of the blog.', 'De nieuwste post staat bovenaan de blog.')}
        defaultValue={post?.publishedDate ?? now()} error={errors.publishedDate} />
      <PhotoFields images={post?.images} errors={errors} onRemove={clearErrors} upload />

      <p className="form-message is-error" role="alert">{message}</p>
      <div className="actions">
        <button className="button" type="submit" disabled={busy}>
          {busy ? t('Saving...', 'Opslaan...') : t('Save post', 'Post opslaan')}
        </button>
        <Link to={cancelTo} className="text-link">{t('Cancel', 'Annuleren')}</Link>
      </div>
    </form>
  );
}
