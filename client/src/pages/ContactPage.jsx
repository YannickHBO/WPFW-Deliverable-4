import { useEffect, useRef, useState } from 'react';
import { sendMessage } from '../api/contact.js';
import FormField from '../components/FormField.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import useFormSubmit from '../hooks/useFormSubmit.js';
import { both, useT } from '../language.js';

/** The same rules as the API, so most mistakes show up without a request. The API checks them again. */
function findErrors({ name, email, message }) {
  const errors = {};
  if (name.length < 2) errors.name = both('Enter your name, at least 2 characters.', 'Vul je naam in, minstens 2 tekens.');
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) {
    errors.email = both(
      'Enter a valid e-mail address, such as name@example.com.',
      'Vul een geldig e-mailadres in, zoals naam@voorbeeld.nl.'
    );
  }
  if (message.length < 2) errors.message = both('Enter a message, at least 2 characters.', 'Vul een bericht in, minstens 2 tekens.');
  return errors;
}

/** Why the message was not sent. The text stays in the form, so the visitor can try again. */
function explain({ status }) {
  if (status === 429) {
    return {
      text: both(
        'There have been many messages in a short time. Try again in an hour.',
        'Er zijn veel berichten in korte tijd verstuurd. Probeer het over een uur opnieuw.'
      )
    };
  }
  if (status === 400) return {}; // The messages at the fields say what is wrong.
  return {
    text: both(
      'Your message could not be sent. It is still here, so you can try again later.',
      'Je bericht kon niet worden verstuurd. Het staat er nog, dus je kunt het later opnieuw proberen.'
    )
  };
}

export default function ContactPage() {
  const t = useT();
  useDocumentTitle('Contact');
  const [sentFrom, setSentFrom] = useState(''); // the visitor's address, once a message has been sent

  return (
    <main className="page-content form-page">
      <h1>{t('Contact', 'Contact')}</h1>
      {sentFrom ? (
        <MessageSent email={sentFrom} onNewMessage={() => setSentFrom('')} />
      ) : (
        <ContactForm onSent={setSentFrom} />
      )}
    </main>
  );
}

function ContactForm({ onSent }) {
  const t = useT();
  const { errors, message, busy, submit } = useFormSubmit();

  function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = (name) => form.elements[name].value.trim();
    const values = {
      name: text('name'),
      email: text('email'),
      message: text('message'),
      leaveEmpty: text('leaveEmpty')
    };

    submit(
      form,
      findErrors(values),
      async () => {
        await sendMessage(values);
        onSent(values.email);
      },
      explain
    );
  }

  return (
    <>
      <p className="contact-intro">
        {t('Have a question or want to get in touch? Send me a message.', 'Heb je een vraag of wil je contact opnemen? Stuur me een bericht.')}
      </p>
      <form className="form" noValidate onSubmit={handleSubmit}>
        <FormField label={t('Name', 'Naam')} name="name" autoComplete="name" maxLength={80} error={errors.name} />
        <FormField label={t('E-mail address', 'E-mailadres')} name="email" type="email" autoComplete="email" maxLength={254}
          hint={t('So I can answer you.', 'Zodat ik je kan antwoorden.')} error={errors.email} />
        <FormField label={t('Message', 'Bericht')} name="message" multiline rows={6} maxLength={1000} error={errors.message} />
        {/* A trap for spam bots: people don't see this field, bots fill in everything. */}
        <div className="is-visually-hidden" aria-hidden="true">
          <label htmlFor="field-leaveEmpty">{t('Leave this field empty', 'Laat dit veld leeg')}</label>
          <input id="field-leaveEmpty" name="leaveEmpty" tabIndex={-1} autoComplete="off" />
        </div>

        <p className="contact-note">
          {t(
            'Your message is sent to my mailbox through the mail service Resend. This website does not store it.',
            'Je bericht gaat via de maildienst Resend naar mijn mailbox. Deze website slaat het niet op.'
          )}
        </p>
        <button className="button" type="submit" disabled={busy}>
          {busy ? t('Sending...', 'Versturen...') : t('Send message', 'Bericht versturen')}
        </button>
        <p className="form-message is-error" role="alert">{message}</p>
      </form>
    </>
  );
}

/** Takes the place of the form. Gets the focus, so screen readers read it and the keyboard doesn't lose its place. */
function MessageSent({ email, onNewMessage }) {
  const t = useT();
  const headingRef = useRef(null);
  useEffect(() => {
    headingRef.current.focus();
  }, []);

  return (
    <section className="contact-sent">
      <h2 ref={headingRef} tabIndex={-1}>{t('Your message has been sent', 'Je bericht is verstuurd')}</h2>
      <p>{t(`Thank you! I will answer you at ${email}.`, `Bedankt! Ik antwoord je op ${email}.`)}</p>
      <button type="button" className="button button--secondary" onClick={onNewMessage}>
        {t('Send another message', 'Nog een bericht versturen')}
      </button>
    </section>
  );
}
