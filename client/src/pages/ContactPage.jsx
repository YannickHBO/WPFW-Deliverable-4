import { useEffect, useRef, useState } from 'react';
import { sendMessage } from '../api/contact.js';
import FormField from '../components/FormField.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import useFormSubmit from '../hooks/useFormSubmit.js';

/** The same rules as the API, so most mistakes show up without a request. The API checks them again. */
function findErrors({ name, email, message }) {
  const errors = {};
  if (name.length < 2) errors.name = 'Enter your name, at least 2 characters.';
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) {
    errors.email = 'Enter a valid e-mail address, such as name@example.com.';
  }
  if (message.length < 2) errors.message = 'Enter a message, at least 2 characters.';
  return errors;
}

/** Why the message was not sent. The text stays in the form, so the visitor can try again. */
function explain({ status }) {
  if (status === 429) return { text: 'There have been many messages in a short time. Try again in an hour.' };
  if (status === 400) return {}; // The messages at the fields say what is wrong.
  return { text: 'Your message could not be sent. It is still here, so you can try again later.' };
}

export default function ContactPage() {
  useDocumentTitle('Contact');
  const [sentFrom, setSentFrom] = useState(''); // the visitor's address, once a message has been sent

  return (
    <main className="page-content form-page">
      <h1>Contact</h1>
      {sentFrom ? (
        <MessageSent email={sentFrom} onNewMessage={() => setSentFrom('')} />
      ) : (
        <ContactForm onSent={setSentFrom} />
      )}
    </main>
  );
}

function ContactForm({ onSent }) {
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
      <p className="contact-intro">Have a question or want to get in touch? Send me a message.</p>
      <form className="form" noValidate onSubmit={handleSubmit}>
        <FormField label="Name" name="name" autoComplete="name" maxLength={80} error={errors.name} />
        <FormField label="E-mail address" name="email" type="email" autoComplete="email" maxLength={254}
          hint="So I can answer you." error={errors.email} />
        <FormField label="Message" name="message" multiline rows={6} maxLength={1000} error={errors.message} />
        {/* A trap for spam bots: people don't see this field, bots fill in everything. */}
        <div className="is-visually-hidden" aria-hidden="true">
          <label htmlFor="field-leaveEmpty">Leave this field empty</label>
          <input id="field-leaveEmpty" name="leaveEmpty" tabIndex={-1} autoComplete="off" />
        </div>

        <p className="contact-note">
          Your message is sent to my mailbox through the mail service Resend. This website does not store it.
        </p>
        <button className="button" type="submit" disabled={busy}>
          {busy ? 'Sending...' : 'Send message'}
        </button>
        <p className="form-message is-error" role="alert">{message}</p>
      </form>
    </>
  );
}

/** Takes the place of the form. Gets the focus, so screen readers read it and the keyboard doesn't lose its place. */
function MessageSent({ email, onNewMessage }) {
  const headingRef = useRef(null);
  useEffect(() => {
    headingRef.current.focus();
  }, []);

  return (
    <section className="contact-sent">
      <h2 ref={headingRef} tabIndex={-1}>Your message has been sent</h2>
      <p>Thank you! I will answer you at {email}.</p>
      <button type="button" className="button button--secondary" onClick={onNewMessage}>Send another message</button>
    </section>
  );
}
