import { useSyncExternalStore } from 'react';

// The language of the site: English or Dutch. Every text is written in both, side by side: t('Projects', 'Projecten').
// Until the visitor chooses in the accessibility bar, the browser's language decides; the choice is kept in
// localStorage, like the other display settings. The API gets the language with every request (Accept-Language),
// so its messages match.
const storageKey = 'vulpen-language';
export const languages = ['en', 'nl'];
const listeners = new Set();
let current = 'en';

/** The first language in the browser's list that the site has; English when there is none. */
function browserLanguage() {
  const preferred = (navigator.languages ?? [navigator.language]).map((tag) => tag?.slice(0, 2).toLowerCase());
  return preferred.find((language) => languages.includes(language)) ?? 'en';
}

function show(language) {
  current = language;
  document.documentElement.lang = language;
  listeners.forEach((listener) => listener());
}

/** Before the first render: the visitor's own choice, or else the browser's language. */
export function restoreLanguage() {
  let stored = null;
  try {
    stored = localStorage.getItem(storageKey);
  } catch {
    // Storage blocked: the browser's language.
  }
  show(languages.includes(stored) ? stored : browserLanguage());
}

export function applyLanguage(language) {
  try {
    localStorage.setItem(storageKey, language);
  } catch {
    // Storage blocked: the choice still applies until the page is reloaded.
  }
  show(language);
}

/** The language now, for code outside a component. A component uses useLanguage or useT, so it follows a switch. */
export const getLanguage = () => current;

/** For code outside a component, that runs while a component renders (which then calls useT). */
export const translate = (english, dutch) => (current === 'nl' ? dutch : english);

/**
 * A message to keep in state, such as an error or a notice, in both languages: say() shows it in the language of
 * that moment, so it follows a switch. Messages from the API are plain strings: they come in one language and stay
 * as they came until the next action. The component that shows it calls useT or useLanguage, so it re-renders.
 */
export const both = (english, dutch) => ({ en: english, nl: dutch });

/** The text of a message in a language: one from both() in that language, a plain string as it is. */
export const textIn = (message, language) =>
  message !== null && typeof message === 'object' ? message[language] : message;

/** The text of a message in the current language. To put a message in a sentence: both(`Stopped: ${textIn(m, 'en')}`, ...). */
export const say = (message) => textIn(message, current);

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** 'en' or 'nl'; re-renders when the visitor switches. */
export function useLanguage() {
  return useSyncExternalStore(subscribe, getLanguage);
}

/** The function that picks a text: t('Projects', 'Projecten'). Re-renders when the visitor switches. */
export function useT() {
  useLanguage();
  return translate;
}

/**
 * A text of a post or project in the chosen language: the Dutch version when there is one, otherwise the English.
 * lang is the language the text is in, for the element around it when it differs from the page (WCAG 3.1.2), so a
 * screen reader reads English with an English voice on a Dutch page.
 * @returns {{text: string, lang: string | undefined}}
 */
export function pick(english, dutch, language = current) {
  if (language === 'nl' && dutch) return { text: dutch, lang: undefined };
  return { text: english, lang: language === 'en' ? undefined : 'en' };
}

/**
 * A blog post or project as the visitor reads it: title and text (the post's content or the project's description)
 * in the chosen language, with titleLang and textLang for an English text on a Dutch page (see pick).
 * englishLang: for what only exists in English, such as the category, tags and image descriptions.
 */
export function inLanguage(item, language = current) {
  const title = pick(item.title, item.titleNl, language);
  const text = pick(item.content ?? item.description, item.contentNl ?? item.descriptionNl, language);
  return {
    ...item,
    title: title.text,
    titleLang: title.lang,
    text: text.text,
    textLang: text.lang,
    englishLang: language === 'en' ? undefined : 'en'
  };
}
