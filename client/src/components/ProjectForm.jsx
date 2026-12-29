import { Link } from 'react-router-dom';
import useFormSubmit from '../hooks/useFormSubmit.js';
import FormField from './FormField.jsx';
import PhotoFields from './PhotoFields.jsx';
import { findImageErrors, isAllowedAddress, readImages } from '../imageFields.js';
import { both, useT } from '../language.js';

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
    titleNl: text('titleNl') || null,
    descriptionNl: text('descriptionNl') || null,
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
  if (!title) errors.title = both('Enter a title.', 'Vul een titel in.');
  if (!category) errors.category = both('Enter a category.', 'Vul een categorie in.');
  if (!description) errors.description = both('Enter a description.', 'Vul een beschrijving in.');
  if (!date) errors.date = both('Choose a date.', 'Kies een datum.');
  if (gitHubUrl && !/^https?:\/\/\S+$/.test(gitHubUrl)) {
    errors.gitHubUrl = both(
      'Enter a full address that starts with https://, or leave this empty.',
      'Vul een volledig adres in dat begint met https://, of laat dit leeg.'
    );
  }
  if (tryItUrl && !isAllowedAddress(tryItUrl)) {
    errors.tryItUrl = both(
      'Enter an address without spaces that starts with / or https://, or leave this empty.',
      'Vul een adres zonder spaties in dat begint met / of https://, of laat dit leeg.'
    );
  }
  if (tags.length > 3) errors.tags = both('Use at most 3 tags.', 'Gebruik hoogstens 3 tags.');
  else if (tags.some((tag) => tag.length > 30)) {
    errors.tags = both('A tag can have at most 30 characters.', 'Een tag heeft hoogstens 30 tekens.');
  } else if (new Set(tags.map((tag) => tag.toLowerCase())).size < tags.length) {
    errors.tags = both('Use each tag only once.', 'Gebruik elke tag maar één keer.');
  }
  return errors;
}

/**
 * Form to add or change a project. The Dutch title and description are optional, each on its own: the site shows the
 * English one where there is no Dutch one. Every text field has its own language, so the browser checks the spelling.
 * @param project the project to change; leave out for a new one
 * @param onSave (project) => Promise: the page decides whether that is a POST or a PUT
 * @param cancelTo where the Cancel link goes
 */
export default function ProjectForm({ project, onSave, cancelTo }) {
  const t = useT();
  const { errors, message, busy, submit, clearErrors } = useFormSubmit();

  function handleSubmit(event) {
    event.preventDefault();
    const values = readForm(event.currentTarget);
    submit(event.currentTarget, findErrors(values), () => onSave(values));
  }

  return (
    <form className="form" noValidate onSubmit={handleSubmit}>
      <FormField label={t('Title', 'Engelse titel')} name="title" lang="en" maxLength={100} defaultValue={project?.title}
        error={errors.title} />
      <FormField label={t('Description', 'Engelse beschrijving')} name="description" lang="en" multiline rows={8}
        maxLength={2000} defaultValue={project?.description} error={errors.description} />
      <FormField label={t('Dutch title (optional)', 'Nederlandse titel (optioneel)')} name="titleNl" lang="nl"
        maxLength={100} defaultValue={project?.titleNl ?? ''} error={errors.titleNl} />
      <FormField label={t('Dutch description (optional)', 'Nederlandse beschrijving (optioneel)')} name="descriptionNl"
        lang="nl" multiline rows={8} maxLength={2000} defaultValue={project?.descriptionNl ?? ''}
        error={errors.descriptionNl} />
      <FormField label={t('Category', 'Categorie')} name="category" lang="en" maxLength={50}
        hint={t('In English. For example: Web development', 'In het Engels. Bijvoorbeeld: Web development')}
        defaultValue={project?.category} error={errors.category} />
      <FormField label={t('Date', 'Datum')} name="date" type="date" max="9999-12-31"
        hint={t('The site shows the month and year.', 'De site toont de maand en het jaar.')}
        defaultValue={project?.date} error={errors.date} />
      <div className="form-check">
        <input id="field-inProgress" name="inProgress" type="checkbox" defaultChecked={project?.inProgress} />
        <label htmlFor="field-inProgress">{t('I am still working on this project', 'Ik werk nog aan dit project')}</label>
      </div>
      <FormField label={t('GitHub link (optional)', 'GitHub-link (optioneel)')} name="gitHubUrl" type="url" maxLength={300}
        hint={t(
          "With a link, the project gets the label 'open source'. Leave it empty if the code is not public.",
          "Met een link krijgt het project het label 'open source'. Laat dit leeg als de code niet openbaar is."
        )}
        defaultValue={project?.gitHubUrl ?? ''} error={errors.gitHubUrl} />
      <FormField label={t('Try it link (optional)', 'Probeer-het-link (optioneel)')} name="tryItUrl" maxLength={300}
        hint={t(
          'Where visitors can try the project: a page on this site, such as /play/us-states, or a full https address.',
          'Waar bezoekers het project kunnen proberen: een pagina op deze site, zoals /play/us-states, of een volledig https-adres.'
        )}
        defaultValue={project?.tryItUrl ?? ''} error={errors.tryItUrl} />
      <FormField label={t('Tags (optional)', 'Tags (optioneel)')} name="tags" lang="en"
        hint={t('In English, at most 3, separated by commas. For example: React, C#', 'In het Engels, hoogstens 3, gescheiden door komma\'s. Bijvoorbeeld: React, C#')}
        defaultValue={project?.tags.join(', ')} error={errors.tags} />
      <PhotoFields images={project?.images} errors={errors} onRemove={clearErrors}
        noun="screenshot" example="/images/projects/screenshot.png" upload keepPng pairs />

      <p className="form-message is-error" role="alert">{message}</p>
      <div className="actions">
        <button className="button" type="submit" disabled={busy}>
          {busy ? t('Saving...', 'Opslaan...') : t('Save project', 'Project opslaan')}
        </button>
        <Link to={cancelTo} className="text-link">{t('Cancel', 'Annuleren')}</Link>
      </div>
    </form>
  );
}
