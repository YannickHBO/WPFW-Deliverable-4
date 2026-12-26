import { Link } from 'react-router-dom';
import useFormSubmit from '../hooks/useFormSubmit.js';
import FormField from './FormField.jsx';
import PhotoFields from './PhotoFields.jsx';
import { findImageErrors, isAllowedAddress, readImages } from '../imageFields.js';

/**
 * The form's text as the API expects it, with the screenshots (see imageFields.js). An empty GitHub or Try it link is
 * null: an empty text is not a valid address.
 */
function readForm(form) {
  const text = (name) => form.elements[name].value.trim();
  return {
    title: text('title'),
    category: text('category'),
    description: text('description'),
    date: text('date'),
    inProgress: form.elements.inProgress.checked,
    gitHubUrl: text('gitHubUrl') || null,
    tryItUrl: text('tryItUrl') || null,
    tags: text('tags').split(',').map((tag) => tag.trim()).filter(Boolean),
    images: readImages(form)
  };
}

/** The same rules as the API, so most mistakes show up without a request. The API checks them again. */
function findErrors(project) {
  const { title, category, description, date, gitHubUrl, tryItUrl, tags, images } = project;
  const errors = findImageErrors(images, 'screenshot', 'project');
  if (!title) errors.title = 'Enter a title.';
  if (!category) errors.category = 'Enter a category.';
  if (!description) errors.description = 'Enter a description.';
  if (!date) errors.date = 'Choose a date.';
  if (gitHubUrl && !/^https?:\/\/\S+$/.test(gitHubUrl)) {
    errors.gitHubUrl = 'Enter a full address that starts with https://, or leave this empty.';
  }
  if (tryItUrl && !isAllowedAddress(tryItUrl)) {
    errors.tryItUrl = 'Enter an address without spaces that starts with / or https://, or leave this empty.';
  }
  if (tags.length > 3) errors.tags = 'Use at most 3 tags.';
  else if (tags.some((tag) => tag.length > 30)) errors.tags = 'A tag can have at most 30 characters.';
  else if (new Set(tags.map((tag) => tag.toLowerCase())).size < tags.length) errors.tags = 'Use each tag only once.';
  return errors;
}

/**
 * Form to add or change a project.
 * @param project the project to change; leave out for a new one
 * @param onSave (project) => Promise: the page decides whether that is a POST or a PUT
 * @param cancelTo where the Cancel link goes
 */
export default function ProjectForm({ project, onSave, cancelTo }) {
  const { errors, message, busy, submit, clearErrors } = useFormSubmit();

  function handleSubmit(event) {
    event.preventDefault();
    const values = readForm(event.currentTarget);
    submit(event.currentTarget, findErrors(values), () => onSave(values));
  }

  return (
    <form className="form" noValidate onSubmit={handleSubmit}>
      <FormField label="Title" name="title" maxLength={100} defaultValue={project?.title} error={errors.title} />
      <FormField label="Category" name="category" maxLength={50} hint="For example: Web development"
        defaultValue={project?.category} error={errors.category} />
      <FormField label="Description" name="description" multiline rows={8} maxLength={2000}
        defaultValue={project?.description} error={errors.description} />
      <FormField label="Date" name="date" type="date" max="9999-12-31" hint="The site shows the month and year."
        defaultValue={project?.date} error={errors.date} />
      <div className="form-check">
        <input id="field-inProgress" name="inProgress" type="checkbox" defaultChecked={project?.inProgress} />
        <label htmlFor="field-inProgress">I am still working on this project</label>
      </div>
      <FormField label="GitHub link (optional)" name="gitHubUrl" type="url" maxLength={300}
        hint="With a link, the project gets the label 'open source'. Leave it empty if the code is not public."
        defaultValue={project?.gitHubUrl ?? ''} error={errors.gitHubUrl} />
      <FormField label="Try it link (optional)" name="tryItUrl" maxLength={300}
        hint="Where visitors can try the project: a page on this site, such as /play/us-states, or a full https address."
        defaultValue={project?.tryItUrl ?? ''} error={errors.tryItUrl} />
      <FormField label="Tags (optional)" name="tags" hint="At most 3, separated by commas. For example: React, C#"
        defaultValue={project?.tags.join(', ')} error={errors.tags} />
      <PhotoFields images={project?.images} errors={errors} onRemove={clearErrors}
        noun="screenshot" example="/images/projects/screenshot.png" upload keepPng pairs />

      <p className="form-message is-error" role="alert">{message}</p>
      <div className="actions">
        <button className="button" type="submit" disabled={busy}>
          {busy ? 'Saving...' : 'Save project'}
        </button>
        <Link to={cancelTo} className="text-link">Cancel</Link>
      </div>
    </form>
  );
}
