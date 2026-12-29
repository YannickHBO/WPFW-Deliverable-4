/**
 * An image with its alt text behind it. With "Hide images" in the accessibility bar, styles.css shows the text
 * instead of the image. lang: the language of the alt text, when it differs from the page.
 */
export default function Picture({ alt, lang, ...props }) {
  return (
    <>
      <img alt={alt} lang={lang} {...props} />
      <span className="image-text" lang={lang}>{alt}</span>
    </>
  );
}
