import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { say, useLanguage } from '../language.js';

const NoticeContext = createContext(null);

/** Keeps one short message about the result of an action ("You are signed in."), shown on the next page. */
export function NoticeProvider({ children }) {
  const [notice, setNotice] = useState(null); // { text, path }: the page it belongs to
  return <NoticeContext.Provider value={{ notice, setNotice }}>{children}</NoticeContext.Provider>;
}

/** Returns a function that goes to a page and shows a message there: goTo('/projects', both('Project deleted.', ...)) */
export function useGoWithNotice() {
  const { setNotice } = useContext(NoticeContext);
  const navigate = useNavigate();
  return (path, text) => {
    setNotice({ text, path });
    navigate(path);
  };
}

/** The message itself. The element is always there, because screen readers only announce changes inside it. */
export default function Notice() {
  const { notice, setNotice } = useContext(NoticeContext);
  const { pathname } = useLocation();
  useLanguage(); // The message follows a language switch (see both in language.js).
  const isShown = notice?.path === pathname;

  // Forget the message once the visitor goes on to another page. Only the message that was shown: a new one, for
  // the page we are going to, can already be waiting.
  const shownNotice = useRef(null);
  useEffect(() => {
    if (isShown) shownNotice.current = notice;
    else if (notice && notice === shownNotice.current) setNotice(null);
  }, [isShown, notice, setNotice]);

  return (
    <p className={`notice${isShown ? ' notice--visible' : ''}`} role="status">
      {isShown && say(notice.text)}
    </p>
  );
}
