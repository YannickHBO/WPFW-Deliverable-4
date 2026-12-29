import { useEffect, useState } from 'react';
import { useT } from '../language.js';

// Pieces of text that are shown as a whole. closest() finds the smallest one around the pointer.
const textElements = 'h1, h2, h3, p, li, a, button, summary, label, th, td, time, figcaption, img';

/**
 * Reading strip at the bottom of the screen: shows the text under the mouse, the tapped text or the text of the
 * focused link in large letters. Hidden from screen readers, because they already read the text itself.
 */
export default function Magnifier() {
  const t = useT();
  const [text, setText] = useState('');

  useEffect(() => {
    const show = (event) => {
      // Ignore the strip itself, so a long text can be scrolled without changing it.
      if (event.target.closest('.magnifier')) return;
      const element = event.target.closest(textElements);
      const found = element?.tagName === 'IMG' ? element.alt : element?.innerText.trim();
      if (found) setText(found);
    };

    document.addEventListener('pointerover', show); // Mouse, and the first touch of a tap.
    document.addEventListener('focusin', show); // Keyboard.
    return () => {
      document.removeEventListener('pointerover', show);
      document.removeEventListener('focusin', show);
    };
  }, []);

  return (
    <div className="magnifier" aria-hidden="true">
      {text || t('Point at a text, or tap it, to read it here.', 'Wijs een tekst aan, of tik erop, om hem hier te lezen.')}
    </div>
  );
}
