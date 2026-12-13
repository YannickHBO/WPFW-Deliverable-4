import { Link } from 'react-router-dom';
import { excerpt } from '../format.js';
import BlogDate from './BlogDate.jsx';

/** One post in the list: the beginning of the text and the first photo, with a link to the detail page. */
export default function BlogEntry({ post }) {
  const [firstImage] = post.images;

  return (
    <article className="blog-entry">
      <BlogDate post={post} />
      <div className="blog-entry__body">
        <h2>{post.title}</h2>
        <p>{excerpt(post.content)}</p>
        {firstImage && <img className="blog-entry__photo" src={firstImage.url} alt={firstImage.alt} loading="lazy" />}
        <p className="card-link">
          <Link to={`/blog/${post.id}`}>
            Read post<span className="is-visually-hidden">: {post.title}</span>
            {post.images.length > 1 && ` (${post.images.length} photos)`}
          </Link>
        </p>
      </div>
    </article>
  );
}
