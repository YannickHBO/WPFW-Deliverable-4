import { Link } from 'react-router-dom';
import { introduction } from '../format.js';
import BlogDate from './BlogDate.jsx';
import BlogGallery from './BlogGallery.jsx';

/** One post in the list. Of a long post only the introduction is here, with a link to the whole text. */
export default function BlogEntry({ post }) {
  const intro = introduction(post.content);

  return (
    <article className="blog-entry">
      <BlogDate post={post} />
      <div className="blog-entry__body">
        <h2>
          <Link to={`/blog/${post.id}`}>{post.title}</Link>
        </h2>
        <p className="blog-entry__text">{intro}</p>
        {intro !== post.content && (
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
