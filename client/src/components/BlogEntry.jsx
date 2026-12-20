import { Link } from 'react-router-dom';
import BlogDate from './BlogDate.jsx';
import BlogGallery from './BlogGallery.jsx';

/**
 * One post in the list. A long post has a blank line after its introduction: only the introduction is here, with a
 * link to the whole text. A post of one paragraph is here completely.
 */
export default function BlogEntry({ post }) {
  const [introduction, ...rest] = post.content.split(/\r?\n\s*\n/);

  return (
    <article className="blog-entry">
      <BlogDate post={post} />
      <div className="blog-entry__body">
        <h2>
          <Link to={`/blog/${post.id}`}>{post.title}</Link>
        </h2>
        <p className="blog-entry__text">{introduction}</p>
        {rest.length > 0 && (
          <p>
            <Link to={`/blog/${post.id}`} className="text-link">
              Read the full story<span className="is-visually-hidden">: {post.title}</span>
            </Link>
          </p>
        )}
        <BlogGallery images={post.images} title={post.title} />
      </div>
    </article>
  );
}
