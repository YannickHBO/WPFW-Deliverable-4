/**
 * An image with its alt text behind it. With "Hide images" in the accessibility bar, styles.css shows the text
 * instead of the image.
 */
export default function Picture({ alt, ...props }) {
  return (
    <>
      <img alt={alt} {...props} />
      <span className="image-text">{alt}</span>
    </>
  );
}
